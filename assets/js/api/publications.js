import { getClient } from './client.js';
import { API_CONFIG } from './config.js';

// Solo transporte: permisos, versiones y transacciones se validan en PostgreSQL.
async function callRpc(name, args) {
  const { data, error } = await getClient().rpc(name, args);
  if (error) {
    if (['PGRST202', '42883'].includes(error.code)) {
      throw new Error('No se encuentra la función «' + name + '». Ejecuta database/06_publicacion_y_restauracion.sql y recarga el CMS.');
    }
    throw new Error(`${name}: ${error.message || 'error de Supabase'}${error.code ? ` (${error.code})` : ''}`);
  }
  return data;
}
function one(data, operation) {
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || !Number.isInteger(row.version_number)) {
    throw new Error(`${operation}: respuesta inesperada de Supabase.`);
  }
  return row;
}
export async function listVersions() {
  const rows = await callRpc('cms_list_versions', { p_site_slug: API_CONFIG.siteSlug });
  if (!Array.isArray(rows)) throw new Error('Historial de versiones: respuesta inesperada.');
  return rows;
}
export async function publishDraft({ draftRevision, publicVersion, summary }) {
  return one(await callRpc('cms_publish_draft', {
    p_site_slug: API_CONFIG.siteSlug,
    p_expected_revision: draftRevision,
    p_expected_public_version: publicVersion,
    p_change_summary: summary,
  }), 'Publicar borrador');
}
export async function restoreVersion({ targetVersion, publicVersion, draftRevision }) {
  return one(await callRpc('cms_restore_version', {
    p_site_slug: API_CONFIG.siteSlug,
    p_target_version: targetVersion,
    p_expected_public_version: publicVersion,
    p_expected_draft_revision: draftRevision,
  }), 'Recuperar publicación');
}

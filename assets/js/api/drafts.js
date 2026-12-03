import { getClient } from './client.js';
import { API_CONFIG } from './config.js';

function firstResult(data, action) {
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || !row.draft_content) throw new Error(`No hay borrador para ${action}. Ejecuta SQL 05 en Supabase.`);
  return { content: row.draft_content, revision: row.draft_revision,
    baseVersion: row.base_published_version, updatedAt: row.draft_updated_at };
}

function errorMessage(error, action) {
  if (error?.code === 'PGRST202' || error?.code === '42883') {
    return 'Faltan las funciones del editor. Ejecuta el archivo database/05_borradores_y_rpc_segura.sql.';
  }
  return error?.message ? `${action}: ${error.message}` : `No se pudo ${action.toLowerCase()}.`;
}

export async function fetchDraft() {
  const { data,error } = await getClient().rpc('cms_get_draft', { p_site_slug: API_CONFIG.siteSlug });
  if (error) throw new Error(errorMessage(error,'Leer borrador'));
  return firstResult(data,'consultar');
}

export async function persistDraft(content, expectedRevision) {
  const { data,error } = await getClient().rpc('cms_save_draft', {
    p_site_slug: API_CONFIG.siteSlug, p_content: content,
    p_expected_revision: expectedRevision,
  });
  if (error) throw new Error(errorMessage(error,'Guardar borrador'));
  return firstResult(data,'guardar');
}

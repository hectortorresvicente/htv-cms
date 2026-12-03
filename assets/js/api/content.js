import { getClient } from './client.js';
import { API_CONFIG } from './config.js';

export async function loadPublished() {
  // Esta tabla es pública y de SOLO LECTURA. Los borradores permanecen en cms.
  const { data, error } = await getClient()
    .from('published_sites')
    .select('site_slug,version_number,content,published_at')
    .eq('site_slug', API_CONFIG.siteSlug)
    .single();
  if (error) throw new Error('No se pudo consultar el contenido publicado del Proyecto QR.');
  if (!data || !data.content || !Array.isArray(data.content.secciones)) {
    throw new Error('Formato del contenido no compatible: falta el array «secciones».');
  }
  return data;
}

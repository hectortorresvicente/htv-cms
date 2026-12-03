import { getClient } from './client.js';
import { API_CONFIG } from './config.js';

export async function signIn(email, password) {
  const { data, error } = await getClient().auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message || 'No se pudo iniciar sesión.');
  if (!data.user) throw new Error('Supabase no ha devuelto un usuario válido.');
  return data.user;
}

export async function currentUser() {
  // getUser consulta al servidor Auth; no confiamos en un email guardado en el navegador.
  const { data, error } = await getClient().auth.getUser();
  if (error || !data?.user) return null;
  return data.user;
}

export async function myAccess() {
  // COMPROBACIÓN EN SERVIDOR: no sustituir por una condición en JavaScript.
  const { data, error } = await getClient().rpc('cms_my_access', {
    p_site_slug: API_CONFIG.siteSlug,
  });
  if (error) {
    throw new Error('La comprobación de permisos ha fallado. Ejecuta el SQL 04 en Supabase y comprueba los GRANT.');
  }
  const row = Array.isArray(data) ? data[0] : null;
  return row && ['owner', 'editor', 'reader'].includes(row.member_role) ? row : null;
}

export async function signOut() {
  const { error } = await getClient().auth.signOut();
  if (error) throw new Error('No fue posible cerrar sesión.');
}

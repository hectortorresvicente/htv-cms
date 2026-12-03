import { API_CONFIG } from './config.js';

let instance;
export function isConfigured() {
  return /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(API_CONFIG.supabaseUrl.trim())
    && /^sb_publishable_[A-Za-z0-9_-]+$/.test(API_CONFIG.publishableKey.trim());
}

export function getClient() {
  if (!isConfigured()) {
    throw new Error('Falta configurar la URL o la clave publishable en assets/js/api/config.js.');
  }
  if (!instance) {
    if (!window.supabase?.createClient) {
      throw new Error('No se pudo cargar Supabase JS. Comprueba la conexión a Internet.');
    }
    instance = window.supabase.createClient(
      API_CONFIG.supabaseUrl.trim().replace(/\/$/, ''),
      API_CONFIG.publishableKey.trim(),
      { auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: false } }
    );
  }
  return instance;
}

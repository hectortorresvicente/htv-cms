import { isConfigured } from '../api/client.js';
import { signIn, currentUser, myAccess, signOut } from '../api/auth.js';
const form=document.querySelector('#login-form');
const status=document.querySelector('#login-status');
const submit=document.querySelector('#submit-login');
const configWarning=document.querySelector('#config-warning');

function showError(message) { status.textContent=message; status.hidden=false; status.setAttribute('role','alert'); }
function setBusy(busy) {submit.disabled=busy; submit.textContent=busy?'Comprobando acceso...':'Entrar al gestor'; }

if (!isConfigured()) {
  configWarning.hidden=false;
  form.hidden=true;
} else {
  try {
    const user=await currentUser();
    if (user && await myAccess()) window.location.replace('./dashboard.html');
  } catch (_) { /* El formulario sigue disponible cuando RPC no está listo. */ }
}

form.addEventListener('submit',async e=>{
  e.preventDefault(); status.hidden=true;setBusy(true);
  const email=form.elements.namedItem('email').value.trim();
  const password=form.elements.namedItem('password').value;
  try {
    await signIn(email,password);
    const access=await myAccess();
    if (!access) {
      await signOut();
      showError('La cuenta existe, pero no tiene permiso sobre el Proyecto QR.');
      return;
    }
    window.location.assign('./dashboard.html');
  } catch (error) {
    showError(error.message || 'No ha sido posible iniciar sesión.');
  } finally {setBusy(false);form.elements.namedItem('password').value='';}
});

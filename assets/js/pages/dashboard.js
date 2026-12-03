import { currentUser, myAccess, signOut } from '../api/auth.js';
import { loadPublished } from '../api/content.js';
import { fetchDraft, persistDraft } from '../api/drafts.js';
import { listVersions, publishDraft, restoreVersion } from '../api/publications.js';
import { renderSections, summary } from '../components/sections.js';
import { renderDraftEditor } from '../components/editor.js';
import { renderHistory } from '../components/history.js';
import { clone, arranged, reorder, newSection, newLink, validateContent } from '../domain/draft-model.js';
import { sameDocument } from '../domain/compare.js';

const $ = selector => document.querySelector(selector);
const app=$('#dashboard'), loading=$('#loading'), error=$('#dashboard-error');
const refreshButton=$('#refresh-button'), saveButton=$('#save-draft-button');
const resetButton=$('#reset-local-button'), editor=$('#draft-editor');
const publishButton=$('#publish-button'), publicationError=$('#publication-error');
let draftContent=null, savedSnapshot=null, publishedContent=null;
let draftRevision=0, publishedVersion=null, historyRows=[];
let writable=false, canPublish=false, busy=false, historyAvailable=false;

const isSaved = () => draftContent===null || sameDocument(draftContent,savedSnapshot);
const isPending = () => draftContent!==null && publishedContent!==null && !sameDocument(savedSnapshot,publishedContent);
const isDirty = () => !isSaved();
function showError(message) { error.textContent=message;error.hidden=false; }
function clearError() { error.hidden=true;error.textContent=''; }
function showPublicationError(message) { publicationError.textContent=message;publicationError.hidden=false; }
function clearPublicationError() { publicationError.hidden=true;publicationError.textContent=''; }
function showMessage(message) { $('#editor-status').textContent=message; }
function publicationNote() {
  if(!historyAvailable)return 'La edición sigue disponible. La publicación y el historial requieren SQL 06.';
  if(!canPublish)return 'Solo el propietario puede publicar o restaurar versiones.';
  if(!draftContent || !publishedContent)return 'Esperando datos de PostgreSQL.';
  if(isDirty())return 'Tienes cambios locales: guarda primero el borrador.';
  if(isPending())return 'Borrador guardado, distinto de la web pública: listo para publicar.';
  return 'El borrador coincide con la versión pública. No hay cambios nuevos.';
}
function updateControls() {
  saveButton.disabled=!writable || !draftContent || !isDirty() || busy;
  resetButton.disabled=!draftContent || !isDirty() || busy;
  publishButton.disabled=!historyAvailable || !canPublish || !draftContent || !publishedContent || busy || isDirty() || !isPending();
  $('#publish-summary').disabled=!historyAvailable || !canPublish || busy;
  $('#publish-state').textContent=publicationNote();
  $('#draft-state').textContent=draftContent?(isDirty()?'Cambios sin guardar':'Borrador guardado'):'Sin cargar';
  $('#draft-state').className=isDirty()?'badge status-attention':'badge';
  $('#draft-version').textContent=draftContent?String(draftRevision):'—';
  if (draftContent) {
    const info=summary(draftContent);
    $('#draft-link-count').textContent=String(info.linkCount);
    $('#draft-section-count').textContent=String(info.sectionCount);
  }
  if(historyAvailable) {
    renderHistory($('#versions-list'),historyRows,{onRestore:recoverVersion,
      canRestore:canPublish && !busy && !isDirty() && !isPending() && !!draftContent});
  } else {
    $('#versions-list').textContent='Historial no disponible. El editor de borradores continúa operativo.';
  }
}
function markEdit() {
  updateControls();
  showMessage('Cambios locales: pulsa «Guardar borrador» para conservarlos en PostgreSQL.');
}
function patch(sectionId,linkId,key,value) {
  if(!draftContent)return;
  const section=draftContent.secciones.find(s=>s.id===sectionId);
  if (!section)return;
  if(linkId) {const link=section.enlaces.find(x=>x.id===linkId);if(link)link[key]=value;}
  else section[key]=value;
  markEdit();
}
function rerender() { if(draftContent)renderDraftEditor(editor,draftContent,handlers,{writable}); updateControls(); }
const handlers={
  onGeneral(key,value){if(!draftContent)return;draftContent[key]=value;markEdit();},
  onPatch:patch,
  onMoveSection(from,to){draftContent.secciones=reorder(arranged(draftContent.secciones),from,to);markEdit();rerender();},
  onMoveLink(sectionId,from,to){const s=draftContent.secciones.find(x=>x.id===sectionId);if(!s)return;s.enlaces=reorder(arranged(s.enlaces),from,to);markEdit();rerender();},
  onAddSection(){const section=newSection();section.orden=(draftContent.secciones.length+1)*10;draftContent.secciones.push(section);markEdit();rerender();},
  onAddLink(sectionId){const s=draftContent.secciones.find(x=>x.id===sectionId);if(!s)return;const link=newLink();link.orden=(s.enlaces.length+1)*10;s.enlaces.push(link);markEdit();rerender();},
  onRemoveSection(sectionId){const s=draftContent.secciones.find(x=>x.id===sectionId);if(!s||!confirm(`¿Eliminar la sección «${s.titulo}» y sus enlaces del borrador?`))return;draftContent.secciones=draftContent.secciones.filter(x=>x.id!==sectionId);markEdit();rerender();},
  onRemoveLink(sectionId,linkId){const s=draftContent.secciones.find(x=>x.id===sectionId);const l=s?.enlaces.find(x=>x.id===linkId);if(!l||!confirm(`¿Eliminar «${l.titulo}» del borrador?`))return;s.enlaces=s.enlaces.filter(x=>x.id!==linkId);markEdit();rerender();},
};

// La ausencia de SQL 06 NO debe interrumpir el editor ni borrar los borradores.
async function refreshHistory() {
  try {
    historyRows=await listVersions();
    historyAvailable=true;
    clearPublicationError();
  } catch(e) {
    historyRows=[];historyAvailable=false;
    showPublicationError(`No se puede cargar publicación/historial: ${e.message}`);
  }
  updateControls();
}
async function loadAll() {
  refreshButton.disabled=true;clearError();
  // Las consultas del editor no dependen de la consulta del historial.
  const [publicResult,draftResult]=await Promise.allSettled([loadPublished(),fetchDraft()]);
  if(publicResult.status==='fulfilled') {
    const published=publicResult.value;
    publishedContent=clone(published.content);
    publishedVersion=published.version_number;
    $('#version').textContent=String(published.version_number);
    const stats=summary(published.content);
    $('#section-count').textContent=String(stats.sectionCount);
    $('#link-count').textContent=String(stats.linkCount);
    $('#visible-count').textContent=String(stats.visibleLinks);
    $('#published-at').textContent=new Date(published.published_at).toLocaleString('es-ES');
    $('#site-name').textContent=published.content.nombre || 'Proyecto QR';
    renderSections($('#sections-list'),published.content);
  } else {
    publishedContent=null;publishedVersion=null;
    showError(`No se pudo cargar la publicación: ${publicResult.reason?.message||'error de conexión'}`);
  }
  if(draftResult.status==='fulfilled') {
    const draft=draftResult.value;
    draftContent=clone(draft.content);savedSnapshot=clone(draft.content);draftRevision=draft.revision;
    $('#draft-updated-at').textContent=new Date(draft.updatedAt).toLocaleString('es-ES');
    $('#draft-base-version').textContent=String(draft.baseVersion);
    rerender();
    showMessage('Borrador cargado desde PostgreSQL. Puedes editarlo y guardarlo sin publicar.');
  } else {
    draftContent=null;savedSnapshot=null;editor.replaceChildren();
    const reason=`No se pudo cargar el borrador: ${draftResult.reason?.message||'error de conexión'}`;
    showError(error.hidden ? reason : `${error.textContent} ${reason}`);
    showMessage('El borrador no se pudo cargar. No se modificarán datos.');
  }
  refreshButton.disabled=false;
  updateControls();
  await refreshHistory(); // fallo en el historial no afecta al editor
}
async function save() {
  if(!writable||!draftContent||isSaved()||busy)return;
  const issues=validateContent(draftContent);
  if(issues.length){showError(`No se puede guardar: ${issues.slice(0,4).join(' ')}${issues.length>4?' Revisa otros campos.':''}`);return;}
  busy=true;clearError();updateControls();showMessage('Guardando borrador...');
  try {
    const saved=await persistDraft(draftContent,draftRevision);
    draftRevision=saved.revision;draftContent=clone(saved.content);savedSnapshot=clone(saved.content);
    $('#draft-updated-at').textContent=new Date(saved.updatedAt).toLocaleString('es-ES');
    showMessage(`Borrador guardado (revisión ${draftRevision}). La web pública NO ha cambiado.`);
  } catch(e){showError(e.message||'No se pudo guardar el borrador.');}
  finally {busy=false;updateControls();}
}
async function publish() {
  if(!historyAvailable||!canPublish||busy||isDirty()||!isPending())return;
  const text=$('#publish-summary').value.trim()||'Actualización de contenidos';
  if(text.length>200){showPublicationError('Máximo 200 caracteres en la descripción.');return;}
  if(!confirm(`¿Publicar el borrador guardado como nueva versión?
La tarjeta QR pública cambiará.

${text}`))return;
  busy=true;clearPublicationError();clearError();updateControls();showMessage('Publicando en PostgreSQL...');
  try {
    const result=await publishDraft({draftRevision,publicVersion:publishedVersion,summary:text});
    await loadAll();
    showMessage(`Publicación ${result.version_number} creada. Recarga tu tarjeta QR pública para comprobarla.`);
  } catch(e){showPublicationError(`No se pudo publicar: ${e.message}`);}
  finally {busy=false;updateControls();}
}
async function recoverVersion(targetVersion) {
  if(!historyAvailable||!canPublish||busy||isDirty()||isPending()||!draftContent)return;
  if(!confirm(`¿Recuperar el contenido de la versión ${targetVersion}?
Se creará una nueva publicación; no se borrará el historial.`))return;
  busy=true;clearPublicationError();clearError();updateControls();showMessage(`Recuperando versión ${targetVersion}...`);
  try {
    const result=await restoreVersion({targetVersion,publicVersion:publishedVersion,draftRevision});
    await loadAll();
    showMessage(`Versión ${targetVersion} recuperada como publicación ${result.version_number}.`);
  } catch(e){showPublicationError(`No se pudo recuperar: ${e.message}`);}
  finally {busy=false;updateControls();}
}
function setupNavigation() {
  // Las opciones de la barra son anclas reales: siempre se puede navegar por el panel.
  const links=[...document.querySelectorAll('.nav-side a[href^="#"]')];
  links.forEach(link=>link.addEventListener('click',()=>{
    links.forEach(x=>{x.classList.toggle('active',x===link);x.removeAttribute('aria-current');});
    link.setAttribute('aria-current','location');
  }));
}
async function start() {
  try {
    const user=await currentUser();
    if(!user){window.location.replace('./index.html');return;}
    const access=await myAccess();
    if(!access){await signOut();window.location.replace('./index.html');return;}
    writable=['owner','editor'].includes(access.member_role);
    canPublish=access.member_role==='owner';
    $('#user-email').textContent=user.email||'Usuario';
    $('#user-role').textContent=access.member_role;
    if(!writable)$('#read-only-warning').hidden=false;
    loading.hidden=true;app.hidden=false;
    setupNavigation();
    await loadAll();
  } catch(e){loading.textContent=e.message||'No se pudo comprobar el acceso.';loading.setAttribute('role','alert');}
}
saveButton.addEventListener('click',save);
publishButton.addEventListener('click',publish);
resetButton.addEventListener('click',()=>{
  if(!draftContent)return;
  if(!isSaved() && !confirm('¿Descartar cambios locales sin guardar?'))return;
  draftContent=clone(savedSnapshot);rerender();showMessage('Cambios locales descartados. El borrador en PostgreSQL no cambia.');
});
refreshButton.addEventListener('click',async()=>{
  if(isDirty()&&!confirm('¿Recargar desde PostgreSQL y descartar cambios locales?'))return;
  await loadAll();
});
$('#logout-button').addEventListener('click',async()=>{
  if(isDirty()&&!confirm('Hay cambios locales sin guardar. ¿Cerrar sesión?'))return;
  try{await signOut();window.location.replace('./index.html');}catch(e){showError(e.message);}
});
window.addEventListener('beforeunload',event=>{
  if(draftContent && isDirty()){event.preventDefault();event.returnValue='';}
});
await start();

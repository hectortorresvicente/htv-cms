function element(name, css, text) {
  const node=document.createElement(name);
  if(css) node.className=css;
  if(text!==undefined) node.textContent=text;
  return node;
}
export function renderHistory(container, versions, { onRestore, canRestore }) {
  container.replaceChildren();
  if (!versions.length) {
    container.append(element('p','muted','No hay versiones publicadas.'));
    return;
  }
  for(const entry of versions) {
    const article=element('article','history-entry');
    const details=element('div','history-description');
    const header=element('div','history-header');
    header.append(element('strong','',`Versión ${entry.version_number}`));
    if(entry.is_current) header.append(element('span','status-pill status-on','Actual'));
    details.append(header,
      element('p','history-summary',entry.change_summary || 'Sin descripción'),
      element('time','history-date',new Date(entry.created_at).toLocaleString('es-ES')));
    article.append(details);
    if(!entry.is_current) {
      const button=element('button','btn btn-outline history-restore','Recuperar');
      button.type='button';button.disabled=!canRestore;
      if(!canRestore)button.title='Solo owner y sin borradores pendientes de publicar';
      button.addEventListener('click',()=>onRestore(entry.version_number));
      article.append(button);
    }
    container.append(article);
  }
}

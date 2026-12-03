const allowedProtocols = new Set(['https:', 'http:', 'mailto:', 'tel:']);

export function safeHref(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const url = new URL(raw);
    return allowedProtocols.has(url.protocol) ? raw.trim() : null;
  } catch { return null; }
}

export function sortedSections(content) {
  const sections = Array.isArray(content?.secciones) ? content.secciones : [];
  return [...sections].sort((a,b) => Number(a.orden || 0)-Number(b.orden || 0))
    .map(section => ({ ...section, enlaces: [...(Array.isArray(section.enlaces) ? section.enlaces : [])]
      .sort((a,b)=>Number(a.orden || 0)-Number(b.orden || 0)) }));
}

export function summary(content) {
  const sections = sortedSections(content);
  return {
    sectionCount: sections.length,
    visibleSections: sections.filter(x=>x.visible !== false).length,
    linkCount: sections.reduce((sum,s)=>sum+s.enlaces.length,0),
    visibleLinks: sections.filter(s=>s.visible !== false)
      .reduce((sum,s)=>sum+s.enlaces.filter(x=>x.visible !== false).length,0),
  };
}

function el(tag, className='', text='') {
  const node=document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;  // texto del CMS: nunca insertamos HTML procedente de la BD
  return node;
}

export function renderSections(container, content) {
  container.replaceChildren();
  for (const section of sortedSections(content)) {
    const group = el('section','section-card');
    const top = el('div','section-heading');
    const heading=el('h3','section-name',section.titulo || 'Sección sin nombre');
    const marker=el('span', `status-pill ${section.visible === false ? 'status-off' : 'status-on'}`,
      section.visible === false ? 'Oculta' : 'Visible');
    top.append(heading,marker);
    group.append(top);
    if (!section.enlaces.length) group.append(el('p','empty-message','Sin enlaces todavía'));
    for (const link of section.enlaces) {
      const line=el('div','link-line');
      const body=el('div','link-body');
      body.append(el('div','link-title',link.titulo || 'Sin título'), el('div','link-detail',link.detalle || ''));
      const href = safeHref(link.url);
      if (href) {
        const a=el('a','link-url',href);
        a.href=href;
        a.target='_blank';
        a.rel='noopener noreferrer';
        a.title='Abrir enlace en nueva pestaña';
        body.append(a);
      } else body.append(el('span','link-invalid','URL no válida'));
      const state=el('span',`status-pill ${link.visible === false ? 'status-off' : 'status-on'}`,
        link.visible === false ? 'Oculto' : 'Visible');
      line.append(body,state);
      group.append(line);
    }
    container.append(group);
  }
}

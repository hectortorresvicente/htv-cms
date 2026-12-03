import { ICON_OPTIONS, arranged } from '../domain/draft-model.js';

function el(tag, cls, content) { const n=document.createElement(tag); if(cls)n.className=cls; if(content!==undefined)n.textContent=content; return n; }
function control(label,value,onEdit,{type='text',maxLength=120,placeholder='',area=false}={}) {
  const group=el('label','edit-field');group.append(el('span','edit-label',label));
  const input=el(area?'textarea':'input','edit-input');
  if(!area) input.type=type;
  input.value=value??''; input.maxLength=maxLength; input.placeholder=placeholder;
  input.addEventListener('input',()=>onEdit(input.value));group.append(input);return group;
}
function action(label,fn,{disabled=false,kind='subtle',title=''}={}) {
  const b=el('button',`mini-button ${kind==='danger'?'mini-danger':''}`,label);
  b.type='button'; b.disabled=disabled; if(title)b.title=title;
  b.addEventListener('click',fn);return b;
}
function toggle(label,checked,fn) {
  const t=el('label','edit-switch'),input=el('input');input.type='checkbox';input.checked=checked;
  input.addEventListener('change',()=>fn(input.checked));t.append(input,el('span','',label));return t;
}
function selectIcon(value,update) {
  const label=el('label','edit-field');label.append(el('span','edit-label','Icono'));
  const select=el('select','edit-input');
  for(const [code,name] of ICON_OPTIONS){const o=el('option','',name);o.value=code;o.selected=value===code;select.append(o);}
  select.addEventListener('change',()=>update(select.value));label.append(select);return label;
}
function moveActions(index,length,cb) {
  const wrap=el('div','edit-order');wrap.append(
    action('↑',()=>cb(index,index-1),{disabled:index===0,title:'Subir'}),
    action('↓',()=>cb(index,index+1),{disabled:index===length-1,title:'Bajar'}));return wrap;
}

// onPatch(sectionId, linkId|null, field, value), onMoveSection(from,to),
// onMoveLink(sectionId,from,to), onRemoveSection(id), onRemoveLink(sectionId,id), onAddLink(id)
export function renderDraftEditor(container,content,handlers,{writable=true}={}) {
  container.replaceChildren();
  const fields=el('div','editor-general');
  fields.append(control('Nombre visible',content.nombre,value=>handlers.onGeneral('nombre',value),{maxLength:130}),
    control('Descripción',content.bio,value=>handlers.onGeneral('bio',value),{maxLength:600,area:true}));
  const note=el('p','muted small-note',`Dirección de la tarjeta (fija): ${content.url}`);fields.append(note);
  container.append(fields);
  const sections=arranged(content.secciones);
  for(const [si,section] of sections.entries()) {
    const card=el('section','edit-section'),head=el('div','edit-section-top');
    head.append(el('span','section-label',`Sección ${si+1}`),
      moveActions(si,sections.length,(from,to)=>handlers.onMoveSection(from,to)),
      toggle('Visible',section.visible!==false,v=>handlers.onPatch(section.id,null,'visible',v)),
      action('Eliminar sección',()=>handlers.onRemoveSection(section.id),{kind:'danger'}));
    card.append(head);
    card.append(control('Nombre de la sección',section.titulo,v=>handlers.onPatch(section.id,null,'titulo',v)));
    const list=el('div','edit-links');const links=arranged(section.enlaces);
    if(!links.length)list.append(el('p','muted small-note','Esta sección no tiene enlaces.'));
    for(const [li,link] of links.entries()) {
      const wrapper=el('div','edit-link'),top=el('div','edit-link-top');
      top.append(el('span','link-number',`Enlace ${li+1}`),
        moveActions(li,links.length,(from,to)=>handlers.onMoveLink(section.id,from,to)),
        toggle('Visible',link.visible!==false,v=>handlers.onPatch(section.id,link.id,'visible',v)),
        action('Eliminar',()=>handlers.onRemoveLink(section.id,link.id),{kind:'danger'}));
      wrapper.append(top);
      const fields=el('div','edit-fields-grid');
      fields.append(control('Título',link.titulo,v=>handlers.onPatch(section.id,link.id,'titulo',v)),
        control('Descripción',link.detalle,v=>handlers.onPatch(section.id,link.id,'detalle',v),{maxLength:280}),
        control('URL o destino',link.url,v=>handlers.onPatch(section.id,link.id,'url',v),{maxLength:2048,placeholder:'https://, mailto: o tel:+'}),
        selectIcon(link.icono,v=>handlers.onPatch(section.id,link.id,'icono',v)));
      wrapper.append(fields);list.append(wrapper);
    }
    card.append(list,action('+ Añadir enlace',()=>handlers.onAddLink(section.id)));
    container.append(card);
  }
  container.append(action('+ Añadir sección',handlers.onAddSection));
  if(!writable){container.querySelectorAll('input,textarea,select,button').forEach(n=>n.disabled=true);}
}

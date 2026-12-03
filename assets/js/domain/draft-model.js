// Funciones puras. No hacen peticiones de red ni tocan el DOM.
export const ICON_OPTIONS = [
  ['web','Web'],['instagram','Instagram'],['linkedin','LinkedIn'],
  ['github','GitHub'],['correo','Correo'],['telefono','Teléfono'],
];
const urlPattern = /^(https?:\/\/[^\s<>]+|mailto:[^\s<>@]+@[^\s<>@]+|tel:\+[0-9]{6,15})$/i;
export const clone = data => JSON.parse(JSON.stringify(data));
export const arranged = items => [...items].sort((a,b) => Number(a.orden || 0) - Number(b.orden || 0));
export function reorder(items,from,to) {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from<0 || to<0 || from>=items.length || to>=items.length) return [...items];
  const result=[...items]; result.splice(to,0,result.splice(from,1)[0]);
  return result.map((entry,i)=>({...entry,orden:(i+1)*10}));
}
export function makeId(prefix) {
  return `${prefix}-${crypto.randomUUID()}`;
}
export function newSection() { return { id:makeId('seccion'),titulo:'Nueva sección',orden:10,visible:true,enlaces:[] }; }
export function newLink() { return { id:makeId('enlace'),titulo:'Nuevo enlace',detalle:'',url:'https://',icono:'web',orden:10,visible:true }; }
export function validateContent(content) {
  const issues=[];
  if (!content || !Array.isArray(content.secciones)) return ['El documento no contiene secciones.'];
  if (!String(content.nombre||'').trim() || String(content.nombre||'').length>130) issues.push('Revisa el nombre de la tarjeta.');
  if (String(content.bio||'').length>600) issues.push('La descripción es demasiado larga.');
  if (content.secciones.length>40) issues.push('Máximo de 40 secciones.');
  const sectionIds=new Set(),linkIds=new Set();let total=0;
  for (const [i,s] of content.secciones.entries()) {
    if (!String(s.titulo||'').trim() || String(s.titulo).length>120) issues.push(`Revisa el título de la sección ${i+1}.`);
    if (sectionIds.has(s.id)) issues.push(`ID de sección repetido: ${s.id}.`);
    sectionIds.add(s.id);
    if (!Array.isArray(s.enlaces)) {issues.push(`La sección ${i+1} no contiene una lista de enlaces.`);continue;}
    if (s.enlaces.length>100) issues.push(`La sección ${i+1} supera los 100 enlaces.`);
    for (const [j,l] of s.enlaces.entries()) {
      total++;
      if (!String(l.titulo||'').trim() || String(l.titulo).length>120) issues.push(`Título incorrecto en enlace ${j+1} de ${s.titulo}.`);
      if (String(l.detalle||'').length>280) issues.push(`Descripción demasiado larga: ${l.titulo}.`);
      if (!urlPattern.test(String(l.url||'')) || String(l.url).length>2048) issues.push(`URL incorrecta en «${l.titulo}»: usa https://, http://, mailto: o tel:+número.`);
      if (linkIds.has(l.id)) issues.push(`ID de enlace repetido: ${l.id}.`);
      linkIds.add(l.id);
    }
  }
  if(total>1000)issues.push('Máximo de 1.000 enlaces por sitio.');
  if(JSON.stringify(content).length>140000)issues.push('El documento es demasiado grande.');
  return issues;
}

// Los objetos JSONB pueden llegar con distinto orden de propiedades.
// Esta comparación respeta el orden de los arrays (secciones y enlaces).
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value;
}
export function sameDocument(left, right) {
  return left !== null && right !== null && JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));
}

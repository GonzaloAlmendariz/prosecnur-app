// Opciones que dibuja "Vista en el teléfono" en Restricciones: las 5 primeras y, además, las marcadas en el caso
// que se muestra. Sin las marcadas, el error salía junto a una respuesta que se veía válida.
const OPCIONES_EN_TELEFONO = 5;

export function opcionesDelTelefono<T extends { name: string }>(opciones: readonly T[], mostrado: string) {
  const marcadas = new Set(mostrado.split(/\s+/).filter(Boolean));
  const visibles = opciones.filter((o, i) => i < OPCIONES_EN_TELEFONO || marcadas.has(o.name));
  return { visibles, marcadas, ocultas: opciones.length - visibles.length };
}

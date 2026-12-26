/** Valores no vacíos de un borrador, por su ruta. Los `id` de fila se generan al abrir y no son datos. */
function hojas(valor: unknown, ruta: string, salida: Map<string, string>): Map<string, string> {
  if (valor === null || valor === undefined || valor === "") return salida;
  if (typeof valor !== "object") return salida.set(ruta, `${typeof valor}:${String(valor)}`);
  for (const [clave, hijo] of Object.entries(valor)) {
    if (clave !== "id") hojas(hijo, `${ruta}/${clave}`, salida);
  }
  return salida;
}

/** Cuántos datos difieren entre lo guardado y el borrador. Una fila agregada y aún vacía no cuenta. */
export function contarCambios(guardado: unknown, borrador: unknown): number {
  const antes = hojas(guardado, "", new Map());
  const ahora = hojas(borrador, "", new Map());
  let n = 0;
  for (const ruta of new Set([...antes.keys(), ...ahora.keys()])) if (antes.get(ruta) !== ahora.get(ruta)) n += 1;
  return n;
}

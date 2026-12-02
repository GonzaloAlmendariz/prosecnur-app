// Material › Códigos de resultado (etapa 10): lo que se manda en el `PUT .../territorial/formatos` desde la tabla.
// Lógica pura, sin React. `en_uso` va entero (los cuatro editables) y `propios` es la lista completa: el backend
// reemplaza la guardada y quita la que no va.

import type { CambioDeFormatos, FilaDeCodigo, FormatosTerritoriales, ResultadoPropio } from "../../../api/materialTerritorial";

/** Los rótulos editables de la tabla, por código: el punto de partida del borrador. */
export function rotulosDeLaTabla(tabla: readonly FilaDeCodigo[]): Record<string, string> {
  return Object.fromEntries(tabla.filter((c) => c.editable).map((c) => [c.codigo, c.rotulo]));
}

/**
 * Lo que cambió en los rótulos: los del núcleo van en `rotulos` y los propios en `propios` (lista entera con el
 * rótulo nuevo). `vacio` si un código en uso quedó sin resultado (el backend lo rechaza). `null` sin cambios.
 */
export function cambioDeRotulos(f: Pick<FormatosTerritoriales, "tabla" | "propios">, borrador: Record<string, string>): { cuerpo: CambioDeFormatos; vacio: boolean } | null {
  const rotulos: Record<string, string> = {};
  let propiosCambiados = false;
  let vacio = false;
  for (const c of f.tabla) {
    if (!c.editable || !(c.codigo in borrador)) continue;
    const valor = borrador[c.codigo].trim();
    if (valor === c.rotulo) continue;
    if (!valor && c.se_usa) vacio = true;
    if (!valor) continue;
    if (c.tipo === "propio") propiosCambiados = true;
    else rotulos[c.codigo] = valor;
  }
  if (!Object.keys(rotulos).length && !propiosCambiados && !vacio) return null;
  const cuerpo: CambioDeFormatos = {};
  if (Object.keys(rotulos).length) cuerpo.rotulos = rotulos;
  if (propiosCambiados) {
    cuerpo.propios = f.propios.map((p) => ({ codigo: p.codigo, rotulo: (borrador[p.codigo] ?? p.rotulo).trim() || p.rotulo }));
  }
  return { cuerpo, vacio };
}

/** El código del próximo resultado propio: el siguiente al mayor de la lista, desde el mínimo; `null` si no queda. */
export function proximoCodigoPropio(f: Pick<FormatosTerritoriales, "tabla" | "propios" | "propio_min" | "propio_max">): string | null {
  const usados = new Set([...f.tabla.map((c) => c.codigo), ...f.propios.map((p) => p.codigo)]);
  const mayor = Math.max(f.propio_min - 1, ...f.propios.map((p) => Number(p.codigo)).filter(Number.isFinite));
  for (let n = mayor + 1; n <= f.propio_max; n += 1) if (!usados.has(String(n))) return String(n);
  for (let n = f.propio_min; n <= mayor; n += 1) if (!usados.has(String(n))) return String(n);
  return null;
}

/** "Se usa" de los editables, entero, con el cambio de un código. */
export function conUso(f: Pick<FormatosTerritoriales, "tabla" | "en_uso">, codigo: string, usar: boolean): Record<string, boolean> {
  const base = Object.fromEntries(f.tabla.filter((c) => c.tipo === "editable").map((c) => [c.codigo, f.en_uso[c.codigo] ?? c.se_usa]));
  return { ...base, [codigo]: usar };
}

export function sinPropio(f: Pick<FormatosTerritoriales, "propios">, codigo: string): ResultadoPropio[] {
  return f.propios.filter((p) => p.codigo !== codigo).map((p) => ({ codigo: p.codigo, rotulo: p.rotulo }));
}

export function conPropioNuevo(f: Pick<FormatosTerritoriales, "propios">, nuevo: ResultadoPropio): ResultadoPropio[] {
  return [...f.propios.map((p) => ({ codigo: p.codigo, rotulo: p.rotulo })), nuevo];
}

/** "1, 4, 6, 7 y 8". */
export function listaConY(partes: readonly string[]): string {
  if (partes.length <= 1) return partes.join("");
  return `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
}

/**
 * Qué puede hacer el lector con un bloque (plan, etapa E5; grupo "Lector" del
 * inspector, prototipo `22-v15-maq-lienzo-inspector-interaccion`): resaltar con un
 * clic, bajar su imagen o sus cifras y verlo a pantalla completa. Vive en
 * `bloque.interaccion.lector`; todo vale `true` de partida y solo se escribe lo
 * que el analista apaga. Responder a los filtros es la consulta (`consulta.cortes`).
 *
 * Puro y sin la app: el visor lo lee igual.
 */

import type { ObjetoLibre } from "../../modelo/tipos";

export const PERMISOS_DEL_LECTOR = [
  ["resaltar", "Resaltar con un clic", "Un clic en una opción la resalta en los bloques de la misma pregunta"],
  ["imagen", "Imagen del bloque", "El lector baja el bloque como imagen"],
  ["datos", "Datos del bloque", "Baja las cifras del bloque en una hoja CSV; las celdas ocultas van sin número"],
  ["pantalla", "Pantalla completa", "El lector abre el bloque a pantalla completa"],
] as const;

export type PermisoDelLector = (typeof PERMISOS_DEL_LECTOR)[number][0];
export type PermisosDelLector = Record<PermisoDelLector, boolean>;

const DE_PARTIDA: PermisosDelLector = { resaltar: true, imagen: true, datos: true, pantalla: true };

export function leerPermisos(interaccion: ObjetoLibre): PermisosDelLector {
  const l = interaccion.lector;
  const o = l && typeof l === "object" && !Array.isArray(l) ? l : {};
  const salida = { ...DE_PARTIDA };
  for (const [k] of PERMISOS_DEL_LECTOR) if (typeof o[k] === "boolean") salida[k] = o[k] as boolean;
  return salida;
}

/** `interaccion` con un permiso cambiado; lo que vuelve a la partida no se escribe. */
export function conPermiso(interaccion: ObjetoLibre, permiso: PermisoDelLector, on: boolean): ObjetoLibre {
  const p = { ...leerPermisos(interaccion), [permiso]: on };
  const apagados = Object.fromEntries(PERMISOS_DEL_LECTOR.filter(([k]) => !p[k]).map(([k]) => [k, false]));
  const siguiente: ObjetoLibre = { ...interaccion };
  if (Object.keys(apagados).length) siguiente.lector = apagados;
  else delete siguiente.lector;
  return siguiente;
}

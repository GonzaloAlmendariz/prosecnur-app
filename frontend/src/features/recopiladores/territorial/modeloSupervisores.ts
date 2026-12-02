// Supervisores de la campaña territorial (ADR 0155 §6, etapa 9): el de mesa, uno por campaña, y el de campo por
// distrito (UMP) o por zona, sede o área (cuotas). Se guardan junto a la asignación con
// `PUT .../territorial/asignacion` sin `asignacion` en el cuerpo, y salen en la sección A de la ficha.
//
// Lógica pura: el borrador, el cuerpo del PUT y lo que imprime la ficha de una UMP. El ámbito de una UMP es el que
// deduce el backend (`.mts_ambito`): su ubigeo o, sin él, el nombre del distrito.

import type { AmbitoDeSupervision, AsignacionTerritorial, SupervisoresTerritoriales, UnidadTerritorial } from "../../../api/materialTerritorial";

/** El tope de un nombre de supervisor en el backend (`.MTS_NOMBRE_MAX`). */
export const NOMBRE_MAX = 80;

/** Lo guardado, sólo con los ámbitos de la muestra: una clave de otra muestra no vuelve al PUT (sería 422). */
export function borradorDeSupervisores(a: AsignacionTerritorial | null): SupervisoresTerritoriales {
  const campo: Record<string, string> = {};
  for (const amb of a?.ambitos_supervision ?? []) {
    const nombre = a?.supervisores?.campo[amb.clave] ?? amb.supervisor;
    if (nombre) campo[amb.clave] = nombre;
  }
  return { mesa: a?.supervisores?.mesa ?? "", campo };
}

/** El cuerpo del PUT: nombres sin espacios sobrantes y sólo las claves de los ámbitos con nombre. */
export function cuerpoDeSupervisores(b: SupervisoresTerritoriales, ambitos: readonly AmbitoDeSupervision[]): SupervisoresTerritoriales {
  const campo: Record<string, string> = {};
  for (const amb of ambitos) {
    const nombre = (b.campo[amb.clave] ?? "").trim();
    if (nombre) campo[amb.clave] = nombre;
  }
  return { mesa: b.mesa.trim(), campo };
}

export function hayCambiosDeSupervisores(b: SupervisoresTerritoriales, a: AsignacionTerritorial | null): boolean {
  const ambitos = a?.ambitos_supervision ?? [];
  return JSON.stringify(cuerpoDeSupervisores(b, ambitos)) !== JSON.stringify(cuerpoDeSupervisores(borradorDeSupervisores(a), ambitos));
}

/** Un nombre que el backend rechazaría; `null` si se puede guardar. */
export function problemaDeSupervisores(b: SupervisoresTerritoriales, ambitos: readonly AmbitoDeSupervision[]): string | null {
  if (b.mesa.trim().length > NOMBRE_MAX) return `El supervisor de mesa tiene más de ${NOMBRE_MAX} caracteres.`;
  const largo = ambitos.find((amb) => (b.campo[amb.clave] ?? "").trim().length > NOMBRE_MAX);
  return largo ? `El supervisor de campo de ${largo.rotulo} tiene más de ${NOMBRE_MAX} caracteres.` : null;
}

export type PersonalDeFicha = { encuestador: string; supervisorMesa: string; supervisorCampo: string };

/**
 * Lo que la ficha de una UMP imprime en la sección A (`collection_territorial_personal_de_ficha`): el encuestador sólo
 * si está en el equipo de Monitoreo, el de mesa y el de campo de su distrito. `null` si la asignación no es de la
 * muestra vigente: la ficha deja esas celdas en blanco para llenarlas a mano.
 */
export function personalDeFicha(a: AsignacionTerritorial | null | undefined, unidad: Pick<UnidadTerritorial, "unit_id" | "ubigeo" | "distrito">): PersonalDeFicha | null {
  if (!a || a.sin_fuente || a.stale || a.desactualizada) return null;
  const fila = a.asignacion.find((f) => f.id_manzana === unidad.unit_id);
  const integrante = fila ? a.equipo.find((e) => e.codigo === fila.codigo) : undefined;
  const encuestador = integrante ? (integrante.nombre ? `${integrante.nombre} (${integrante.codigo})` : integrante.codigo) : "";
  const clave = fila?.ambito_supervision || unidad.ubigeo || unidad.distrito;
  const supervisorCampo = (clave && a.supervisores?.campo[clave]) || fila?.supervisor_campo || "";
  return { encuestador, supervisorMesa: a.supervisores?.mesa ?? "", supervisorCampo };
}

/** Las claves guardadas de una muestra anterior, con su cuenta, para el aviso del panel. */
export function avisoFueraDeLaMuestra(a: AsignacionTerritorial | null): string | null {
  const n = a?.supervisores_fuera_de_la_muestra?.length ?? 0;
  if (!n) return null;
  return n === 1
    ? "1 supervisor de campo guardado es de un distrito o una zona que ya no está en la muestra enviada; se quita al guardar."
    : `${n.toLocaleString("es-PE")} supervisores de campo guardados son de distritos o zonas que ya no están en la muestra enviada; se quitan al guardar.`;
}

/** Por qué no se pueden guardar supervisores ahora (el backend responde 409); `null` si se puede. */
export function bloqueoDeSupervisores(a: AsignacionTerritorial | null): string | null {
  if (!a) return null;
  if (a.sin_fuente) return "La muestra enviada desde Hojas de ruta ya no está: vuelve a enviarla para asignar supervisores.";
  if (a.stale) return "La muestra cambió en Hojas de ruta desde el envío: reenvíala antes de asignar supervisores.";
  return null;
}

/**
 * Meta única: el estudio telefónico tiene un objetivo total y ningún eje de
 * cuota (PDM InfoACNUR 2026 Q4: 400 entrevistas sin estratos).
 *
 * No hay campo propio en la configuración. Es meta única la que declara
 * `objetivo_total > 0`, sin `control_vars` y sin metas con filtro de variable.
 * El motor la publica en `cuotas_variable` como una sola categoría con
 * `Variable = ".meta_unica"`, `Valor = "Total"` y `Meta = objetivo_total`, y su
 * serie diaria en `avance_efectivo_variable_dia` con la misma variable y valor.
 *
 * La clave `.meta_unica` sirve para emparejar filas y nunca se muestra: en
 * pantalla va `ROTULO_DE_META_UNICA` (lo aplica `rotuloDeVariable`). Lo que
 * se guarda en la configuración vive en `modelo/metaUnicaDelEditor.ts`.
 */

/** La variable con que el motor publica la meta única en los bloques de cuota. */
export const VARIABLE_DE_META_UNICA = ".meta_unica";

/** Cómo se nombra en pantalla. */
export const ROTULO_DE_META_UNICA = "Meta única";

function clave(valor: unknown) {
  return String(valor ?? "").trim().toLowerCase();
}

/** La variable de una fila de cuota es la de meta única. */
export function esVariableDeMetaUnica(variable: unknown): boolean {
  return clave(variable) === VARIABLE_DE_META_UNICA;
}

function conMeta(meta: unknown) {
  const numero = Number(meta);
  return meta != null && meta !== "" && Number.isFinite(numero) && numero > 0;
}

/**
 * El corte es de meta única: el bloque de cuotas trae la fila `.meta_unica` y
 * ninguna otra variable con meta. Recibe las filas tal como viajan (`Variable`,
 * `Meta`) o ya leídas (`variable`, `meta`).
 */
export function esMetaUnica(filas: ReadonlyArray<Record<string, unknown>>): boolean {
  const leidas = filas.map((fila) => ({ variable: fila.Variable ?? fila.variable, meta: fila.Meta ?? fila.meta }));
  if (!leidas.some((fila) => esVariableDeMetaUnica(fila.variable))) return false;
  return !leidas.some((fila) => !esVariableDeMetaUnica(fila.variable) && clave(fila.variable) && conMeta(fila.meta));
}

function numero(valor: unknown): number | null {
  if (valor == null || valor === "") return null;
  const leido = Number(String(valor).replace(/,/g, ""));
  return Number.isFinite(leido) ? leido : null;
}

/** El listado completo según la fila `.meta_unica` del corte; `null` si el corte todavía no la trae. */
export function universoDeMetaUnica(filasDeCuota: ReadonlyArray<Record<string, unknown>>): number | null {
  const fila = filasDeCuota.find((item) => esVariableDeMetaUnica(item.Variable));
  return fila ? numero(fila.Universo ?? fila.Base) : null;
}

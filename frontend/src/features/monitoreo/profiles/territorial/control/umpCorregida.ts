import { numeroDeUmp } from "../rotulos";

/**
 * UMP corregida en Conciliación. El encuestador a veces escribe una UMP que no era (otra que también le tocó) y
 * coordinación la corrige por formulario en Control › Conciliación. El motor reasigna la manzana y los mapas ya la
 * siguen; esta línea dice que hubo corrección y qué había escrito, para que nadie lea el mapa como un error.
 *
 * Misma regla que `.monitoreo_territorial_ump_corregida` (api/R/monitoreo_territorial_casos_ump.R): cuenta la
 * conciliación del formulario (`reconciliation_response`) y la del valor escrito (`reconciliation_ump_value`) solo
 * si lleva a otro número de UMP; arreglar el formato ("UMP83" a 83) no es corrección.
 */

const SIN_DATO = new Set(["s_d", "sd", "sin_dato", "sin_datos", "sin_ump", "na", "n_a", "null", "none"]);

function ascii(valor: string): string {
  return valor.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** "R64.1", "r 64.1" o "R64": base y orden del reemplazo; `null` si no es un reemplazo. */
function reemplazoEscrito(valor: string): { base: string; orden: string } | null {
  const limpio = ascii(valor).replace(/[_/-]+/g, " ").replace(/\s+/g, " ");
  const m = /^r\s*([0-9]+)(?:\s*\.\s*([0-9]+))?$/.exec(limpio);
  if (!m) return null;
  return { base: m[1].replace(/^0+(?=[0-9])/, ""), orden: m[2] ?? "" };
}

/** El número de UMP con la normalización del motor (`.monitoreo_territorial_normalize_ump`): "UMP 083" da "83". */
function numeroNormalizado(valor: string): string {
  const crudo = valor.trim();
  if (!crudo) return "";
  const clave = ascii(crudo).replace(/[^0-9a-z]+/g, "_").replace(/^_+|_+$/g, "");
  if (SIN_DATO.has(clave)) return "";
  let limpio = ascii(crudo).replace(/[_./]+/g, " ").replace(/\s+/g, " ");
  limpio = limpio.replace(/^\s*(u\s*m\s*p|ump|mz|mza|manzana|manz)\s*[-:#]*\s*/, "");
  limpio = limpio.replace(/\s+/g, "").replace(/[^0-9a-z]+/g, "");
  if (/^[0-9]+$/.test(limpio)) limpio = limpio.replace(/^0+(?=[0-9])/, "") || "0";
  return limpio;
}

/** El número de UMP de lo escrito: en un reemplazo, el de su titular, que es como el motor agrupa sus casos. */
function numeroEscrito(valor: string): string {
  return reemplazoEscrito(valor)?.base ?? numeroNormalizado(valor);
}

export type FilaConUmpConciliada = {
  declared_ump_raw?: string | null;
  advance_block_ump?: string | null;
  advance_block_match_source?: string | null;
};

/** ¿Coordinación corrigió en Conciliación la UMP de esta fila de la auditoría? */
export function umpCorregidaDeLaFila(fila: FilaConUmpConciliada): boolean {
  const fuente = String(fila.advance_block_match_source ?? "").trim();
  if (fuente === "reconciliation_response") return true;
  if (fuente !== "reconciliation_ump_value") return false;
  const asignada = numeroNormalizado(String(fila.advance_block_ump ?? ""));
  return asignada !== "" && numeroEscrito(String(fila.declared_ump_raw ?? "")) !== asignada;
}

/** Lo escrito como se rotula en la app: "R64.1" para un reemplazo, "64" para "UMP 64". */
export function rotuloDeUmpEscrita(valor: string): string {
  const reemplazo = reemplazoEscrito(valor);
  if (reemplazo) return `R${reemplazo.base}${reemplazo.orden ? `.${reemplazo.orden}` : ""}`;
  return numeroDeUmp(valor);
}

/** "UMP corregida en Conciliación: el encuestador escribió 64."; `null` sin corrección o sin lo escrito. */
export function lineaDeUmpCorregida(caso: { umpEscrita?: string; umpCorregida?: boolean }): string | null {
  if (!caso.umpCorregida) return null;
  const escrita = rotuloDeUmpEscrita(caso.umpEscrita ?? "");
  return escrita ? `UMP corregida en Conciliación: el encuestador escribió ${escrita}.` : null;
}

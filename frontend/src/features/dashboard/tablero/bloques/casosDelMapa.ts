/**
 * Lo que el pie de un mapa dice de sus casos (`territorio.cuentas`, motor del 2026-11-25): cuántos de los casos de la
 * base están en el mapa y, de los que quedan fuera, por qué. Vale igual para el mapa de cobertura, el de resultado y las
 * áreas ordenadas.
 *
 * No calcula nada: escribe los números que publica el motor (`casos_total`, `casos_en_mapa`, `casos_fuera` y los de
 * cada causa). Un número que no llega (`null`, protección estricta) no se escribe; una causa suprimida se nombra sin su
 * número; con un motor o un paquete anterior (campos ausentes) no dice nada y el mapa escribe lo de siempre.
 *
 * Cada frase dice su base. Estos casos son los de toda la base del mapa con su filtro; no son los que el cruce de un
 * mapa de resultado cuenta como sin respuesta entre quienes respondieron la pregunta del bloque
 * (`sin_respuesta_en_cruce`), que es otro número.
 *
 * Archivo puro.
 */

import { formatoCasos, formatoEntero } from "../modelo/formato";
import type { CasosFueraDelMapa, CuentasDelTerritorio, MotivoFueraDelMapa } from "../modelo/tipos";

/** La causa en palabras; la pregunta se nombra por su nivel ("la pregunta de distrito") para no confundirla con la del bloque. */
function causa(motivo: MotivoFueraDelMapa, nivel: string): string {
  if (motivo === "sin_respuesta") return `sin respuesta en la pregunta de ${nivel}`;
  if (motivo === "sin_ubigeo") return "en una opción sin área en el mapa";
  if (motivo === "sin_poligono") return "en un área sin contorno";
  return "por otra causa";
}

const unir = (xs: readonly string[]): string => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);

/** ¿El motor publica los casos del mapa? Un motor o un paquete anterior no trae ninguno de los cuatro campos. */
export function traeCasosDelMapa(c: CuentasDelTerritorio | undefined): c is CuentasDelTerritorio {
  return !!c && (c.casos_total !== undefined || c.casos_en_mapa !== undefined || c.casos_fuera !== undefined || c.casos_fuera_por_motivo !== undefined);
}

/** "Suman 1,262 de 1,283 casos": los casos del mapa sobre los de su base. `null` si falta alguno de los dos números. */
export function sumanEnElMapa(c: CuentasDelTerritorio): string | null {
  const en = c.casos_en_mapa;
  const total = c.casos_total;
  if (en == null || total == null) return null;
  return en === total ? `Suman ${formatoCasos(total)}` : `Suman ${formatoEntero(en)} de ${formatoCasos(total)}`;
}

/**
 * "Quedan fuera del mapa 21, sin respuesta en la pregunta de distrito": las causas con casos, cada una con su número.
 * `conBase`: la frase dice sobre cuántos casos va ("21 de 1,283 casos"), para el mapa que no escribe antes "Suman".
 * `null` si nada queda fuera o si el motor no publica el total de la base.
 */
export function quedanFueraDelMapa(c: CuentasDelTerritorio, nivel: string, conBase: boolean): string | null {
  // Sin el total de la base (protección estricta) el motor marca cada causa como suprimida aunque no tenga ningún caso:
  // nombrarlas diría que quedan casos fuera sin saberlo.
  if (c.casos_total == null) return null;
  // Las opciones sin área ya se nombran en la leyenda ("Fuera del mapa: Lima provincias y En el extranjero"): esa causa no
  // se repite aquí con su número, que sonaba a configuración (decisión de Gonzalo, 2026-11-27).
  const causas = (c.casos_fuera_por_motivo ?? []).filter((m: CasosFueraDelMapa) => m.motivo !== "sin_ubigeo" && (m.estado === "suprimida" || (m.casos ?? 0) > 0));
  if (!causas.length) return null;
  const base = conBase && c.casos_total != null ? ` de ${formatoCasos(c.casos_total)}` : "";
  if (causas.length === 1) {
    const [m] = causas;
    return m.estado === "publicable" ? `Quedan fuera del mapa ${formatoEntero(m.casos)}${base}, ${causa(m.motivo, nivel)}` : `Quedan fuera del mapa casos ${causa(m.motivo, nivel)}`;
  }
  const cada = causas.map((m) => `${m.estado === "publicable" ? formatoEntero(m.casos) : "casos"} ${causa(m.motivo, nivel)}`);
  // Sin el total (el motor no lo publica), la frase enumera las causas y no escribe un número que nadie le dio.
  return c.casos_fuera != null ? `Quedan fuera del mapa ${formatoEntero(c.casos_fuera)}${base}: ${unir(cada)}` : `Quedan fuera del mapa ${unir(cada)}`;
}

/**
 * Las frases del pie sobre los casos del mapa, en orden. `conSuma`: el mapa muestra casos o su reparto (cobertura y
 * áreas de cobertura) y dice cuántos suman; uno de resultado solo dice los que quedan fuera, con su base.
 * `null` con un motor anterior: quien llama escribe lo que escribía.
 */
export function notasDeCasosDelMapa(c: CuentasDelTerritorio | undefined, nivel: string, conSuma: boolean): string[] | null {
  if (!traeCasosDelMapa(c)) return null;
  const suman = conSuma ? sumanEnElMapa(c) : null;
  const fuera = quedanFueraDelMapa(c, nivel, !suman);
  return [suman, fuera].filter((x): x is string => !!x);
}

/**
 * La tasa que usa el cálculo, como frase que sigue a "El cálculo usa".
 *
 * `textoRendimientoVigente` (historico) arma el rótulo del control del
 * Histórico ("La del estudio de referencia: …"); pegado detrás de "Rendimiento
 * que usa el cálculo:" salía con el género cruzado y dos puntos dobles. Aquí se
 * dice en frase, con el mismo estudio y el mismo modo.
 */
import type { CalcMuestraHistorico } from "../../../../api/calcMuestraHistorico";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { estudioDeReferencia, etiquetaEstudio } from "../historico/historicoModel";

export function fraseTasaVigente(h: CalcMuestraHistorico | null | undefined): string | null {
  const ref = estudioDeReferencia(h);
  if (!h || !ref) return null;
  switch (h.efectividad_modo) {
    case "referencia":
      return `la tasa del estudio de referencia, ${etiquetaEstudio(ref)}`;
    case "promedio": {
      const n = h.efectividad_por_facultad?.estudios_en_uso.length ?? h.estudios.length;
      return `el promedio de los estudios (${formatoConteoDe(n, "estudio")})`;
    }
    case "por_facultad":
      return `la tasa del estudio elegido en cada facultad; las que no eligieron usan ${etiquetaEstudio(ref)}`;
  }
  return null;
}

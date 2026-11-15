/**
 * Dos lecturas del ranking de cursos-horario que no deben decir lo que no es:
 * una base sin sexo de quienes respondieron no es "0, 0", y "Quedan fuera 0
 * aulas" no se escribe.
 */
import { formatoConteo } from "../../../../lib/formatoNumero";

type FilaSexo = { efectivasMujeres: number | null; efectivasHombres: number | null; efectivas: number | null };

/** La base no trae el sexo: en ninguna fila hay mujeres u hombres contados. */
export function baseSinSexo(filas: readonly FilaSexo[]): boolean {
  if (!filas.length) return false;
  return filas.every((f) => (f.efectivasMujeres ?? 0) + (f.efectivasHombres ?? 0) === 0);
}

/** " Quedan fuera N aulas más chicas y M con más efectivas que elegibles." o "" si no queda ninguna. */
export function textoQuedanFuera(chicas: number, desbordadas: number): string {
  const partes: string[] = [];
  if (chicas > 0) partes.push(chicas === 1 ? "1 aula más chica" : `${formatoConteo(chicas)} aulas más chicas`);
  if (desbordadas > 0) {
    partes.push(
      chicas > 0
        ? `${formatoConteo(desbordadas)} con más efectivas que elegibles`
        : desbordadas === 1
          ? "1 aula con más efectivas que elegibles"
          : `${formatoConteo(desbordadas)} aulas con más efectivas que elegibles`,
    );
  }
  if (!partes.length) return "";
  const total = chicas + desbordadas;
  return ` ${total === 1 ? "Queda" : "Quedan"} fuera ${partes.join(" y ")}.`;
}

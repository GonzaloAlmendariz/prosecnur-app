// Valores de prueba de un cálculo: lo tecleado manda; lo demás sale del tipo de cada pregunta. Puro, con tests.

type Opcion = { name: string };

/** Un valor de ejemplo según el tipo. Sin tipo conocido (otro cálculo, una fila fuera del esquema) va un número:
 *  la mayoría de cálculos operan con números, y «ejemplo» en un campo numérico no prueba nada. */
export function ejemploPorTipo(base: string, opciones: readonly Opcion[], acepta?: (valor: string) => boolean, momento: Date = new Date()): string {
  switch (base) {
    case "select_one":
      return opciones[0]?.name ?? "1";
    case "select_multiple":
      return opciones.slice(0, 2).map((o) => o.name).join(" ") || "1";
    case "date":
    case "today":
      return fechaLocal(momento);
    // H6 (0.11.3): la fecha y hora de inicio y de fin de la entrevista se prueban como lo que son, con 25 minutos entre
    // una y otra; antes entraban como "3".
    case "start":
      return fechaHoraLocal(new Date(momento.getTime() - DURACION_EJEMPLO_MIN * 60_000));
    case "end":
    case "datetime":
      return fechaHoraLocal(momento);
    case "time":
      return `${dos(momento.getHours())}:${dos(momento.getMinutes())}`;
    case "text":
      return "ejemplo";
    case "aleatorio":
      return "0.5";
    default:
      // D5 (capacitación 2026-12-03): la edad entraba en 3 y su restricción (18 a 65) la rechaza. Se usa el primer
      // número de la lista que la restricción de la pregunta acepta; sin restricción, o si ninguno pasa, 3.
      return ejemploNumerico(0, acepta);
  }
}

/** Minutos entre el inicio y el fin de una entrevista de prueba. */
export const DURACION_EJEMPLO_MIN = 25;
const dos = (n: number) => String(n).padStart(2, "0");
/** `AAAA-MM-DD` del calendario local (no UTC: de noche, la fecha UTC ya es la de mañana). */
const fechaLocal = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
/** `AAAA-MM-DDTHH:MM:SS` en la hora local, como guarda el teléfono una fecha y hora. */
const fechaHoraLocal = (d: Date) => `${fechaLocal(d)}T${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`;

const CANDIDATOS_NUMERICOS = ["3", "30", "18", "1", "0", "10", "50", "100", "1000", "2026"];

/**
 * El i-ésimo número de prueba que la restricción de la pregunta acepta (0: el de siempre). Las vueltas de prueba de una
 * repetición toman uno distinto cada una (3, 30, 18), para que un filtro como "edad menor que 18" tenga vueltas que
 * cumplen y vueltas que no. Sin restricción, o si ninguno pasa, 3.
 */
export function ejemploNumerico(i: number, acepta?: (valor: string) => boolean): string {
  const validos = acepta ? CANDIDATOS_NUMERICOS.filter((c) => acepta(c)) : CANDIDATOS_NUMERICOS;
  return validos.length ? validos[i % validos.length]! : "3";
}

export function valoresDePrueba(
  usa: readonly string[],
  tecleados: Readonly<Record<string, string>>,
  tipoDe: (v: string) => { base: string; opciones: readonly Opcion[]; acepta?: (valor: string) => boolean },
  momento: Date = new Date(),
): Record<string, string> {
  return Object.fromEntries(usa.map((v) => {
    if (Object.prototype.hasOwnProperty.call(tecleados, v)) return [v, tecleados[v] ?? ""];
    const t = tipoDe(v);
    return [v, ejemploPorTipo(t.base, t.opciones, t.acepta, momento)];
  }));
}

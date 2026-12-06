// Valores de prueba de un cálculo: lo tecleado manda; lo demás sale del tipo de cada pregunta. Puro, con tests.

type Opcion = { name: string };

/** Un valor de ejemplo según el tipo. Sin tipo conocido (otro cálculo, una fila fuera del esquema) va un número:
 *  la mayoría de cálculos operan con números, y «ejemplo» en un campo numérico no prueba nada. */
export function ejemploPorTipo(base: string, opciones: readonly Opcion[], acepta?: (valor: string) => boolean): string {
  switch (base) {
    case "select_one":
      return opciones[0]?.name ?? "1";
    case "select_multiple":
      return opciones.slice(0, 2).map((o) => o.name).join(" ") || "1";
    case "date":
      return new Date().toISOString().slice(0, 10);
    case "text":
      return "ejemplo";
    case "aleatorio":
      return "0.5";
    default:
      // D5 (capacitación 2026-12-03): la edad entraba en 3 y su restricción (18 a 65) la rechaza. Se usa el primer
      // número de la lista que la restricción de la pregunta acepta; sin restricción, o si ninguno pasa, 3.
      return acepta ? CANDIDATOS_NUMERICOS.find((c) => acepta(c)) ?? "3" : "3";
  }
}

const CANDIDATOS_NUMERICOS = ["3", "30", "18", "1", "0", "10", "50", "100", "1000", "2026"];

export function valoresDePrueba(
  usa: readonly string[],
  tecleados: Readonly<Record<string, string>>,
  tipoDe: (v: string) => { base: string; opciones: readonly Opcion[]; acepta?: (valor: string) => boolean },
): Record<string, string> {
  return Object.fromEntries(usa.map((v) => {
    if (Object.prototype.hasOwnProperty.call(tecleados, v)) return [v, tecleados[v] ?? ""];
    const t = tipoDe(v);
    return [v, ejemploPorTipo(t.base, t.opciones, t.acepta)];
  }));
}

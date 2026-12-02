// Modelo del cronograma de envíos (ADR 0155 §5): de lo que sirve el backend a la grilla que se dibuja, sin
// red ni React para probarlo con Vitest. Un día es una columna; un envío con fecha es una marca en su columna.

import type { ActividadDelCronograma, CronogramaDeEnvios, DiaDelCronogramaDeEnvios, TipoDeAlcance } from "../../../api/materialCorreoCronograma";

export const ROTULO_DE_ALCANCE: Readonly<Record<TipoDeAlcance, string>> = {
  todos_los_publicos: "Envío a todos los públicos",
  algunos_publicos: "Envío solo a algunos públicos",
  referencia: "Calendario académico (referencial)",
};

/** Índice de columna (desde 0) de cada fecha del rango. */
export function indiceDeDias(dias: readonly DiaDelCronogramaDeEnvios[]): ReadonlyMap<string, number> {
  return new Map(dias.map((d, i) => [d.fecha, i]));
}

/** Las columnas de una marca; una fecha fuera del rango no se dibuja (no se inventa un lugar). */
export function columnasDeLaActividad(a: ActividadDelCronograma, indice: ReadonlyMap<string, number>): number[] {
  return a.dias.map((f) => indice.get(f)).filter((i): i is number => i !== undefined);
}

/** Los tipos de alcance que usa algún envío, en el orden de la leyenda. */
export function alcancesUsados(c: CronogramaDeEnvios): TipoDeAlcance[] {
  const usados = new Set<TipoDeAlcance>();
  for (const f of c.fases) for (const a of f.actividades) if (a.alcance) usados.add(a.alcance.tipo);
  return (Object.keys(ROTULO_DE_ALCANCE) as TipoDeAlcance[]).filter((t) => usados.has(t));
}

/** Los envíos que no tienen fecha, con la fase a la que pertenecen. */
export function enviosSinFecha(c: CronogramaDeEnvios): { fase: string; actividad: ActividadDelCronograma }[] {
  return c.fases.flatMap((f) => f.actividades.filter((a) => a.sin_fecha).map((actividad) => ({ fase: f.titulo, actividad })));
}

/** Semanas con su columna de inicio y su ancho en días, para el encabezado. */
export function tramosDeSemanas(c: CronogramaDeEnvios): { rotulo: string; inicio: number; largo: number }[] {
  const indice = indiceDeDias(c.dias);
  return c.semanas.flatMap((s) => {
    const inicio = indice.get(s.desde);
    const fin = indice.get(s.hasta);
    return inicio === undefined || fin === undefined ? [] : [{ rotulo: s.rotulo, inicio, largo: fin - inicio + 1 }];
  });
}

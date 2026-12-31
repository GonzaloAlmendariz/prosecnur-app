/**
 * Avance › Por público: qué públicos llegan a su meta antes del cierre previsto
 * del campo. Lo que falta de cada público, al ritmo de los últimos siete días
 * del corte (los días sin efectivas cuentan), frente a los días que quedan.
 *
 * La meta y las efectivas salen de las tarjetas del público, las mismas de la
 * tabla: un público con meta y ninguna efectiva también está en la lista. Puro
 * y con test.
 */

import { normalizeSourceMatch } from "../formato";
import { tieneMeta } from "./avanceModelo";
import type { SerieApilada } from "./ritmoModelo";
import type { AcreditacionAdvanceCard } from "./tarjetasDeAvance";

export type LlegadaALaMeta = "no-llega" | "sin-ritmo" | "llega" | "cumplida";

export type ProyeccionDePublico = {
  publico: string;
  faltan: number;
  /** Efectivas por día de los últimos días del corte. */
  ritmo: number;
  /** Días para llegar a la meta a ese ritmo; `null` sin efectivas recientes. */
  dias: number | null;
  /** Efectivas por día que harían falta para llegar justo al cierre; `null` si ya no quedan días. */
  necesario: number | null;
  llegada: LlegadaALaMeta;
};

export type ProyeccionAlCierre = {
  corte: string;
  cierre: string;
  /** Días después del corte hasta el cierre, contando el cierre. */
  restantes: number;
  /** Cuántos días entran en el ritmo: menos de 7 al empezar el campo. */
  diasDelRitmo: number;
  publicos: ProyeccionDePublico[];
  noLlegan: number;
  sinMeta: number;
};

const DIA_MS = 86_400_000;
const DIAS_DEL_RITMO = 7;
/** Con menos días de campo el promedio es una o dos muestras: no se proyecta. */
export const DIAS_MINIMOS_PARA_PROYECTAR = 3;

const ORDEN: Record<LlegadaALaMeta, number> = { "sin-ritmo": 0, "no-llega": 1, llega: 2, cumplida: 3 };

function instante(iso: string) {
  return Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
}

/** `null` si no hay cierre declarado, metas o días suficientes de campo. */
export function proyeccionAlCierre(
  tarjetas: readonly AcreditacionAdvanceCard[],
  serie: SerieApilada,
  cierre: string | null,
): ProyeccionAlCierre | null {
  const corte = serie.fechas.at(-1);
  const conMeta = tarjetas.filter(tieneMeta);
  if (!cierre || !corte || !conMeta.length || serie.fechas.length < DIAS_MINIMOS_PARA_PROYECTAR) return null;
  const restantes = Math.max(0, Math.round((instante(cierre) - instante(corte)) / DIA_MS));
  const diasDelRitmo = Math.min(DIAS_DEL_RITMO, serie.fechas.length);
  const porClave = new Map(serie.capas.map((capa) => [normalizeSourceMatch(capa.publico), capa.valores]));

  const publicos = conMeta.map((tarjeta): ProyeccionDePublico => {
    const faltan = Math.max(0, (tarjeta.meta as number) - tarjeta.effective);
    const ultimos = (porClave.get(normalizeSourceMatch(tarjeta.actor)) ?? []).slice(-DIAS_DEL_RITMO);
    const ritmo = ultimos.reduce((suma, valor) => suma + valor, 0) / diasDelRitmo;
    const dias = faltan === 0 ? 0 : ritmo > 0 ? Math.ceil(faltan / ritmo) : null;
    const llegada: LlegadaALaMeta = faltan === 0 ? "cumplida" : dias == null ? "sin-ritmo" : dias > restantes ? "no-llega" : "llega";
    return { publico: tarjeta.actor, faltan, ritmo, dias, necesario: restantes > 0 ? faltan / restantes : null, llegada };
  });
  // Primero los que no llegan, y entre ellos el que más días necesita.
  publicos.sort((a, b) => ORDEN[a.llegada] - ORDEN[b.llegada] || (b.dias ?? 0) - (a.dias ?? 0) || b.faltan - a.faltan || a.publico.localeCompare(b.publico, "es"));

  return {
    corte,
    cierre,
    restantes,
    diasDelRitmo,
    publicos,
    noLlegan: publicos.filter((item) => item.llegada === "no-llega" || item.llegada === "sin-ritmo").length,
    sinMeta: tarjetas.length - conMeta.length,
  };
}

/**
 * La escala común de las barras: los días del más lento, con el cierre siempre
 * dentro. Tope de cuatro veces lo que queda (mínimo 14 días) para que un
 * público detenido no aplaste a los demás; quien lo pasa sale con la barra
 * hasta el borde.
 */
export function escalaDeDias(proyeccion: ProyeccionAlCierre): number {
  const maximo = Math.max(proyeccion.restantes, ...proyeccion.publicos.map((item) => item.dias ?? 0), 1);
  return Math.min(Math.max(maximo, proyeccion.restantes * 1.25), Math.max(14, proyeccion.restantes * 4));
}

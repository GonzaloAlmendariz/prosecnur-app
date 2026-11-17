import type { DiaDelRitmo, ModeloResumen } from "./resumenModel";
import { escalaDeCuatroTramos, type EscalaDelEje } from "./ritmoDiarioModelo";

/**
 * Ritmo del campo de Avance › Resumen (R2, 16 nov 2026). Responde si el campo va
 * al ritmo de la meta. Antes las barras del día se escalaban contra su propio
 * máximo pero el único eje rotulado era el acumulado: el día de 68 se leía como
 * ~360 sobre un eje de 800. Ahora cada serie tiene su panel y su eje: el
 * acumulado contra la meta arriba, las que cuentan por día abajo. Puro.
 */

export type GeometriaDelRitmo = {
  /** Eje del acumulado: de 0 a la meta o a lo acumulado, lo que sea mayor, en tramos redondos. */
  acumulado: EscalaDelEje;
  /** Eje de las que cuentan por día: de 0 al mejor día, en tramos redondos. */
  porDia: EscalaDelEje;
  /** Las que cuentan por día con fecha, en promedio; `null` sin días con fecha. */
  promedio: number | null;
  /**
   * Días de campo que faltan para la meta si se sigue al promedio. `null` si la meta ya se alcanzó, si no hay
   * promedio o si el envío es por cuotas (ahí la meta se cierra por celdas, no por el total).
   */
  diasAlPromedio: number | null;
};

const ES_FECHA = /^\d{4}-\d{2}-\d{2}/;

export function geometriaDelRitmo(modelo: Pick<ModeloResumen, "ritmo" | "meta" | "cuentan" | "cabecera">): GeometriaDelRitmo {
  const dias: readonly DiaDelRitmo[] = modelo.ritmo;
  const acumulado = escalaDeCuatroTramos(Math.max(modelo.meta, dias.at(-1)?.acumulado ?? 0));
  const porDia = escalaDeCuatroTramos(Math.max(0, ...dias.map((dia) => dia.cuentan)));
  const conFecha = dias.filter((dia) => ES_FECHA.test(dia.fecha));
  const promedio = conFecha.length ? conFecha.reduce((suma, dia) => suma + dia.cuentan, 0) / conFecha.length : null;
  const faltan = Math.max(0, modelo.meta - modelo.cuentan);
  const diasAlPromedio = promedio && promedio > 0 && faltan > 0 && !modelo.cabecera ? Math.ceil(faltan / promedio) : null;
  return { acumulado, porDia, promedio, diasAlPromedio };
}

/** Alto de un valor dentro de un panel de `alto` px, contra el tope de su eje. */
export function altoEnEscala(valor: number, escala: EscalaDelEje, alto: number): number {
  if (!(escala.tope > 0) || !(valor > 0)) return 0;
  return (Math.min(valor, escala.tope) / escala.tope) * alto;
}

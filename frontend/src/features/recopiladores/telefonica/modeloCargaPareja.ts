// Preparación › Operadores: cómo se compara la carga de cada operador con el promedio, qué cuotas dependen de una sola
// persona y una propuesta que las cubre y empareja los casos. Las cantidades vigentes son las del backend; la propuesta
// las estima con la misma proporción (casos de la cuota por carga) y el backend las recalcula al aplicarla.

import type { AsignacionTelefonica, ConfigDelReparto, RepartoTelefonico } from "../../../api/materialTelefonicaReparto";
import { cargaDe, operadoresEfectivos } from "./modeloAsignacion";

/** Bajo esta diferencia con el promedio la carga se describe como pareja. */
export const DIFERENCIA_PAREJA = 10;

export type ComparacionDeCarga = { texto: string; tono: "pareja" | "alta" | "baja" };

/** "25 % más que el promedio", "16 % menos que el promedio" o "Cerca del promedio". */
export function compararConElPromedio(casos: number, promedio: number): ComparacionDeCarga | null {
  if (!(promedio > 0)) return null;
  const pct = Math.round((casos / promedio - 1) * 100);
  if (Math.abs(pct) < DIFERENCIA_PAREJA) return { texto: "Cerca del promedio", tono: "pareja" };
  return pct > 0 ? { texto: `${pct} % más que el promedio`, tono: "alta" } : { texto: `${-pct} % menos que el promedio`, tono: "baja" };
}

export function promedioPorOperador(reparto: RepartoTelefonico): number {
  const n = reparto.por_operador.length;
  return n ? reparto.por_operador.reduce((t, p) => t + p.total, 0) / n : 0;
}

/** Las cuotas con casos que atiende una sola persona, si la campaña tiene más de un operador. */
export function cuotasConUnaPersona(c: ConfigDelReparto, asignacion: AsignacionTelefonica = c.asignacion): { cuota: string; operador: string; casos: number }[] {
  if (!c.reparto.disponible || c.responsables.length < 2) return [];
  const efectivos = operadoresEfectivos(c, asignacion);
  return c.reparto.cuotas.flatMap((q) => {
    const ops = efectivos[q.valor] ?? [];
    return q.casos > 0 && ops.length === 1 ? [{ cuota: q.valor, operador: ops[0], casos: q.casos }] : [];
  });
}

type Reparto = Record<string, string[]>;

function totales(c: ConfigDelReparto, asignacion: AsignacionTelefonica, ops: Reparto): Map<string, number> {
  const t = new Map(c.responsables.map((o) => [o, 0]));
  for (const q of c.reparto.cuotas) {
    const suma = (ops[q.valor] ?? []).reduce((n, o) => n + cargaDe(asignacion, o), 0);
    for (const o of ops[q.valor] ?? []) t.set(o, (t.get(o) ?? 0) + (q.casos * cargaDe(asignacion, o)) / suma);
  }
  return t;
}

const mayor = (t: Map<string, number>) => Math.max(...t.values());

export type PropuestaDeReparto = {
  asignacion: AsignacionTelefonica;
  /** Quién se agrega a qué cuota. */
  cambios: { operador: string; cuota: string }[];
  mayorAntes: number;
  mayorDespues: number;
};

/**
 * Agrega operadores a cuotas, nunca quita: primero una segunda persona a cada cuota que depende de una sola y después
 * a las cuotas de quien lleva más casos, mientras eso baje la carga más alta. Siempre entra quien lleva menos.
 * `null` si no hay cuotas de una sola persona ni una carga alta que baje, o si falta asignar alguna cuota.
 */
export function propuestaDeReparto(c: ConfigDelReparto, asignacion: AsignacionTelefonica = c.asignacion): PropuestaDeReparto | null {
  const { reparto } = c;
  if (!reparto.disponible || c.responsables.length < 2 || reparto.sin_operadores.length) return null;
  const solas = cuotasConUnaPersona(c, asignacion);
  const antes = totales(c, asignacion, operadoresEfectivos(c, asignacion));
  const promedio = promedioPorOperador(reparto);
  const cargaAlta = mayor(antes) > promedio * (1 + DIFERENCIA_PAREJA / 100);
  if (!solas.length && !cargaAlta) return null;
  const ops: Reparto = Object.fromEntries(Object.entries(operadoresEfectivos(c, asignacion)).map(([q, l]) => [q, [...l]]));
  const cambios: PropuestaDeReparto["cambios"] = [];
  const conMenos = (cuota: string) => {
    const t = totales(c, asignacion, ops);
    return c.responsables.filter((o) => !(ops[cuota] ?? []).includes(o)).sort((a, b) => (t.get(a) ?? 0) - (t.get(b) ?? 0))[0];
  };
  const sumar = (cuota: string, operador: string) => { ops[cuota] = [...(ops[cuota] ?? []), operador]; cambios.push({ operador, cuota }); };
  for (const s of [...solas].sort((a, b) => b.casos - a.casos)) {
    const o = conMenos(s.cuota);
    if (o) sumar(s.cuota, o);
  }
  // Cada paso baja la carga más alta en al menos un caso: termina.
  for (let paso = 0; paso < c.responsables.length * 2; paso += 1) {
    const t = totales(c, asignacion, ops);
    const tope = mayor(t);
    if (tope <= promedio * (1 + DIFERENCIA_PAREJA / 100)) break;
    const quien = [...t].find(([, n]) => n === tope)?.[0];
    const mejor = reparto.cuotas
      .filter((q) => quien !== undefined && (ops[q.valor] ?? []).includes(quien))
      .flatMap((q) => {
        const o = conMenos(q.valor);
        if (!o) return [];
        const prueba = totales(c, asignacion, { ...ops, [q.valor]: [...(ops[q.valor] ?? []), o] });
        return [{ cuota: q.valor, operador: o, tope: mayor(prueba) }];
      })
      .sort((a, b) => a.tope - b.tope)[0];
    if (!mejor || mejor.tope > tope - 1) break;
    sumar(mejor.cuota, mejor.operador);
  }
  if (!cambios.length) return null;
  return {
    asignacion: { ...asignacion, operadores_por_cuota: ops },
    cambios,
    mayorAntes: Math.round(mayor(antes)),
    mayorDespues: Math.round(mayor(totales(c, asignacion, ops))),
  };
}

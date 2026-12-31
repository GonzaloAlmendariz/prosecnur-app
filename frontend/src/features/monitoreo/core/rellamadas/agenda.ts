/** La agenda de rellamadas: los casos de la cola que piden una llamada, por la franja que les toca. */

import type { RellamadaCorregida } from "../../../../api/monitoreoRellamadas";
import type { CasoDeCola } from "../colaDeInsistenciaModel";
import {
  ETIQUETA_DE_FRANJA, FRANJAS, franjaDe, momentoDeLaObservacion, momentoDeLasColumnas, normal, type Franja, type Momento,
} from "./momentoDeRellamada";

export type OrigenDelMomento = "app" | "hoja" | "observacion";

export type CitaDelCaso = { momento: Momento | null; franja: Franja; origen: OrigenDelMomento | null };

export type AgendaDeRellamadas = ReadonlyMap<string, CitaDelCaso>;

/** El código como lo compara el motor: mayúsculas, sin guiones ni espacios. */
export const claveDeCodigo = (codigo: string) => codigo.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Lo que dice la fila de la hoja: con una llamada nueva cambia, y la corrección hecha en la app deja de valer. */
export function filaDelCaso(caso: Pick<CasoDeCola, "fecha" | "intentos" | "status">): string {
  return [caso.fecha ?? "", caso.intentos ?? "", caso.status].join("|");
}

/** Los status que piden otra llamada, tengan o no un momento anotado. */
const pideLlamada = (status: string) => /\bdespues\b|reagend|rellamad/.test(normal(status));

function citaDe(caso: CasoDeCola, corregida: RellamadaCorregida | undefined, ahora: Date): CitaDelCaso | null {
  if (corregida && corregida.fila === filaDelCaso(caso)) {
    const momento = corregida.fecha || corregida.hora != null ? { fecha: corregida.fecha, hora: corregida.hora } : null;
    return { momento, franja: franjaDe(momento, ahora), origen: "app" };
  }
  const deLaHoja = momentoDeLasColumnas(caso.fechaRellamada ?? null, caso.horaRellamada ?? null);
  if (deLaHoja) return { momento: deLaHoja, franja: franjaDe(deLaHoja, ahora), origen: "hoja" };
  const leido = momentoDeLaObservacion(caso.observacion, caso.fecha);
  if (leido) return { momento: leido, franja: franjaDe(leido, ahora), origen: "observacion" };
  return pideLlamada(caso.status) ? { momento: null, franja: "sin", origen: null } : null;
}

/** Los casos que piden una llamada. Quien ya tiene su efectiva en la plataforma no entra. */
export function agendaDeRellamadas(casos: readonly CasoDeCola[], corregidas: readonly RellamadaCorregida[], ahora: Date): AgendaDeRellamadas {
  const porCodigo = new Map(corregidas.map((r) => [claveDeCodigo(r.codigo), r]));
  const agenda = new Map<string, CitaDelCaso>();
  for (const caso of casos) {
    if (caso.efectivaKobo) continue;
    const cita = citaDe(caso, porCodigo.get(claveDeCodigo(caso.codigo)), ahora);
    if (cita) agenda.set(caso.codigo, cita);
  }
  return agenda;
}

/** Cuántos casos hay en cada franja, en el orden de la agenda; solo las que tienen alguno. */
export function conteoPorFranja(casos: readonly CasoDeCola[], agenda: AgendaDeRellamadas): Array<{ id: Franja; etiqueta: string; casos: number }> {
  return FRANJAS
    .map((f) => ({ ...f, casos: casos.filter((c) => agenda.get(c.codigo)?.franja === f.id).length }))
    .filter((f) => f.casos > 0);
}

export type FaltantePorCuota = ReadonlyMap<string, number>;

/** Lo que falta en cada cuota con meta. */
export function faltantePorCuota(cuotas: ReadonlyArray<{ actor: string; effective: number; meta: number | null }>): FaltantePorCuota {
  return new Map(cuotas.filter((c) => c.meta != null).map((c) => [normal(c.actor), Math.max(0, (c.meta as number) - c.effective)]));
}

export const faltaEnLaCuota = (caso: Pick<CasoDeCola, "cuota">, faltantes: FaltantePorCuota): number | null => (
  caso.cuota ? faltantes.get(normal(caso.cuota)) ?? null : null
);

/**
 * Los casos de una franja: primero los de las cuotas a las que les falta más; dentro de cada una, el orden que ya
 * traían. Una cuota sin meta va al final.
 */
export function casosDeLaFranja(casos: readonly CasoDeCola[], agenda: AgendaDeRellamadas, franja: Franja, faltantes: FaltantePorCuota): CasoDeCola[] {
  const falta = (c: CasoDeCola) => faltaEnLaCuota(c, faltantes) ?? -1;
  return casos.filter((c) => agenda.get(c.codigo)?.franja === franja).sort((a, b) => falta(b) - falta(a));
}

/** De dónde sale el momento, para la ficha del caso. */
export const FUENTE_DEL_MOMENTO: Record<OrigenDelMomento, string> = {
  app: "Elegido en la app",
  hoja: "Columnas de rellamada de la hoja",
  observacion: "Observación del operador",
};

/** La nota de la rellamada en el mensaje para el equipo; vacía sin momento. */
export function notaDeLaCita(cita: CitaDelCaso | undefined): string {
  return cita && cita.franja !== "sin" ? `llamar: ${ETIQUETA_DE_FRANJA[cita.franja].toLocaleLowerCase("es")}` : "";
}

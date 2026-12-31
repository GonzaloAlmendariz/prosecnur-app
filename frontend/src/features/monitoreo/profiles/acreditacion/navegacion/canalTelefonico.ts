import type { MonitoreoActorUnit, MonitoreoSource } from "../../../../../api/monitoreo";
import { claveDeActor, basesQueNecesita } from "../../../fuentes/rosterDeActores";

/** El canal se declara como "telefonico", "Teléfono" o "Llamadas": la misma regla del motor (`monitoreo_estudio_telefono.R`). */
export function esFuenteTelefonica(source: Pick<MonitoreoSource, "dimensions" | "role">): boolean {
  const esTelefono = (texto: unknown) => /telef|phone|llamad/.test(claveDeActor(String(texto ?? "")));
  return esTelefono(source.dimensions?.canal) || esTelefono(source.role) || source.role === "barrido";
}

/** Las vistas de llamadas existen si alguna fuente es telefónica o si un público declara ese canal, aunque falte su hoja. */
export function estudioConTelefono(fuentes: readonly MonitoreoSource[], publicos: readonly MonitoreoActorUnit[]): boolean {
  return fuentes.some((fuente) => fuente.enabled && esFuenteTelefonica(fuente))
    || publicos.some((publico) => basesQueNecesita(publico).barrido);
}

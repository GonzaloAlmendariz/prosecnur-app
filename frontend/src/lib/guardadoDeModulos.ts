// Lo que cada módulo todavía no terminó de llevar al motor: en camino o fallido. El indicador del proyecto lo resume.
// Un fallo se queda, aunque se salga del módulo, hasta que un envío llegue.

import { useEffect, useRef, useSyncExternalStore } from "react";

/** Espera única entre el último cambio y su envío al motor, en todos los módulos. */
export const ESPERA_DE_GUARDADO_MS = 1000;

export type AvanceDeGuardado = "guardando" | "error";
export type GuardadoFallido = { area: string; causa: string; reintentar: () => unknown };
export type GuardadoDeModulos = { guardando: readonly string[]; fallidos: readonly GuardadoFallido[] };

const VACIO: GuardadoDeModulos = { guardando: [], fallidos: [] };
const entradas = new Map<string, { avance: AvanceDeGuardado; causa: string; reintentar: () => unknown }>();
const oyentes = new Set<() => void>();
let foto = VACIO;

function publicar() {
  const guardando: string[] = [];
  const fallidos: GuardadoFallido[] = [];
  entradas.forEach(({ avance, causa, reintentar }, area) => {
    if (avance === "guardando") guardando.push(area);
    else fallidos.push({ area, causa, reintentar });
  });
  foto = guardando.length || fallidos.length ? { guardando, fallidos } : VACIO;
  oyentes.forEach((avisar) => avisar());
}

/** `null`: el módulo no tiene nada en camino. */
export function reportarGuardado(area: string, avance: AvanceDeGuardado | null, reintentar: () => unknown, causa = ""): void {
  const previa = entradas.get(area);
  if ((previa?.avance ?? null) === avance && (previa?.causa ?? "") === causa) {
    if (previa) previa.reintentar = reintentar;
    return;
  }
  if (avance) entradas.set(area, { avance, causa, reintentar });
  else entradas.delete(area);
  publicar();
}

/** Con otro proyecto, lo pendiente era del anterior. */
export function olvidarGuardados(): void {
  entradas.clear();
  publicar();
}
if (typeof window !== "undefined") window.addEventListener("pulso:session-changed", olvidarGuardados);

export const guardadoDeModulos = (): GuardadoDeModulos => foto;

export function useGuardadoDeModulos(): GuardadoDeModulos {
  return useSyncExternalStore((avisar) => { oyentes.add(avisar); return () => { oyentes.delete(avisar); }; }, guardadoDeModulos, guardadoDeModulos);
}

/** Vuelve a enviar todo lo que falló. Cada módulo reporta el resultado del suyo. */
export async function reintentarGuardados(): Promise<void> {
  await Promise.allSettled(foto.fallidos.map(async (f) => f.reintentar()));
}

/** Para un módulo cuyo guardado vive en su pantalla. Al salir, lo que estaba en camino deja de contarse y un fallo se queda. */
export function useReporteDeGuardado(area: string, avance: AvanceDeGuardado | null, reintentar: () => unknown, causa = ""): void {
  const vigente = useRef(reintentar);
  vigente.current = reintentar;
  const ultimo = useRef(avance);
  ultimo.current = avance;
  useEffect(() => {
    reportarGuardado(area, avance, () => vigente.current(), causa);
  }, [area, avance, causa]);
  useEffect(() => () => {
    if (ultimo.current === "guardando") reportarGuardado(area, null, () => undefined);
  }, [area]);
}

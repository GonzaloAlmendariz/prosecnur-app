import { esperarEscriturasEnCurso } from "../../api/core";
import { confirmarCampoEnUso } from "../../lib/confirmarCampoEnUso";
import { flushPendingSyncs } from "../../lib/pendingFlushRegistry";
import { flushGraficosConfigIfHydrated } from "../graficos/configSnapshot";
import { usePlanStore } from "../graficos/store";
import { flushHojasRutaWorkspaceIfHydrated } from "../hojasRuta/configSnapshot";

/**
 * Lleva al motor lo que la pantalla todavía no envió, en este orden: el campo que se está escribiendo, los guardados
 * con espera de cada módulo y los envíos en curso. Devuelve las áreas que no pudieron enviarse.
 */
async function llevarPendientes(): Promise<string[]> {
  await confirmarCampoEnUso();
  return flushPendingSyncs();
}

/** Antes de guardar, guardar como o duplicar. */
export async function llevarCambiosAlMotor(): Promise<string[]> {
  const fallidas = await llevarPendientes();
  await flushGraficosConfigIfHydrated();
  await flushHojasRutaWorkspaceIfHydrated();
  await esperarEscriturasEnCurso();
  return fallidas;
}

/** Antes de cerrar o de salir: solo lo que cambió, para no marcar como modificado un proyecto que no lo está. */
export async function llevarCambiosAntesDeCerrar(): Promise<void> {
  await llevarPendientes();
  if (usePlanStore.getState().dirty) await flushGraficosConfigIfHydrated().catch(() => false);
  await esperarEscriturasEnCurso();
}

const TOPE_AL_SALIR_MS = 2500;

/**
 * Antes de ir al selector o a otro proyecto, que descargan esta página. Con tope: un motor que está calculando no
 * puede dejar la app sin salida, y lo ya enviado se atiende cuando termine.
 */
export async function llevarCambiosAntesDeSalir(topeMs = TOPE_AL_SALIR_MS): Promise<void> {
  await Promise.race([
    llevarCambiosAntesDeCerrar().catch(() => undefined),
    new Promise<void>((resolve) => { setTimeout(resolve, topeMs); }),
  ]);
}

import {
  apiMonitoreoSheetsSyncAsync,
  apiMonitoreoSync,
  normalizeMonitoreoSheetsSyncResult,
  type MonitoreoConfig,
} from "../../../api/monitoreo";
import { apiMonitoreoRecalcular, type MonitoreoRecalcularResultado } from "../../../api/monitoreoRecalcular";
import { toast } from "../../../components/toasterStore";
import { esperarJobDeSync } from "./esperarJobDeSync";
import type { PeticionDeActualizar, PeticionDeTraer } from "./menuDeActualizar";
import { fusionarProgreso, type ProgresoDelSync } from "./pasosDelSync";
import { reciboDeFallo, reciboDeHojas, reciboDeRecalcular, reciboDeSync, type ReciboDelSync } from "./reciboDelSync";

/**
 * Corre una petición del control «Actualizar»: lanza el job, reporta su paso
 * al store del perfil, relee el estado y deja el recibo como aviso. Fuera de
 * React para poder probarla con un job simulado.
 */

export type ProgresoDelStore = ProgresoDelSync & { mode: "advance" | "full" };

export type AccionesDelStoreDeSync = {
  start: (progreso: ProgresoDelStore) => void;
  report: (progreso: ProgresoDelStore) => void;
  finish: () => void;
};

type Resultado = { ok: true } | { ok: false; mensaje: string };

/**
 * Lo que trajo un lanzamiento, en la forma que lee el recibo: el `result_data`
 * de `/api/monitoreo/sync` (`sync_summary`, `errors`) o el del job de hojas.
 */
export type ResultadoDelLanzamiento =
  | { tipo: "sync"; resultado: unknown }
  | { tipo: "hojas"; resultado: unknown; cuantas: number };

export type HerramientasDelLanzamiento = {
  config?: Partial<MonitoreoConfig>;
  /** Reporta el progreso al store del perfil; el paso no retrocede. */
  reportar: (progreso: ProgresoDelSync) => void;
  cancelado: () => boolean;
};

/**
 * Cómo se lanza lo que pide el control. Por defecto, las hojas van por
 * `/api/monitoreo/sheets/sync` y lo demás por `/api/monitoreo/sync`. Un perfil
 * con fuentes que no van por ahí —las ocurrencias de campo de Territorial—
 * inyecta el suyo y delega en `lanzarPorDefecto` lo que sí va.
 */
export type LanzadorDeActualizacion = (
  peticion: PeticionDeTraer,
  herramientas: HerramientasDelLanzamiento,
) => Promise<ResultadoDelLanzamiento>;

export const lanzarPorDefecto: LanzadorDeActualizacion = async (peticion, { config, reportar, cancelado }) => {
  if (peticion.tipo === "hojas") {
    const inicio = await apiMonitoreoSheetsSyncAsync(peticion.fuentes);
    reportar({ percent: 8, phase: "En cola", message: "Esperando al motor local..." });
    const snapshot = await esperarJobDeSync(inicio.job_id, reportar, cancelado);
    return {
      tipo: "hojas",
      resultado: normalizeMonitoreoSheetsSyncResult(snapshot.result_data),
      cuantas: peticion.fuentes.length,
    };
  }
  const inicio = await apiMonitoreoSync(config, peticion.fuentes, { syncMode: peticion.modo });
  reportar({ percent: 8, phase: "En cola", message: "Esperando al motor local..." });
  const snapshot = await esperarJobDeSync(inicio.job_id, reportar, cancelado);
  await esperarTablero(snapshot.result_data, reportar, cancelado);
  return { tipo: "sync", resultado: snapshot.result_data };
};

/**
 * Acreditación y telefónico: el sync deja lanzado el job que arma el tablero
 * (`tablero_job_id`) y la relectura del estado lo espera para encontrarlo hecho
 * en lugar de reconstruirlo en cada pestaña. Si ese job falla, el estado se
 * relee igual y el backend arma el tablero al pedirlo.
 */
async function esperarTablero(
  resultado: unknown,
  reportar: (progreso: ProgresoDelSync) => void,
  cancelado: () => boolean,
) {
  const jobId = resultado && typeof resultado === "object" ? (resultado as { tablero_job_id?: unknown }).tablero_job_id : null;
  if (typeof jobId !== "string" || !jobId) return;
  reportar({ percent: 97, phase: "Tablero", message: "Preparando el tablero..." });
  try {
    await esperarJobDeSync(jobId, reportar, cancelado);
  } catch (e) {
    if (cancelado()) throw e;
  }
}

let reciboALaVista: string | null = null;

/** Un recibo de error no se cierra solo: el de la actualización anterior se retira para que no se apilen. */
function retirarRecibo() {
  if (reciboALaVista) toast.cerrar(reciboALaVista);
  reciboALaVista = null;
}

export function emitirRecibo(recibo: ReciboDelSync) {
  const extra = recibo.detalle ? { detalle: recibo.detalle } : undefined;
  retirarRecibo();
  if (recibo.tono === "error") reciboALaVista = toast.error(recibo.mensaje, extra);
  else if (recibo.tono === "aviso") reciboALaVista = toast.aviso(recibo.mensaje, extra);
  else reciboALaVista = toast.exito(recibo.mensaje, extra);
}

export async function ejecutarActualizacion(
  peticion: PeticionDeActualizar,
  {
    config,
    acciones,
    recargar,
    alEmpezar,
    alFallar,
    cancelado = () => false,
    lanzar = lanzarPorDefecto,
  }: {
    config?: Partial<MonitoreoConfig>;
    acciones: AccionesDelStoreDeSync;
    recargar: () => Promise<void>;
    alEmpezar?: () => void;
    alFallar?: (mensaje: string) => void;
    cancelado?: () => boolean;
    /** Lanzamiento propio del perfil; sin él, `lanzarPorDefecto`. */
    lanzar?: LanzadorDeActualizacion;
  },
): Promise<void> {
  const modo = peticion.tipo === "sync" ? peticion.modo : "full";
  let ultimo: ProgresoDelSync = { percent: 2, phase: "Preparando", message: "Preparando la actualización..." };
  const reportar = (siguiente: ProgresoDelSync) => {
    ultimo = fusionarProgreso(ultimo, siguiente);
    acciones.report({ mode: modo, ...ultimo });
  };
  const releer = async (): Promise<Resultado> => {
    try {
      await recargar();
      return { ok: true };
    } catch (e) {
      return { ok: false, mensaje: (e as Error).message };
    }
  };
  const cerrar = (recibo: ReciboDelSync, recalculo: Resultado) => {
    emitirRecibo(recibo);
    if (!recalculo.ok) alFallar?.(recalculo.mensaje);
  };

  retirarRecibo();
  acciones.start({ mode: modo, ...ultimo });
  alEmpezar?.();
  try {
    if (peticion.tipo === "recalcular") {
      reportar({ percent: 50, phase: "Recalculando", message: "Recalculando el tablero..." });
      // El backend limpia "Por recalcular" si solo cambió la configuración;
      // un cambio de fuentes sigue pidiendo una lectura (ítem 23).
      let resultado: MonitoreoRecalcularResultado | null = null;
      try {
        resultado = await apiMonitoreoRecalcular();
      } catch (e) {
        const fallo = { ok: false as const, mensaje: (e as Error).message };
        cerrar(reciboDeRecalcular(fallo), fallo);
        return;
      }
      const recalculo = await releer();
      cerrar(reciboDeRecalcular(recalculo, resultado.motivo), recalculo);
      return;
    }
    const traido = await lanzar(peticion, { config, reportar, cancelado });
    const recalculo = await releer();
    cerrar(
      traido.tipo === "hojas"
        ? reciboDeHojas(traido.resultado, traido.cuantas, recalculo)
        : reciboDeSync(traido.resultado, recalculo),
      recalculo,
    );
  } catch (e) {
    // Al salir del módulo el poll se corta, pero el job sigue: no es un fallo.
    if (!cancelado()) {
      const mensaje = (e as Error).message;
      emitirRecibo(reciboDeFallo(mensaje));
      alFallar?.(mensaje);
    }
  } finally {
    acciones.finish();
  }
}

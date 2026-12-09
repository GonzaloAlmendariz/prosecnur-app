// Avisos del plan al abrirlo (la población antigua que el backend migró): el GET de la config los trae UNA sola vez,
// lo haga quien lo haga (el calentamiento de arranque, la hidratación, un reintento). Este store es su único destino:
// - los guarda en sessionStorage con su sesión, así sobreviven a recargar la ventana y se descartan al cambiar de sesión;
// - en Láminas van al canal de Avisos (contador de la barra y panel);
// - mientras Gráficos está montado y nadie los vio, un toast los anuncia (también en el Editor anterior). Es sólo un
//   recordatorio: el detalle vive en Láminas › Avisos, así que se cierra solo a los `DURACION_TOAST_AVISOS_PLAN` ms (antes
//   no se cerraba y tapaba las últimas miniaturas de la tira e interceptaba sus clics). Fuera de Gráficos no hay toast.
//   Se dan por vistos al cerrarse ese toast (a mano o por tiempo) o al abrir el panel de Avisos; los avisos no se borran.

import { useEffect, useRef } from "react";
import { create } from "zustand";
import { getSession } from "../../api/core";
import { fijarSumideroAvisosConfig } from "../../api/graficosAvisosConfig";
import { toast, useToasterStore } from "../../components/toasterStore";
import { formatoConteo } from "../../lib/formatoNumero";

export const CLAVE_AVISOS_PLAN = "pulso.graficos.avisosPlan.v1";

export type AvisosPlanGuardados = { sid: string; avisos: string[]; visto: boolean };

type Almacen = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** La sesión del cliente; el módulo se importa también donde no hay `localStorage` usable (tests de Node). */
function sesionActual(): string {
  try {
    return getSession() ?? "";
  } catch {
    return "";
  }
}

function almacen(): Almacen | null {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
}

/** Lee lo guardado sólo si es de la sesión `sid`; lo de otra sesión se borra. */
export function leerAvisosPlan(a: Almacen | null, sid: string): AvisosPlanGuardados {
  const vacio: AvisosPlanGuardados = { sid, avisos: [], visto: false };
  if (!a) return vacio;
  try {
    const raw: unknown = JSON.parse(a.getItem(CLAVE_AVISOS_PLAN) ?? "null");
    if (!raw || typeof raw !== "object") return vacio;
    const r = raw as Record<string, unknown>;
    if (r.sid !== sid) {
      a.removeItem(CLAVE_AVISOS_PLAN);
      return vacio;
    }
    const avisos = Array.isArray(r.avisos) ? r.avisos.filter((x): x is string => typeof x === "string" && x.trim() !== "") : [];
    return { sid, avisos, visto: r.visto === true };
  } catch {
    return vacio;
  }
}

function guardar(a: Almacen | null, v: AvisosPlanGuardados) {
  try {
    a?.setItem(CLAVE_AVISOS_PLAN, JSON.stringify(v));
  } catch {
    // Sin sessionStorage (cuota, modo privado) el aviso sigue en memoria: no hay nada que hacer.
  }
}

type AvisosPlanStore = AvisosPlanGuardados & {
  recibir: (sid: string | null, avisos: readonly string[]) => void;
  marcarVisto: () => void;
};

export const useAvisosPlan = create<AvisosPlanStore>((set, get) => ({
  ...leerAvisosPlan(almacen(), sesionActual()),
  recibir: (sidRecibido, avisos) => {
    const sid = sidRecibido ?? "";
    const actual: AvisosPlanGuardados = get().sid === sid ? get() : { sid, avisos: [], visto: false };
    const nuevos = avisos.filter((x) => !actual.avisos.includes(x));
    if (!nuevos.length && actual === get()) return;
    const v = { sid, avisos: [...actual.avisos, ...nuevos], visto: nuevos.length ? false : actual.visto };
    guardar(almacen(), v);
    set(v);
  },
  marcarVisto: () => {
    const { sid, avisos, visto } = get();
    if (visto || !avisos.length) return;
    guardar(almacen(), { sid, avisos, visto: true });
    set({ visto: true });
  },
}));

/** Los avisos del plan de la sesión actual. */
export function useAvisosPlanSesion(): string[] {
  const sid = useAvisosPlan((s) => s.sid);
  const avisos = useAvisosPlan((s) => s.avisos);
  return sid === (sesionActual()) ? avisos : VACIO;
}
const VACIO: string[] = [];

/** Recordatorio: más que el aviso estándar (6 s) porque trae una segunda línea que hay que leer. */
export const DURACION_TOAST_AVISOS_PLAN = 10_000;

/** Título y opciones del toast; puro para fijar en test que se cierra solo y que remite al panel de Avisos.
 *  R22 (2026-12-09): el toast ya no copia el primer aviso (un párrafo de siete líneas con nombres de láminas): dice
 *  cuántos son y lleva a Avisos, donde está el detalle. */
export function toastAvisosPlan(avisos: readonly string[]): { mensaje: string; detalle: string; duracion: number } {
  return {
    mensaje: avisos.length === 1 ? "El plan de gráficos cambió al abrirlo" : `El plan de gráficos cambió al abrirlo (${formatoConteo(avisos.length)} avisos)`,
    detalle: "El detalle está en Láminas, panel Avisos.",
    duracion: DURACION_TOAST_AVISOS_PLAN,
  };
}

/**
 * El toast vivo (pasada 5 de la auditoría, R22): al cambiar de pestaña dentro de Gráficos el anfitrión se desmonta y se
 * vuelve a montar en el mismo paso, y el toast se cerraba y salía otro igual. El cierre se aplaza un turno: si el
 * anfitrión vuelve a montarse con la misma lista, recoge el toast que sigue abierto en vez de crear otro. StrictMode
 * hace lo mismo en desarrollo. Al salir de Gráficos el cierre sí ocurre y los avisos siguen sin ver.
 */
let vivo: { avisos: readonly string[]; id: string; cierre: ReturnType<typeof setTimeout> | null } | null = null;

/** Monta el toast recordatorio mientras Gráficos está abierto y los avisos no se vieron; se quita al salir. */
export function useAnuncioAvisosPlan(abrirAvisos?: () => void): void {
  const avisos = useAvisosPlanSesion();
  const visto = useAvisosPlan((s) => s.visto);
  const marcarVisto = useAvisosPlan((s) => s.marcarVisto);
  // La acción cambia con cada dirección; el toast no se rehace por eso: lee la última.
  const abrir = useRef(abrirAvisos);
  abrir.current = abrirAvisos;
  const conAccion = Boolean(abrirAvisos);
  useEffect(() => {
    if (!avisos.length || visto) return;
    const sigueAbierto = (id: string) => useToasterStore.getState().toasts.some((t) => t.id === id);
    let actual: NonNullable<typeof vivo>;
    if (vivo && vivo.avisos === avisos && sigueAbierto(vivo.id)) {
      if (vivo.cierre) clearTimeout(vivo.cierre);
      vivo.cierre = null;
      actual = vivo;
    } else {
      if (vivo) {
        if (vivo.cierre) clearTimeout(vivo.cierre);
        toast.cerrar(vivo.id);
      }
      const { mensaje, detalle, duracion } = toastAvisosPlan(avisos);
      const accion = conAccion ? { label: "Ver en Avisos", onSelect: () => abrir.current?.() } : undefined;
      actual = { avisos, id: toast.aviso(mensaje, { detalle, duracion, accion }), cierre: null };
      vivo = actual;
    }
    const id = actual.id;
    let propio = false;
    // Si el usuario lo cierra (o se cierra solo), queda visto; si lo quitamos al salir de Gráficos, no. Abrir Avisos lo
    // marca visto y este efecto, al re-correr, lo cierra.
    const soltar = useToasterStore.subscribe((s) => {
      if (!propio && !s.toasts.some((t) => t.id === id)) marcarVisto();
    });
    return () => {
      propio = true;
      soltar();
      actual.cierre = setTimeout(() => {
        if (vivo === actual) vivo = null;
        toast.cerrar(id);
      }, 0);
    };
  }, [avisos, visto, marcarVisto, conAccion]);
}

fijarSumideroAvisosConfig((sid, avisos) => useAvisosPlan.getState().recibir(sid, avisos));

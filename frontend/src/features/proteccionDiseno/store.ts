// Estado de la protección del diseño (ADR 0162), compartido por Ajustes, la
// barra de Cálculo de muestra y Hojas de ruta, la Ficha y la guardia de
// escrituras de apiFetch.

import { useEffect } from "react";
import { create } from "zustand";

import { ApiError, getSession, registrarGuardiaDeEscritura } from "../../api/core";
import {
  PROTECCION_DISENO_VACIA,
  apiProteccionDisenoActivar,
  apiProteccionDisenoBloquear,
  apiProteccionDisenoDesbloquear,
  apiProteccionDisenoEstado,
  apiProteccionDisenoQuitar,
  rutaDeDisenoBloqueada,
  type EstadoProteccionDiseno,
} from "../../api/proteccionDiseno";
import { toast } from "../../components/toasterStore";

export const MENSAJE_DISENO_PROTEGIDO =
  "El diseño del estudio está protegido. Desbloquéalo con la clave para cambiarlo.";

type Store = {
  estado: EstadoProteccionDiseno;
  /** Sesión a la que corresponde `estado`; otra sesión obliga a volver a leer. */
  sesion: string | null;
  cargando: boolean;
  cargar: () => Promise<void>;
  activar: (clave: string) => Promise<void>;
  desbloquear: (clave: string) => Promise<void>;
  bloquear: () => Promise<void>;
  quitar: (clave: string) => Promise<void>;
};

export const useProteccionDisenoStore = create<Store>((set) => {
  const recibir = (estado: EstadoProteccionDiseno) => set({ estado, sesion: getSession() });
  return {
    estado: PROTECCION_DISENO_VACIA,
    sesion: null,
    cargando: false,
    cargar: async () => {
      if (!getSession()) {
        set({ estado: PROTECCION_DISENO_VACIA, sesion: null });
        return;
      }
      set({ cargando: true });
      try {
        recibir(await apiProteccionDisenoEstado());
      } catch {
        // Sin motor o sin sesión no hay nada que proteger desde aquí: el motor sigue decidiendo.
      } finally {
        set({ cargando: false });
      }
    },
    activar: async (clave) => recibir(await apiProteccionDisenoActivar(clave)),
    desbloquear: async (clave) => recibir(await apiProteccionDisenoDesbloquear(clave)),
    bloquear: async () => recibir(await apiProteccionDisenoBloquear()),
    quitar: async (clave) => recibir(await apiProteccionDisenoQuitar(clave)),
  };
});

// La guardia de apiFetch: con el candado puesto, una ruta de diseño no sale y
// la persona ve por qué en vez de un error del motor.
registrarGuardiaDeEscritura((metodo, ruta) => {
  const { estado, sesion } = useProteccionDisenoStore.getState();
  if (!estado.bloqueada || sesion !== getSession()) return null;
  if (!rutaDeDisenoBloqueada(estado.rutasBloqueadas, metodo, ruta)) return null;
  avisarDisenoProtegido();
  return new ApiError("E_DISENO_PROTEGIDO", MENSAJE_DISENO_PROTEGIDO);
});

let ultimoAviso = 0;
/** Un solo aviso aunque una acción dispare varias escrituras seguidas. */
export function avisarDisenoProtegido() {
  const ahora = Date.now();
  if (ahora - ultimoAviso < 2500) return;
  ultimoAviso = ahora;
  toast.aviso("El diseño está protegido", {
    detalle: "Cálculo de muestra, Hojas de ruta y el tipo de estudio se pueden ver pero no cambiar. El candado de la barra pide la clave.",
  });
}

if (typeof window !== "undefined") {
  for (const evento of ["pulso:session-changed", "pulso:project-status-changed", "pulso:project-closed"]) {
    window.addEventListener(evento, () => void useProteccionDisenoStore.getState().cargar());
  }
  // El motor rechazó una escritura que el cliente no vio venir: se relee el estado y se avisa.
  window.addEventListener("pulso:diseno-protegido", () => {
    avisarDisenoProtegido();
    void useProteccionDisenoStore.getState().cargar();
  });
}

/** Estado de la protección para la sesión actual; lo lee al montar si no está al día. */
export function useProteccionDiseno() {
  const store = useProteccionDisenoStore();
  useEffect(() => {
    const st = useProteccionDisenoStore.getState();
    if (st.sesion !== getSession() && !st.cargando) void st.cargar();
  }, []);
  return store;
}

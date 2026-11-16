import { create } from "zustand";

/**
 * Estado de interfaz de Control › GPS de la jornada: efímero, no del proyecto.
 * Elegir otro encuestador o día corta la reproducción y vuelve al día entero.
 *
 * `t` es el momento de la reproducción (0 a 1; 1 es la jornada completa) y
 * avanza de a un formulario (`k / n`).
 */

type EstadoDeLaJornada = {
  aplicador: string | null;
  dia: string | null;
  caso: string | null;
  t: number;
  reproduciendo: boolean;
  /**
   * Lo que pidió un `foco` que el corte no tiene ("El encuestador P999 no tiene formularios en este corte"). La
   * dirección se reescribe con lo que se abrió (`foco`); el aviso vale mientras la dirección siga en ese foco.
   */
  avisoDelFoco: { texto: string; foco: string } | null;
  setAvisoDelFoco: (aviso: { texto: string; foco: string } | null) => void;
  elegirAplicador: (aplicador: string) => void;
  elegirDia: (dia: string) => void;
  setCaso: (id: string | null) => void;
  setT: (t: number) => void;
  setReproduciendo: (valor: boolean) => void;
};

export const useGpsDeJornada = create<EstadoDeLaJornada>()((set) => ({
  aplicador: null,
  dia: null,
  caso: null,
  t: 1,
  reproduciendo: false,
  avisoDelFoco: null,
  setAvisoDelFoco: (avisoDelFoco) => set({ avisoDelFoco }),
  elegirAplicador: (aplicador) => set({ aplicador, dia: null, caso: null, t: 1, reproduciendo: false, avisoDelFoco: null }),
  elegirDia: (dia) => set({ dia, caso: null, t: 1, reproduciendo: false, avisoDelFoco: null }),
  setCaso: (caso) => set({ caso }),
  setT: (t) => set({ t: Math.max(0, Math.min(1, t)) }),
  setReproduciendo: (reproduciendo) => set({ reproduciendo }),
}));

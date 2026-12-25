// ADR 0161 §2 (Preparación › Contactos): la lista de cada campaña se importa y se ajusta en Contactos. Las acciones
// siguen siendo las del editor (`useCorreos`, que guarda la plantilla antes de leer el mapeo y conoce la campaña
// vigente); el editor, que siempre está montado en la campaña, las publica aquí y Contactos las usa.

import { create } from "zustand";

import type { MailRecipientsMapping } from "../../../api/materialMail";

export type AccionesDeLista = {
  importar: (file: File) => Promise<void>;
  /** Arma la lista con quienes no respondieron en las rondas anteriores. */
  usarRonda: () => Promise<void>;
  mapear: (mapping: MailRecipientsMapping) => Promise<void>;
  olvidar: () => Promise<void>;
};

export const useListaDelCorreo = create<{ acciones: AccionesDeLista | null; setAcciones: (a: AccionesDeLista | null) => void }>((set) => ({
  acciones: null,
  setAcciones: (acciones) => set({ acciones }),
}));

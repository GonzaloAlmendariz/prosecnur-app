// ADR 0161 §2 (Preparación › Contactos): la lista de cada campaña se importa y se ajusta en Contactos. Las acciones
// siguen siendo las del editor (`useCorreos`, que guarda la plantilla antes de leer el mapeo y conoce la campaña
// vigente); el editor, que siempre está montado en la campaña, las publica aquí y Contactos las usa.

import { create } from "zustand";

import type { MailRecipientsMappingPut } from "../../../api/materialMail";

export type AccionesDeLista = {
  /** `hoja`: la del libro de Excel, o `"*"` para unir las que traen correos. */
  importar: (file: File, hoja?: string | null) => Promise<void>;
  /** Arma la lista con quienes no respondieron en las rondas anteriores. */
  usarRonda: () => Promise<void>;
  mapear: (mapping: MailRecipientsMappingPut) => Promise<void>;
  olvidar: () => Promise<void>;
  /** Vuelve a leer la lista guardada: "Generar enlaces" le agrega una columna y la asocia a un campo. */
  releer: () => Promise<void>;
};

/** El archivo de la última importación, para leer otra hoja sin elegirlo de nuevo. Vive mientras la app está abierta. */
export type ArchivoImportado = { file: File; importedAt: string | null };

type EstadoDeLista = {
  acciones: AccionesDeLista | null;
  setAcciones: (a: AccionesDeLista | null) => void;
  archivo: ArchivoImportado | null;
  setArchivo: (archivo: ArchivoImportado | null) => void;
};

export const useListaDelCorreo = create<EstadoDeLista>((set) => ({
  archivo: null,
  setArchivo: (archivo) => set({ archivo }),
  acciones: null,
  setAcciones: (acciones) => set({ acciones }),
}));

// Un archivo que se eligió en un módulo y se abre en otro ("Abrir en Carga"). El navegador no deja pasarlo por la
// dirección, así que espera aquí hasta que la pantalla de destino lo toma o lo descarta.
import { create } from "zustand";

type Traslado = { archivo: File | null; dejar: (archivo: File) => void; retirar: () => void };

export const useArchivoEnTraslado = create<Traslado>((set) => ({
  archivo: null,
  dejar: (archivo) => set({ archivo }),
  retirar: () => set({ archivo: null }),
}));

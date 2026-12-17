/**
 * Vista previa de la apariencia en el lienzo: mientras el puntero o el foco están sobre un formato o una paleta de la
 * galería, el lienzo se pinta con ese tema sin tocar el documento. Al salir de la galería, al elegir o al cerrarla
 * vuelve el tema guardado. Estado de la interfaz, efímero: no va al `.pulso` ni a la dirección.
 */

import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import type { Tablero } from "../../modelo/tipos";

export type PreviaDeApariencia = {
  /** Tema que se ve en el lienzo mientras dura la vista previa. */
  tema: Tablero["tema"];
  /** Qué se está probando, para el aviso sobre el lienzo ("Formato Informe"). */
  rotulo: string;
};

type Estado = {
  previa: PreviaDeApariencia | null;
  /** La galería se cerró y el foco vuelve al botón que la abrió ("Cambiar formato"). */
  volverAlFoco: boolean;
  marcarRegreso: (volver: boolean) => void;
  mostrar: (previa: PreviaDeApariencia) => void;
  quitar: () => void;
};

export const usePreviaDeApariencia = create<Estado>((set) => ({
  previa: null,
  volverAlFoco: false,
  marcarRegreso: (volverAlFoco) => set({ volverAlFoco }),
  mostrar: (previa) => set({ previa }),
  quitar: () => set({ previa: null }),
}));

/** El tema que pinta el lienzo: el de la vista previa si hay una, si no el del documento. */
export function useTemaALaVista(tema: Tablero["tema"]): Tablero["tema"] {
  const previa = usePreviaDeApariencia((s) => s.previa);
  return previa ? previa.tema : tema;
}

/** Lo que dura el fundido de colores al cambiar de tema en el lienzo (`apariencia.css`, `[data-apa-fundido]`). */
const FUNDIDO_MS = 220;

/**
 * Atributo que enciende el fundido de colores del lienzo durante un cambio de tema (vista previa o aplicado) y se
 * retira al terminar: fuera de ese momento los bloques no llevan transiciones de color que estorben al editar.
 * Con movimiento reducido no se enciende.
 */
export function useFundidoDeTema(tema: Tablero["tema"], movimientoReducido: boolean): { "data-apa-fundido"?: "" } {
  const clave = `${String(tema.modo ?? "")}|${String(tema.formato ?? "")}|${String(tema.paleta ?? "")}`;
  const anterior = useRef(clave);
  const [activo, setActivo] = useState(false);
  useEffect(() => {
    if (anterior.current === clave) return undefined;
    anterior.current = clave;
    if (movimientoReducido) return undefined;
    setActivo(true);
    const t = window.setTimeout(() => setActivo(false), FUNDIDO_MS + 60);
    return () => window.clearTimeout(t);
  }, [clave, movimientoReducido]);
  return activo ? { "data-apa-fundido": "" } : {};
}

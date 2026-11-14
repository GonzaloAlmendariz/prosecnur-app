// Ranura del pie del diálogo de compartir (G2 de la segunda pasada, 2026-11-14). Los cuerpos de "Plan portátil" y
// "Exportar o importar secciones" son los mismos en el diálogo de Láminas y en el popover del Editor anterior. En el
// diálogo, sus acciones van al pie fijo del Dialog del kit (a 1024 x 600 quedaban bajo el pliegue, con el pie vacío);
// en el popover siguen en línea. El diálogo publica el nodo del pie por contexto y cada cuerpo pinta ahí sus acciones.

import { createContext, useContext, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Ranura = { enDialogo: boolean; nodo: HTMLElement | null };

const RanuraAcciones = createContext<Ranura>({ enDialogo: false, nodo: null });

export const ProveedorRanuraAcciones = RanuraAcciones.Provider;

/** `true` cuando el cuerpo vive en el diálogo del kit (sus acciones van al pie y el título lo da la cabecera). */
export function useEnDialogoCompartir(): boolean {
  return useContext(RanuraAcciones).enDialogo;
}

/**
 * Pinta las acciones en el pie del diálogo; fuera del diálogo, en su lugar. Dentro del diálogo, mientras el nodo del
 * pie no existe (el primer render) no pinta nada, para que las acciones no aparezcan un instante en el cuerpo.
 */
export function AccionesCompartir({ children }: { children: ReactNode }) {
  const { enDialogo, nodo } = useContext(RanuraAcciones);
  if (!enDialogo) return <>{children}</>;
  return nodo ? createPortal(children, nodo) : null;
}

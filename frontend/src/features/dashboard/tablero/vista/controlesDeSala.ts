/**
 * Dónde van los controles de Presentar (prototipo aprobado, `acciones.js`, "barra y esfera de esquina"; fila 3.31 del
 * inventario): en la barra de abajo o en una esfera de esquina, un botón "+" que abre los mismos controles en arco. La
 * elección se recuerda en este navegador; si el navegador no deja guardarla (modo privado, archivo abierto desde el
 * disco), se usa sin recordarla.
 *
 * Sin store, sin `src/lib`, `src/api` ni `src/components`: lo usan la app y el tablero publicado.
 */

import { useCallback, useState } from "react";

export type ControlesDeSala = "barra" | "esfera";

export const CLAVE_DE_LOS_CONTROLES = "prosecnur.presentar.controles";

/** La elección guardada, o la barra si no hay o no se puede leer. */
export function controlesGuardados(): ControlesDeSala {
  try {
    return window.localStorage.getItem(CLAVE_DE_LOS_CONTROLES) === "esfera" ? "esfera" : "barra";
  } catch {
    return "barra";
  }
}

function guardarControles(c: ControlesDeSala): void {
  try {
    window.localStorage.setItem(CLAVE_DE_LOS_CONTROLES, c);
  } catch {
    // Sin almacenamiento (modo privado, `file://` en algunos navegadores): la elección vale hasta cerrar.
  }
}

export function useControlesDeSala(): [ControlesDeSala, (c: ControlesDeSala) => void] {
  const [c, setC] = useState<ControlesDeSala>(controlesGuardados);
  const poner = useCallback((x: ControlesDeSala) => {
    setC(x);
    guardarControles(x);
  }, []);
  return [c, poner];
}

// Al eliminar una pieza aparece un aviso con Deshacer. El botón deshace esa eliminación y no otra cosa: si el
// cuestionario vuelve a cambiar, el aviso se retira.

import { useCallback, useEffect, useRef } from "react";
import type { UseToastDeck } from "../shell/ToastDeck";
import type { XlsformEditorWorkbook } from "../types";

export function useAvisoDeEliminado(workbook: XlsformEditorWorkbook | null, toasts: UseToastDeck) {
  const abierto = useRef<{ id: string; libro: XlsformEditorWorkbook | null } | null>(null);
  const { push, dismiss } = toasts;
  useEffect(() => {
    const aviso = abierto.current;
    if (!aviso) return;
    if (aviso.libro === null) aviso.libro = workbook;
    else if (aviso.libro !== workbook) {
      dismiss(aviso.id);
      abierto.current = null;
    }
  }, [dismiss, workbook]);
  return useCallback((pieza: string, rotas: number, deshacer: () => void) => {
    const id = push({
      kind: rotas > 0 ? "warn" : "info",
      title: `Se eliminó "${pieza.length > 60 ? `${pieza.slice(0, 59).trimEnd()}…` : pieza}"`,
      detail: rotas > 0
        ? `${rotas} ${rotas === 1 ? "celda apunta" : "celdas apuntan"} a un nombre que ya no existe. Revisa los avisos.`
        : undefined,
      durationMs: 8000,
      action: { label: "Deshacer", onClick: deshacer },
    });
    abierto.current = { id, libro: null };
  }, [push]);
}

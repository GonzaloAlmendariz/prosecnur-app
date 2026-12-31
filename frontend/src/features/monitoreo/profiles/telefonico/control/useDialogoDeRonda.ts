import { useEffect, useRef } from "react";

/**
 * Lo común a los dos diálogos de ronda: Escape cierra, el foco entra al
 * diálogo al abrir y vuelve a donde estaba al cerrar. Con `enElPanel`, el foco
 * va al panel y no al primer campo: abrir no deja un campo resaltado.
 */
export function useDialogoDeRonda<T extends HTMLElement>(onCerrar: () => void, { enElPanel = false }: { enElPanel?: boolean } = {}) {
  const raiz = useRef<T | null>(null);
  const cerrar = useRef(onCerrar);
  cerrar.current = onCerrar;
  useEffect(() => {
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const primero = enElPanel ? null : raiz.current?.querySelector<HTMLElement>("input, button:not(.mon-sup-cerrar), [tabindex]");
    (primero ?? raiz.current)?.focus();
    const alTeclear = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        cerrar.current();
      }
    };
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("keydown", alTeclear);
      previo?.focus();
    };
  }, []);
  return raiz;
}

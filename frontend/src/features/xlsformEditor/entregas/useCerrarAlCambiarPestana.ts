import { useEffect, useRef } from "react";

/**
 * La tarjeta anclada del XLSForm exportado cuelga del botón "Exportar .xlsx" y
 * tapa la cabecera de la pestaña de abajo (en "Versión impresa", el botón
 * "Exportar PDF"). Al pasar a otra pestaña ya cumplió: se cierra, salvo que la
 * exportación siga en curso. Lo exportado sigue en la bandeja "Entregables".
 */
export function useCerrarAlCambiarPestana(pestana: string, enCurso: boolean, cerrar: () => void): void {
  const previa = useRef(pestana);
  const enCursoRef = useRef(enCurso);
  enCursoRef.current = enCurso;
  const cerrarRef = useRef(cerrar);
  cerrarRef.current = cerrar;
  useEffect(() => {
    if (previa.current === pestana) return;
    previa.current = pestana;
    if (!enCursoRef.current) cerrarRef.current();
  }, [pestana]);
}

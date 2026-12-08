// Pie de la hoja de "Probar formulario": Anterior, la posición y Siguiente o Finalizar. Si algo de la página impide
// seguir, el aviso dice la causa encima de los botones (2026-12-08).

import { Check, ChevronLeft, ChevronRight } from "../../../../vendor/lucide-react";

export function PieDePrueba({ posicion, total, puedeVolver, esUltima, aviso, onAnterior, onSiguiente, onFinalizar }: {
  posicion: number;
  total: number;
  puedeVolver: boolean;
  esUltima: boolean;
  /** Por qué no se avanzó, después de intentarlo; vacío si nada lo impide. */
  aviso: string;
  onAnterior: () => void;
  onSiguiente: () => void;
  onFinalizar: () => void;
}) {
  return (
    <>
      {aviso ? <p className="pulso-xfsim-bloqueo" role="alert">{aviso}</p> : null}
      <footer className="pulso-xfsim-nav">
        <button type="button" className="pulso-xfsim-pill" disabled={!puedeVolver} onClick={onAnterior}>
          <ChevronLeft size={14} /> Anterior
        </button>
        <span className="pulso-xfsim-nav-count">{posicion} / {total}</span>
        {esUltima ? (
          <button type="button" className="pulso-xfsim-pill is-primary" onClick={onFinalizar} data-accion="finalizar-prueba">
            <Check size={14} /> Finalizar
          </button>
        ) : (
          <button type="button" className="pulso-xfsim-pill is-primary" onClick={onSiguiente}>
            Siguiente <ChevronRight size={14} />
          </button>
        )}
      </footer>
    </>
  );
}

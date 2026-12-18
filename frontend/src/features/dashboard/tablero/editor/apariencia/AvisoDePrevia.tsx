/**
 * Aviso al pie del lienzo mientras se ve una apariencia sin aplicarla: dice cuál se está viendo, para que la página
 * pintada distinto no se lea como un cambio guardado. Es un estado (`role="status"`), así el lector de pantalla
 * también lo anuncia.
 */

import { usePreviaDeApariencia } from "./usePreviaDeApariencia";

export function AvisoDePrevia() {
  const previa = usePreviaDeApariencia((s) => s.previa);
  return (
    <p className="tablero-apa-previa-estado" role="status">
      {previa ? <span key={previa.rotulo} className="tablero-apa-previa">{`Vista previa: ${previa.rotulo}. Haz clic en la opción para aplicarla.`}</span> : null}
    </p>
  );
}

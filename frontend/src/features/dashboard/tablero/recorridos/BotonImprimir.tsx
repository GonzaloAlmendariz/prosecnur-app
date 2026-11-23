/**
 * "Imprimir o guardar como PDF" en la cabecera del editor (prototipo aprobado,
 * `recorridos.js`, `R.imprimir`; hallazgo X1): arma la copia de todas las escenas, completas,
 * con sus cifras de R; la copia abre el diálogo del sistema cuando todas las tienen.
 */

import { useCallback, useState } from "react";

import { PulsoButton } from "../../../../components/PulsoButton";
import { Download } from "../../../../vendor/lucide-react";
import type { Recorrido } from "../modelo/tipos";
import { ImpresionDeLaminas } from "../vista/ImpresionDeLaminas";
import { useBasesDeLaVista } from "../estado/useBases";
import { useFuenteDeEscenasEnVivo } from "../estado/useCargasEnVivo";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";

export function BotonImprimir({ recorrido }: { recorrido: Recorrido }) {
  const [imprimiendo, setImprimiendo] = useState(false);
  const c = useContextoDeRecorridos();
  const { activa } = useBasesDeLaVista(c.tablero);
  const escenas = useFuenteDeEscenasEnVivo({ ...c, recorrido, activa });
  const terminar = useCallback(() => setImprimiendo(false), []);
  return (
    <>
      <PulsoButton
        variant="ghost"
        size="sm"
        className="tablero-rec-imprimir"
        aria-label="Imprimir o guardar como PDF"
        disabled={!recorrido.pasos.length || imprimiendo}
        onClick={() => setImprimiendo(true)}
      >
        <Download size={15} aria-hidden="true" />
        <span className="tablero-rec-imprimir-rotulo">{imprimiendo ? "Preparando la copia" : "Imprimir o guardar como PDF"}</span>
      </PulsoButton>
      {imprimiendo && escenas ? <ImpresionDeLaminas total={recorrido.pasos.length} escenas={escenas} alTerminar={terminar} /> : null}
    </>
  );
}

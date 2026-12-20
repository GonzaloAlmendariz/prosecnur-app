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
  const vacio = !recorrido.pasos.length;
  const apagado = vacio || imprimiendo;
  const rotulo = imprimiendo ? "Preparando la copia" : "Imprimir o guardar como PDF";
  return (
    <>
      <PulsoButton
        variant="secondary"
        size="sm"
        className="tablero-rec-imprimir"
        aria-label={rotulo}
        aria-disabled={apagado || undefined}
        ayuda={vacio ? "El recorrido no tiene escenas" : rotulo}
        onClick={() => !apagado && setImprimiendo(true)}
      >
        <Download size={15} aria-hidden="true" />
        <span className="tablero-rec-imprimir-rotulo">{rotulo}</span>
      </PulsoButton>
      {imprimiendo && escenas ? <ImpresionDeLaminas total={recorrido.pasos.length} escenas={escenas} alTerminar={terminar} /> : null}
    </>
  );
}

/**
 * Herramientas de la barra del módulo en Recorridos (prototipo aprobado, capturas
 * `22-v16-rec-editor`, `22-v14-rec-lectura`): "Presentar" y el interruptor "Vista previa",
 * que en Recorridos muestra la lectura por láminas (`vista=previa`). En la lectura, "Presentar"
 * va en la barra de la lectura, como en el tablero publicado.
 */

import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { PESTANA_RECORRIDO_NUEVO } from "../../../../lib/navegacion/catalogos/dashboard";
import { useSeccion } from "../../../../lib/navegacion/useDireccion";
import { recorridoElegido } from "../estado/useRecorridosStore";
import { useTableroStore } from "../estado/useTableroStore";
import { useAlcanceTablero } from "../navegacion/useAlcanceTablero";
import { BotonPresentar } from "./BotonPresentar";

export function HerramientasDeRecorridos() {
  const documento = useTableroStore((s) => s.documento);
  const { pestana } = useSeccion("dashboard");
  const { vistaPrevia, ponerVistaPrevia } = useAlcanceTablero();
  const recorrido = documento && pestana !== PESTANA_RECORRIDO_NUEVO ? recorridoElegido(documento, pestana).recorrido : null;
  const conLaminas = Boolean(recorrido && recorrido.pasos.length);
  return (
    <>
      {/* En la lectura, Presentar va en su barra (la del tablero publicado), junto a "Volver al tablero". */}
      {vistaPrevia && conLaminas ? null : <BotonPresentar />}
      <PulsoSwitch
        size="sm"
        className="tablero-barra-vista-previa"
        label="Vista previa"
        checked={vistaPrevia && conLaminas}
        disabled={!conLaminas}
        onCheckedChange={ponerVistaPrevia}
      />
    </>
  );
}

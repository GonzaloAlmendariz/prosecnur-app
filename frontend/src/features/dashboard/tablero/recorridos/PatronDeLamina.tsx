/**
 * Patrón de escena (prototipo aprobado, `recorridos.js`, `abrirPatron`; captura `22-v15-rec-patron-divisor`): lo que
 * se fija una vez y vale para todo el recorrido, el lugar del logo, el nombre del estudio y la fecha en el pie, la
 * numeración y los márgenes. El documento ya los guarda (`recorrido.patron`).
 *
 * Vive en el formato del recorrido (`PanelDelFormato`), junto al estilo y la paleta: antes era un desplegable propio
 * en la cabecera del escenario (`panel=patron`, que ahora abre el formato).
 */

import { Segmentado } from "../editor/controles/Segmentado";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import type { PatronDeLamina as Patron, Recorrido } from "../modelo/tipos";
import { patronRecorrido } from "./accionesDeRecorridos";

const LOGO = [["arriba", "Arriba"], ["abajo", "Abajo"], ["ninguno", "Sin logo"]] as const;
const MARGEN = [["normal", "Normales"], ["amplio", "Amplios"]] as const;

export function PatronDeLamina({ recorrido }: { recorrido: Recorrido }) {
  const pt = recorrido.patron;
  const cambiar = (cambios: Partial<Patron>) => patronRecorrido(recorrido.id, cambios);
  return (
    <div className="tablero-rec-patron-cuerpo" data-qa-geometry-group="tablero/recorridos/patron" data-qa-geometry-contract="intrinsic">
      <PulsoField label="Logo" group>
        <Segmentado valor={pt.logo} opciones={LOGO} alCambiar={(logo) => cambiar({ logo })} etiqueta="Lugar del logo" />
      </PulsoField>
      <div className="tablero-rec-patron-switches" data-qa-geometry-group="tablero/recorridos/patron-interruptores" data-qa-geometry-contract="intrinsic">
        <PulsoSwitch size="sm" label="Nombre del estudio en el pie" checked={pt.estudio} onCheckedChange={(estudio) => cambiar({ estudio })} />
        <PulsoSwitch size="sm" label="Fecha en el pie" checked={pt.fecha} onCheckedChange={(fecha) => cambiar({ fecha })} />
        <PulsoSwitch size="sm" label="Numeración" checked={pt.numero} onCheckedChange={(numero) => cambiar({ numero })} />
      </div>
      <PulsoField label="Márgenes" group>
        <Segmentado valor={pt.margen} opciones={MARGEN} alCambiar={(margen) => cambiar({ margen })} etiqueta="Márgenes de la escena" />
      </PulsoField>
    </div>
  );
}

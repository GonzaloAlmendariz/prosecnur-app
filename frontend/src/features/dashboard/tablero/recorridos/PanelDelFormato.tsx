/**
 * Formato del recorrido, en el panel de la derecha del armado en lugar del de la escena (`InspectorDelArmado`): lo que
 * vale para todas las escenas. Grupos plegables como los de la escena: Estilo (la galería con vista previa en el
 * escenario) y Patrón de escena (logo, pie, numeración y márgenes). Se enlaza con `?panel=formato`.
 */

import { NOMBRES_DE_ESTILO } from "../modelo/maquetas";
import { LayoutTemplate, Palette } from "../../../../vendor/lucide-react";
import { estiloRecorrido } from "./accionesDeRecorridos";
import { useArmado } from "./armado";
import { GrupoDelPanel } from "./GrupoDelPanel";
import { PatronDeLamina } from "./PatronDeLamina";
import { SelectorDeEstilo } from "./SelectorDeEstilo";

const LOGO: Readonly<Record<string, string>> = { arriba: "logo arriba", abajo: "logo abajo", ninguno: "sin logo" };

export function PanelDelFormato() {
  const a = useArmado();
  // El armado dibuja con la vista previa; el formato muestra y guarda lo que el documento tiene.
  const r = a.tablero.recorridos.find((x) => x.id === a.recorrido.id) ?? a.recorrido;
  const pt = r.patron;
  const resumenPatron = [LOGO[pt.logo], pt.numero ? "con numeración" : "sin numeración", pt.margen === "amplio" ? "márgenes amplios" : null].filter(Boolean).join(", ");
  return (
    <div className="tablero-arm-panel-vista" id="tablero-arm-formato" role="region" aria-label="Formato del recorrido">
      <header className="tablero-arm-panel-cab">
        <span className="tablero-arm-panel-nombre">
          <small>Vale para todas las escenas</small>
          <strong>{r.nombre.trim() || "Recorrido sin nombre"}</strong>
        </span>
      </header>
      <div className="tablero-arm-panel-cuerpo" data-qa-geometry-group="tablero/armado-formato" data-qa-geometry-contract="intrinsic">
        <GrupoDelPanel grupo="estilo" titulo="Estilo" icono={Palette} resumen={NOMBRES_DE_ESTILO[r.estilo]}>
          <SelectorDeEstilo recorrido={r} paso={a.paso} indice={a.indice} alCambiar={(e) => estiloRecorrido(r.id, e)} />
        </GrupoDelPanel>
        <GrupoDelPanel grupo="patron" titulo="Patrón de escena" icono={LayoutTemplate} resumen={resumenPatron}>
          <PatronDeLamina recorrido={r} />
        </GrupoDelPanel>
      </div>
    </div>
  );
}

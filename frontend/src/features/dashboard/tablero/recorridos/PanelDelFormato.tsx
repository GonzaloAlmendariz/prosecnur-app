/**
 * Formato del recorrido, en el panel de la derecha del armado en lugar del de la escena (`InspectorDelArmado`): lo que
 * vale para todas las escenas. Grupos plegables como los de la escena: Estilo (la galería con vista previa en el
 * escenario), Paleta (sus muestras, también con vista previa) y Patrón de escena (logo, pie, numeración y márgenes),
 * y la Revisión del guion (las buenas prácticas de todo el recorrido, con su escena y su arreglo). Se enlaza con `?panel=formato`.
 */

import { NOMBRES_DE_FORMA, formaDe } from "../modelo/formasDeRecorrido";
import { NOMBRES_DE_ESTILO } from "../modelo/maquetas";
import { NOMBRES_DE_PALETA, paletaDe } from "../modelo/paletasDeRecorrido";
import { ClipboardCheck, Contact, LayoutPanelTop, LayoutTemplate, Paintbrush, Palette } from "../../../../vendor/lucide-react";
import { cuentaDelGuion } from "../modelo/buenasPracticas";
import { estiloRecorrido, formaRecorrido, paletaRecorrido } from "./accionesDeRecorridos";
import { useArmado } from "./armado";
import { CreditosDelRecorrido } from "./CreditosDelRecorrido";
import { GrupoDelPanel } from "./GrupoDelPanel";
import { PatronDeLamina } from "./PatronDeLamina";
import { useRevisionDelGuion } from "./revisionDelGuion";
import { RevisionDelRecorrido } from "./RevisionDelRecorrido";
import { SelectorDeEstilo } from "./SelectorDeEstilo";
import { SelectorDeForma } from "./SelectorDeForma";
import { SelectorDePaleta } from "./SelectorDePaleta";

const LOGO: Readonly<Record<string, string>> = { arriba: "logo arriba", abajo: "logo abajo", ninguno: "sin logo" };

export function PanelDelFormato({ alElegir }: { alElegir: (id: string) => void }) {
  const a = useArmado();
  const avisos = useRevisionDelGuion();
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
        <GrupoDelPanel grupo="forma" titulo="Forma" icono={LayoutPanelTop} resumen={NOMBRES_DE_FORMA[formaDe(r)]}>
          <SelectorDeForma recorrido={r} paso={a.paso} indice={a.indice} alCambiar={(f) => formaRecorrido(r.id, f)} />
        </GrupoDelPanel>
        <GrupoDelPanel grupo="creditos" titulo="Créditos de la portada" icono={Contact} resumen={r.elaborado_por?.trim() || "PULSO PUCP"}>
          <CreditosDelRecorrido recorrido={r} />
        </GrupoDelPanel>
        <GrupoDelPanel grupo="estilo" titulo="Estilo" icono={Palette} resumen={NOMBRES_DE_ESTILO[r.estilo]}>
          <SelectorDeEstilo recorrido={r} paso={a.paso} indice={a.indice} alCambiar={(e) => estiloRecorrido(r.id, e)} />
        </GrupoDelPanel>
        <GrupoDelPanel grupo="paleta" titulo="Paleta" icono={Paintbrush} resumen={NOMBRES_DE_PALETA[paletaDe(r)]}>
          <SelectorDePaleta paleta={paletaDe(r)} alCambiar={(x) => paletaRecorrido(r.id, x)} />
        </GrupoDelPanel>
        <GrupoDelPanel grupo="patron" titulo="Patrón de escena" icono={LayoutTemplate} resumen={resumenPatron}>
          <PatronDeLamina recorrido={r} />
        </GrupoDelPanel>
        <GrupoDelPanel grupo="revision" titulo="Revisión del guion" icono={ClipboardCheck} resumen={cuentaDelGuion(avisos) || "Sin avisos"}>
          <RevisionDelRecorrido avisos={avisos} alElegir={alElegir} />
        </GrupoDelPanel>
      </div>
    </div>
  );
}

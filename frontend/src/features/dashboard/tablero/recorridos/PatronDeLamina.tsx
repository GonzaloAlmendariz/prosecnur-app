/**
 * Patrón de lámina (prototipo aprobado, `recorridos.js`, `abrirPatron`; captura
 * `22-v15-rec-patron-divisor`): lo que se fija una vez y vale para todo el recorrido, el
 * lugar del logo, el nombre del estudio y la fecha en el pie, la numeración y los márgenes.
 * El documento ya los guarda (`recorrido.patron`).
 *
 * Se abre desde "Patrón" en la cabecera del editor y se enlaza con `?panel=patron`
 * (`usePanelDireccionable`). Es un panel desplegable, no modal: Esc o un clic fuera lo
 * cierran y el foco vuelve al botón.
 */

import { useEffect, useRef } from "react";

import { Segmentado } from "../editor/controles/Segmentado";
import { CabeceraPanel } from "../../../../components/CabeceraPanel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { PANEL_PATRON_RECORRIDO } from "../../../../lib/navegacion/catalogos/dashboard";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { Settings2 } from "../../../../vendor/lucide-react";
import type { PatronDeLamina as Patron, Recorrido } from "../modelo/tipos";
import { patronRecorrido } from "./accionesDeRecorridos";

const LOGO = [["arriba", "Arriba"], ["abajo", "Abajo"], ["ninguno", "Sin logo"]] as const;
const MARGEN = [["normal", "Normales"], ["amplio", "Amplios"]] as const;

export function PatronDeLamina({ recorrido }: { recorrido: Recorrido }) {
  const panel = usePanelDireccionable(PANEL_PATRON_RECORRIDO);
  const boton = useRef<HTMLButtonElement | null>(null);
  const caja = useRef<HTMLDivElement | null>(null);
  const pt = recorrido.patron;
  const cambiar = (cambios: Partial<Patron>) => patronRecorrido(recorrido.id, cambios);
  const { abierto, cerrar } = panel;

  // Esc o un clic fuera lo cierran; el foco vuelve al botón.
  useEffect(() => {
    if (!abierto) return undefined;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      cerrar();
      boton.current?.focus();
    };
    const fuera = (e: PointerEvent) => {
      const t = e.target instanceof Node ? e.target : null;
      if (t && !caja.current?.contains(t) && !boton.current?.contains(t)) cerrar();
    };
    document.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", fuera);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.removeEventListener("pointerdown", fuera);
    };
  }, [abierto, cerrar]);

  return (
    <span className="tablero-rec-patron">
      <PulsoButton
        ref={boton}
        variant="ghost"
        size="sm"
        aria-expanded={abierto}
        aria-controls="tablero-rec-patron-panel"
        onClick={() => (abierto ? cerrar() : panel.abrir())}
      >
        <Settings2 size={15} aria-hidden="true" />
        Patrón
      </PulsoButton>
      {abierto ? (
        <div ref={caja} id="tablero-rec-patron-panel" className="tablero-rec-patron-panel" role="group" aria-labelledby="tablero-rec-patron-tit" data-qa-geometry-group="tablero/recorridos/patron" data-qa-geometry-contract="intrinsic">
          <CabeceraPanel
            como="header"
            nivel={3}
            titulo="Patrón de escena"
            tituloId="tablero-rec-patron-tit"
            etiquetaCerrar="Cerrar el patrón"
            onCerrar={() => { cerrar(); boton.current?.focus(); }}
          />
          <div className="tablero-rec-patron-cuerpo">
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
        </div>
      ) : null}
    </span>
  );
}

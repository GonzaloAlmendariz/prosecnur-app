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

import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { PANEL_PATRON_RECORRIDO } from "../../../../lib/navegacion/catalogos/dashboard";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { Settings2, X } from "../../../../vendor/lucide-react";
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
        <div ref={caja} id="tablero-rec-patron-panel" className="tablero-rec-patron-panel" role="group" aria-labelledby="tablero-rec-patron-tit">
          <header className="tablero-rec-patron-cab">
            <span>
              <strong id="tablero-rec-patron-tit">Patrón de lámina</strong>
              <small>Vale para todas las láminas del recorrido</small>
            </span>
            <PulsoButton variant="icon" size="sm" aria-label="Cerrar el patrón" onClick={() => { cerrar(); boton.current?.focus(); }}>
              <X size={15} aria-hidden="true" />
            </PulsoButton>
          </header>
          <PulsoField label="Logo" group>
            <GlidingRadioGroup
              value={pt.logo}
              options={LOGO}
              getOptionValue={(o) => o[0]}
              onValueChange={(logo) => cambiar({ logo })}
              className="tablero-insp-segmentado is-ancho"
              aria-label="Lugar del logo"
            >
              {(o) => <span>{o[1]}</span>}
            </GlidingRadioGroup>
          </PulsoField>
          <div className="tablero-rec-patron-switches">
            <PulsoSwitch label="Nombre del estudio en el pie" checked={pt.estudio} onCheckedChange={(estudio) => cambiar({ estudio })} />
            <PulsoSwitch label="Fecha en el pie" checked={pt.fecha} onCheckedChange={(fecha) => cambiar({ fecha })} />
            <PulsoSwitch label="Numeración" checked={pt.numero} onCheckedChange={(numero) => cambiar({ numero })} />
          </div>
          <PulsoField label="Márgenes" group>
            <GlidingRadioGroup
              value={pt.margen}
              options={MARGEN}
              getOptionValue={(o) => o[0]}
              onValueChange={(margen) => cambiar({ margen })}
              className="tablero-insp-segmentado is-ancho"
              aria-label="Márgenes de la lámina"
            >
              {(o) => <span>{o[1]}</span>}
            </GlidingRadioGroup>
          </PulsoField>
        </div>
      ) : null}
    </span>
  );
}

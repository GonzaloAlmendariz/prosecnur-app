/**
 * Portada de Recorridos (integración sin fusión, 2026-12-17; decisión de Gonzalo: "Sección propia dentro del
 * Dashboard"). Entrar a la sección abre esta lista de los recorridos del tablero en vez de dejar caer en el armado del
 * primero: cada tarjeta lleva su portada real, su duración, si se publica con el tablero y de qué páginas del tablero
 * toma sus bloques. La tarjeta entera abre el armado; "Presentar" abre la presentación desde la primera escena.
 *
 * La monta `SeccionRecorridos` dentro de su proveedor: las láminas se dibujan con las cifras del motor.
 */

import { useMemo } from "react";

import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { AccionPrincipal, TARJETA_SECUNDARIA, TarjetaAccionable } from "../../../../components/TarjetaAccionable";
import { ArrowRight, FilePlus2, LayoutTemplate, Lock, Package, Play, Plus, Presentation } from "../../../../vendor/lucide-react";
import { escenasDelRecorrido } from "../escenas/entradas";
import type { Recorrido, Tablero } from "../modelo/tipos";
import { LaminaConCifras } from "../recorridos/LaminaConCifras";
import { resumenDelRecorrido } from "../recorridos/resumenDelRecorrido";
import { paginasDelRecorrido } from "./paginasDelRecorrido";
import "./portada.css";

function TarjetaDeRecorrido({ tablero, recorrido, alArmar, alPresentar }: { tablero: Tablero; recorrido: Recorrido; alArmar: () => void; alPresentar: () => void }) {
  const resumen = useMemo(() => resumenDelRecorrido(escenasDelRecorrido(tablero, recorrido)), [tablero, recorrido]);
  const paginas = useMemo(() => paginasDelRecorrido(tablero, recorrido), [tablero, recorrido]);
  const nombre = recorrido.nombre.trim() || "Recorrido sin nombre";
  const primera = recorrido.pasos[0];
  return (
    <TarjetaAccionable as="li" className="tablero-portada-rec" data-qa-geometry-member>
      <span className="tablero-portada-rec-vista" aria-hidden="true">
        {primera ? (
          <LaminaConCifras recorrido={recorrido} paso={primera} indice={0} modo="mini" className="tablero-portada-rec-lamina" />
        ) : (
          <span className="tablero-portada-rec-vacia">Sin escenas</span>
        )}
      </span>
      <span className="tablero-portada-rec-pie">
        <span className="tablero-portada-rec-nombre">
          <Presentation size={16} aria-hidden="true" />
          <AccionPrincipal onClick={alArmar} aria-label={`Armar ${nombre}`}>{nombre}</AccionPrincipal>
          <ArrowRight className="tablero-portada-rec-flecha" size={16} aria-hidden="true" />
        </span>
        <span className="tablero-portada-rec-dato">{resumen}</span>
        <span className="tablero-portada-rec-dato tablero-portada-rec-paginas">
          <LayoutTemplate size={14} aria-hidden="true" />
          {paginas.length ? `Del tablero: ${paginas.join(", ")}` : "Todavía no muestra páginas del tablero"}
        </span>
        <span className="tablero-portada-rec-acciones">
          <span className="tablero-portada-rec-estado" data-publica={recorrido.publicar ? "si" : "no"}>
            {recorrido.publicar ? <Package size={14} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />}
            {recorrido.publicar ? "Se publica con el tablero" : "Solo para presentar"}
          </span>
          <PulsoButton variant="secondary" size="sm" className={TARJETA_SECUNDARIA} disabled={!primera} onClick={alPresentar} aria-label={`Presentar ${nombre}`}>
            <Play size={15} aria-hidden="true" />
            Presentar
          </PulsoButton>
        </span>
      </span>
    </TarjetaAccionable>
  );
}

export type PortadaDeRecorridosProps = {
  tablero: Tablero;
  alArmar: (recorrido: string) => void;
  alPresentar: (recorrido: string) => void;
  alNuevo: () => void;
};

export function PortadaDeRecorridos({ tablero, alArmar, alPresentar, alNuevo }: PortadaDeRecorridosProps) {
  const n = tablero.recorridos.length;
  return (
    <Panel className="tablero-portada-recs" title={`Recorridos del tablero (${n})`}>
      <ul className="tablero-portada-recs-lista" data-qa-geometry-group="tablero/recorridos-portada" data-qa-geometry-contract="equal" data-qa-geometry-capacity="owned">
        {tablero.recorridos.map((r) => (
          <TarjetaDeRecorrido key={r.id} tablero={tablero} recorrido={r} alArmar={() => alArmar(r.id)} alPresentar={() => alPresentar(r.id)} />
        ))}
        {/* Junto a los recorridos y del mismo tamaño, como en la galería de recorridos listos. */}
        <TarjetaAccionable as="li" className="tablero-portada-rec tablero-portada-rec--nuevo" data-qa-geometry-member>
          <span className="tablero-portada-rec-vista" aria-hidden="true">
            <span className="tablero-portada-rec-vacia">
              <Plus size={22} />
            </span>
          </span>
          <span className="tablero-portada-rec-pie">
            <span className="tablero-portada-rec-nombre">
              <FilePlus2 size={16} aria-hidden="true" />
              <AccionPrincipal onClick={alNuevo}>Recorrido nuevo</AccionPrincipal>
              <ArrowRight className="tablero-portada-rec-flecha" size={16} aria-hidden="true" />
            </span>
            <span className="tablero-portada-rec-dato">Desde un recorrido listo o en blanco</span>
          </span>
        </TarjetaAccionable>
      </ul>
    </Panel>
  );
}

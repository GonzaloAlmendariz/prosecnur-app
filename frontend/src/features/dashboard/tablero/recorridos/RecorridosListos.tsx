/**
 * Nuevo recorrido: la galería de los recorridos listos que el tablero permite armar y el recorrido en blanco. Cada
 * tarjeta lleva su portada en grande, el nombre, cuántas escenas tiene y cuánto dura en la reproducción automática, y
 * la tira de sus primeras láminas reales; cuando hay más de las que caben, la última casilla dice cuántas faltan.
 * La tarjeta entera es el botón, y la flecha junto al nombre lo dice al pasar el puntero. Sobre la galería, el estilo con
 * que nace el recorrido (`FormatoDePartida`): las tarjetas se dibujan en él.
 */

import { useState } from "react";

import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { AccionPrincipal, TarjetaAccionable } from "../../../../components/TarjetaAccionable";
import { ArrowRight, ChevronLeft, Layers, Lightbulb, ListChecks, MapPin, Plus, Presentation, FilePlus2, type LucideIcon } from "../../../../vendor/lucide-react";
import { PATRON_DE_PARTIDA } from "../modelo/operacionesDeRecorridos";
import { FORMA_DE_PARTIDA, type FormaRecorrido } from "../modelo/formasDeRecorrido";
import { PALETA_DE_PARTIDA, type EstiloRecorrido, type PaletaRecorrido, type Recorrido } from "../modelo/tipos";
import { FormatoDePartida } from "./FormatoDePartida";
import type { ClaveDeListo, RecorridoListo } from "./laminasDePartida";
import { LaminaConCifras } from "./LaminaConCifras";
import { conTextoDelPaso, resumenDelRecorrido } from "./resumenDelRecorrido";

const ICONOS: Record<ClaveDeListo, LucideIcon> = { resumen: Presentation, secciones: Layers, territorio: MapPin, hallazgos: Lightbulb, contexto: ListChecks };

/** Casillas de la tira: dos renglones de tres. */
const MINIS = 6;

/** Lo que el recorrido nuevo toma de la galería además de sus escenas. */
export type FormatoNuevo = { forma: FormaRecorrido; estilo: EstiloRecorrido; paleta: PaletaRecorrido };

function comoRecorrido(listo: RecorridoListo, formato: FormatoNuevo): Recorrido {
  return { id: `listo-${listo.clave}`, nombre: listo.nombre, forma: formato.forma, estilo: formato.estilo, paleta: formato.paleta, patron: PATRON_DE_PARTIDA, publicar: true, graficos: [], pasos: listo.pasos };
}

function TarjetaDeListo({ listo, formato, alElegir }: { listo: RecorridoListo; formato: FormatoNuevo; alElegir: () => void }) {
  const r = comoRecorrido(listo, formato);
  const Icono = ICONOS[listo.clave];
  // Con más escenas que casillas, la última casilla es la cuenta de las que no se ven.
  const sobran = listo.pasos.length > MINIS;
  const visibles = listo.pasos.slice(0, sobran ? MINIS - 1 : MINIS);
  const resto = listo.pasos.length - visibles.length;
  return (
    <TarjetaAccionable as="li" className="tablero-rec-listo" data-qa-geometry-member>
      <span className="tablero-rec-listo-vista" aria-hidden="true">
        <LaminaConCifras recorrido={r} paso={listo.pasos[0]} indice={0} modo="mini" className="tablero-rec-listo-portada" />
      </span>
      <span className="tablero-rec-listo-pie">
        <span className="tablero-rec-listo-nombre">
          <Icono size={16} aria-hidden="true" />
          <AccionPrincipal onClick={alElegir}>{listo.nombre}</AccionPrincipal>
          <ArrowRight className="tablero-rec-listo-flecha" size={16} aria-hidden="true" />
        </span>
        <span className="tablero-rec-listo-cuenta">{resumenDelRecorrido(listo.pasos.map(conTextoDelPaso))}</span>
        <span className="tablero-rec-listo-tira" aria-hidden="true" data-qa-geometry-group={`tablero/recorridos/listo/${listo.clave}`} data-qa-geometry-contract="equal">
          {visibles.map((p, i) => (
            <LaminaConCifras key={p.id} recorrido={r} paso={p} indice={i} modo="mini" className="tablero-rec-listo-mini" />
          ))}
          {sobran ? <span className="tablero-rec-listo-mas">{`+${resto}`}</span> : null}
        </span>
        {sobran ? <span className="tablero-rec-oculto">{`${resto} ${resto === 1 ? "escena más" : "escenas más"}`}</span> : null}
      </span>
    </TarjetaAccionable>
  );
}

export type RecorridosListosProps = {
  listos: readonly RecorridoListo[];
  alElegir: (listo: RecorridoListo, formato: FormatoNuevo) => void;
  alBlanco: (formato: FormatoNuevo) => void;
  /** Con recorridos ya creados: vuelve al último abierto. */
  alVolver?: () => void;
};

export function RecorridosListos({ listos, alElegir, alBlanco, alVolver }: RecorridosListosProps) {
  const [formato, setFormato] = useState<FormatoNuevo>({ forma: FORMA_DE_PARTIDA, estilo: "editorial", paleta: PALETA_DE_PARTIDA });
  const muestra = listos[0] ? comoRecorrido(listos[0], formato) : null;
  return (
    <Panel
      className="tablero-rec-listos"
      title="Nuevo recorrido"
      titleLevel={2}
      actions={alVolver ? (
        <PulsoButton variant="ghost" size="sm" onClick={alVolver}>
          <ChevronLeft size={15} aria-hidden="true" />
          Volver al recorrido
        </PulsoButton>
      ) : undefined}
    >
      {muestra ? <FormatoDePartida muestra={muestra} formato={formato} alCambiar={setFormato} /> : null}
      <ul
        className="tablero-rec-listos-lista"
        data-qa-geometry-group="tablero/recorridos-listos"
        data-qa-geometry-contract="equal"
        data-qa-geometry-capacity="owned"
      >
        {listos.map((l) => (
          <TarjetaDeListo key={l.clave} listo={l} formato={formato} alElegir={() => alElegir(l, formato)} />
        ))}
        {/* Junto a los listos y del mismo tamaño (auditoría estética D11): una opción más, no una fila aparte. */}
        <TarjetaAccionable as="li" className="tablero-rec-listo tablero-rec-blanco" data-qa-geometry-member>
          <span className="tablero-rec-listo-vista tablero-rec-blanco-vista" aria-hidden="true">
            <span className="tablero-rec-blanco-lamina">
              <span className="tablero-rec-blanco-icono">
                <Plus size={22} />
              </span>
            </span>
          </span>
          <span className="tablero-rec-listo-pie">
            <span className="tablero-rec-listo-nombre">
              <FilePlus2 size={16} aria-hidden="true" />
              <AccionPrincipal onClick={() => alBlanco(formato)}>Recorrido en blanco</AccionPrincipal>
              <ArrowRight className="tablero-rec-listo-flecha" size={16} aria-hidden="true" />
            </span>
            <span className="tablero-rec-listo-cuenta">Empieza con una portada</span>
          </span>
        </TarjetaAccionable>
      </ul>
    </Panel>
  );
}

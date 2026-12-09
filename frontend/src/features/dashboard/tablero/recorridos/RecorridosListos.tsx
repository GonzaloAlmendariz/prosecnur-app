/**
 * Nuevo recorrido: los recorridos listos que el tablero permite armar, cada uno con su
 * portada en grande y la tira de sus láminas reales, y el recorrido en blanco (prototipo
 * aprobado, `recorridos.js`, `galeriaListos`; capturas `22-v14-rec-listos`,
 * `22-v16-rec-listos`). La tarjeta entera es el botón.
 */

import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { AccionPrincipal, TarjetaAccionable } from "../../../../components/TarjetaAccionable";
import { ChevronLeft, Layers, MapPin, Plus, Presentation, FilePlus2, type LucideIcon } from "../../../../vendor/lucide-react";
import { formatoEntero } from "../modelo/formato";
import { PATRON_DE_PARTIDA } from "../modelo/operacionesDeRecorridos";
import type { Recorrido } from "../modelo/tipos";
import type { ClaveDeListo, RecorridoListo } from "./laminasDePartida";
import { LaminaConCifras } from "./LaminaConCifras";

const ICONOS: Record<ClaveDeListo, LucideIcon> = { resumen: Presentation, secciones: Layers, territorio: MapPin };

const MINIS = 6;

const laminas = (n: number) => `${formatoEntero(n)} ${n === 1 ? "escena" : "escenas"}`;

function comoRecorrido(listo: RecorridoListo): Recorrido {
  return { id: `listo-${listo.clave}`, nombre: listo.nombre, estilo: "editorial", patron: PATRON_DE_PARTIDA, publicar: true, graficos: [], pasos: listo.pasos };
}

function TarjetaDeListo({ listo, alElegir }: { listo: RecorridoListo; alElegir: () => void }) {
  const r = comoRecorrido(listo);
  const Icono = ICONOS[listo.clave];
  const resto = listo.pasos.length - MINIS;
  return (
    <TarjetaAccionable as="li" className="tablero-rec-listo" data-qa-geometry-member>
      <span className="tablero-rec-listo-vista" aria-hidden="true">
        <LaminaConCifras recorrido={r} paso={listo.pasos[0]} indice={0} modo="mini" className="tablero-rec-listo-portada" />
      </span>
      <span className="tablero-rec-listo-pie">
        <span className="tablero-rec-listo-nombre">
          <Icono size={16} aria-hidden="true" />
          <AccionPrincipal onClick={alElegir}>{listo.nombre}</AccionPrincipal>
        </span>
        <span className="tablero-rec-listo-cuenta">{laminas(listo.pasos.length)}</span>
        <span className="tablero-rec-listo-tira" aria-hidden="true" data-qa-geometry-group={`tablero/recorridos/listo/${listo.clave}`} data-qa-geometry-contract="equal">
          {listo.pasos.slice(0, MINIS).map((p, i) => (
            <LaminaConCifras key={p.id} recorrido={r} paso={p} indice={i} modo="mini" className="tablero-rec-listo-mini" />
          ))}
        </span>
        {resto > 0 ? <span className="tablero-rec-listo-mas">{`${resto} ${resto === 1 ? "escena más" : "escenas más"}`}</span> : null}
      </span>
    </TarjetaAccionable>
  );
}

export type RecorridosListosProps = {
  listos: readonly RecorridoListo[];
  alElegir: (listo: RecorridoListo) => void;
  alBlanco: () => void;
  /** Con recorridos ya creados: vuelve al último abierto. */
  alVolver?: () => void;
};

export function RecorridosListos({ listos, alElegir, alBlanco, alVolver }: RecorridosListosProps) {
  return (
    <Panel
      className="tablero-rec-listos"
      title="Nuevo recorrido"
      actions={alVolver ? (
        <PulsoButton variant="ghost" size="sm" onClick={alVolver}>
          <ChevronLeft size={15} aria-hidden="true" />
          Volver al recorrido
        </PulsoButton>
      ) : undefined}
    >
      <ul
        className="tablero-rec-listos-lista"
        data-qa-geometry-group="tablero/recorridos-listos"
        data-qa-geometry-contract="equal"
        data-qa-geometry-capacity="owned"
      >
        {listos.map((l) => (
          <TarjetaDeListo key={l.clave} listo={l} alElegir={() => alElegir(l)} />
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
              <AccionPrincipal onClick={alBlanco}>Recorrido en blanco</AccionPrincipal>
            </span>
            <span className="tablero-rec-listo-cuenta">Empieza con una portada</span>
          </span>
        </TarjetaAccionable>
      </ul>
    </Panel>
  );
}

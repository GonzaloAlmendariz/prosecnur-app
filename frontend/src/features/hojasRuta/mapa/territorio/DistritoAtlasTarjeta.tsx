import type { ReactNode } from "react";
import { ChevronLeft, MapPinned } from "../../../../vendor/lucide-react";
import type { HojasRutaTerritory } from "../../../../api/hojasRuta";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { InspectorCabecera } from "../InspectorCabecera";
import { nombreDistrito } from "../nombres";
import "./atlas.css";

export type DistritoAtlas = { territorio: HojasRutaTerritory; areaKm2: number | null; enEstudio: boolean };

/** Proporción de hogares de un distrito en cada nivel NSE (1 = Alto … 5 = Bajo); null sin NSE. */
export function repartoNse(t: HojasRutaTerritory): number[] | null {
  const r = [t.nse_pct_1, t.nse_pct_2, t.nse_pct_3, t.nse_pct_4, t.nse_pct_5].map((v) => (typeof v === "number" && Number.isFinite(v) ? v : null));
  return r.every((v) => v !== null) && (r as number[]).reduce((a, v) => a + v, 0) > 0 ? (r as number[]) : null;
}

// Un nivel con hogares pero bajo el medio punto se rotula "menos de 1 %": "0 %" contradecía la astilla de la barra.
export const pct = (v: number) => (v > 0 && v < 0.005 ? "menos de 1 %" : `${Math.round(v * 100)} %`);

/**
 * Tarjeta del distrito abierto en Territorio, en el panel lateral (revisión del 7 nov 2026, H21: la ficha flotaba
 * sobre el mapa y lo tapaba). La cabecera dice sus cifras del registro y su densidad; debajo, el cuerpo cambia con la
 * capa del mapa (checklist-panel-distrito-por-capa-2026-11-15): calles, manzanas, viviendas o NSE, a todo el alto.
 */
export function DistritoAtlasTarjeta({ ciudad, distrito, vias = null, onVolver }: {
  ciudad: string;
  distrito: DistritoAtlas;
  /** El cuerpo de la capa vigente (su carga y su error los dice el propio panel). */
  vias?: ReactNode;
  onVolver: () => void;
}) {
  const t = distrito.territorio;
  const densidad = distrito.areaKm2 && distrito.areaKm2 > 0 ? Math.round(t.poblacion / distrito.areaKm2) : null;
  return (
    <>
      <InspectorCabecera
        icono={MapPinned}
        sobre={ciudad}
        titulo={nombreDistrito(t.distrito)}
        derecha={(
          <button type="button" className="hr-atlas-volver" title={`Volver a ${ciudad} (Esc)`} onClick={onVolver}>
            <ChevronLeft size={14} aria-hidden="true" /> {ciudad}
          </button>
        )}
      />
      <div className="hr-mapa-ins-cuerpo">
        <div className="hr-atlas-tarjeta">
          <dl className="hr-atlas-cifras" data-qa-geometry-group="hojas-ruta/cifras-atlas" data-qa-geometry-contract="equal">
            <div><dt>Habitantes</dt><dd>{formatoConteo(t.poblacion)}</dd></div>
            <div><dt>Viviendas</dt><dd>{formatoConteo(t.viviendas)}</dd></div>
            <div><dt>Manzanas</dt><dd>{formatoConteo(t.manzanas)}</dd></div>
          </dl>
          <p className="hr-atlas-nota">
            {densidad !== null ? `${formatoConteo(densidad)} habitantes por km²` : null}
            {distrito.enEstudio ? `${densidad !== null ? ", " : ""}en el estudio` : null}
          </p>
        </div>
        {vias}
      </div>
    </>
  );
}

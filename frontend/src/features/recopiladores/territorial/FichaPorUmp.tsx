// Territorial › Catálogo › Fichas (revamp v5): el escenario muestra la ficha a tamaño
// legible y el panel lateral las acciones. El escenario es la vista impresa (09-12): las dos
// caras del PDF real de la UMP elegida, la 2 con el mapa de la zona. El PDF de prueba de una
// manzana al azar es un bloque secundario al pie del panel. Los dos PDF se entregan por el kit de entregables
// (ADR 0133): el botón sólo se deshabilita y el contenedor queda bajo él.
//
// Contrato de Superficie: C1 `material-campo/territorial/ficha` (intrinsic); el escenario
// es dueño de su alto y de su scroll (C3/C4).

import { useState } from "react";

import { apiHojasRutaFichaUmp, apiHojasRutaRandomPdf, type HojasRutaRandomPreference, type HojasRutaState } from "../../../api/hojasRuta";
import type { AsignacionTerritorial, UnidadesTerritoriales } from "../../../api/materialTerritorial";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { Printer } from "../../../vendor/lucide-react";
import { PastillaDePaso } from "./PastillaDePaso";
import { nombreDistrito } from "../../hojasRuta/mapa/nombres";
import { CifrasDeAlcance } from "./InspectorUmp";
import { alcanceDeUmp } from "./modeloAlcanceUmp";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { VistaImpresa } from "./VistaImpresa";
import { rotuloZona } from "../../hojasRuta/mapa/territorio/resumenDistrito";
import "./ficha.css";

// Rótulo corto para que el segmentado quepa en el panel; el nombre completo va en el `title`.
const PREFERENCIAS = [["balanced", "Balanceada", "Manzana balanceada"], ["population", "Poblada", "Manzana de alta población"], ["urban", "Compacta", "Manzana urbana compacta"]] as const;

/** Huella de la asignación leída: encuestador y supervisores salen impresos en la sección A de la ficha. */
export function versionDeAsignacion(asignacion: AsignacionTerritorial | null): string {
  return asignacion ? `asignacion-${asignacion.revision}` : "sin-asignacion";
}

export function FichaPorUmp({ campaignId, unidades, hojas, asignacion = null }: { campaignId: string; unidades: UnidadesTerritoriales; hojas: HojasRutaState | null; asignacion?: AsignacionTerritorial | null }) {
  const [elegida, setElegida] = useState(unidades.units[0]?.unit_id ?? "");
  const [preferencia, setPreferencia] = useState<HojasRutaRandomPreference>("balanced");
  const [azar, setAzar] = useState<string | null>(null);
  const unidad = unidades.units.find((u) => u.unit_id === elegida) ?? unidades.units[0] ?? null;
  const indice = unidad ? unidades.units.indexOf(unidad) : -1;
  const totalUmp = unidades.units.length;
  const ss = hojas?.integrated_config.sample_size;
  const alcance = unidad ? alcanceDeUmp(unidad, ss ? { respuesta: ss.response_rate, ocupacion: ss.ocupacion ?? 1 } : undefined) : null;
  const ir = (paso: number) => {
    const destino = unidades.units[indice + paso];
    if (destino) setElegida(destino.unit_id);
  };
  const pdf = useGeneracion({ titulo: "Ficha de la UMP", modulo: MODULO_MATERIAL, formato: "pdf", articulo: "la" });
  const prueba = useGeneracion({ titulo: "PDF de prueba", modulo: MODULO_MATERIAL, formato: "pdf", articulo: "el" });
  const generandoPdf = pdf.estado.fase === "en_curso";
  const generandoPrueba = prueba.estado.fase === "en_curso";
  const tituloFicha = `Ficha de ${unidad?.label ?? "la UMP"}`;

  const generarPdf = () => { void pdf.ejecutar(() => apiHojasRutaFichaUmp(elegida, "pdf"), { titulo: tituloFicha }); };
  const generarPrueba = () => {
    if (!hojas) return;
    void prueba.ejecutar(async () => {
      const r = await apiHojasRutaRandomPdf(hojas.integrated_config, preferencia);
      setAzar(`${r.distrito}, zona ${rotuloZona(r.zona)}, manzana ${r.manzana}`);
      return r;
    });
  };

  return (
    <div className="rec-terr-ficha" data-qa-geometry-member data-qa-geometry-group="material-campo/territorial/ficha" data-qa-geometry-contract="intrinsic">
      {unidad ? (
        <VistaImpresa
          campaignId={campaignId}
          pieza="ficha"
          unidad={unidad.unit_id}
          rotulo={unidad.label}
          version={versionDeAsignacion(asignacion)}
        />
      ) : null}

      <aside className="rec-terr-ficha-panel" aria-labelledby="rec-terr-ficha-titulo">
        <div>
          <h2 id="rec-terr-ficha-titulo">Impresión de la ficha</h2>
          <p className="rec-terr-nota">A4 en blanco y negro, dos caras, una por titular y por reemplazo</p>
        </div>
        <div className="rec-terr-campo">
          <span aria-hidden>UMP</span>
          <PulsoSelect
            size="sm"
            ariaLabel="UMP de la ficha"
            value={elegida || undefined}
            onValueChange={setElegida}
            options={unidades.units.map((u) => ({
              value: u.unit_id,
              label: `${u.label}, ${nombreDistrito(u.distrito)}${u.zona ? `, zona ${rotuloZona(u.zona)}` : ""}`,
            }))}
          />
          <PastillaDePaso indice={indice} total={totalUmp} onIr={ir} cosa="UMP" />
        </div>
        {alcance ? (
          <div className="rec-terr-ficha-alcance">
            <CifrasDeAlcance alcance={alcance} />
            {alcance.causa ? <p className="rec-terr-inspector-causa">{alcance.causa}</p> : null}
          </div>
        ) : null}
        <div className="rec-terr-ficha-acciones">
          <PulsoButton variant="primary" disabled={!elegida || generandoPdf || unidades.stale} onClick={generarPdf}>
            <Printer size={14} aria-hidden /> Generar el PDF
          </PulsoButton>
        </div>
        <ContenedorEntregable estado={pdf.estado} forma="bloque" onCerrar={pdf.cerrar} />

        <section className="rec-terr-ficha-prueba" aria-labelledby="rec-terr-prueba-titulo">
          <h3 id="rec-terr-prueba-titulo">PDF de prueba</h3>
          <p className="rec-terr-nota">Una manzana del marco por selección aleatoria, para revisar el formato antes de imprimir</p>
          <GlidingRadioGroup
            value={preferencia}
            options={PREFERENCIAS}
            getOptionValue={(o) => o[0]}
            onValueChange={setPreferencia}
            className="rec-terr-opciones"
            aria-label="Manzana de la prueba"
            getOptionProps={(o) => ({ disabled: generandoPrueba, title: o[2] })}
          >
            {(o) => <span>{o[1]}</span>}
          </GlidingRadioGroup>
          <PulsoButton variant="secondary" size="sm" disabled={!hojas || generandoPrueba || unidades.stale} onClick={generarPrueba}>
            Generar un PDF de prueba
          </PulsoButton>
          <ContenedorEntregable estado={prueba.estado} forma="bloque" onCerrar={prueba.cerrar} />
          {azar ? <span className="rec-terr-nota">Última: {azar}</span> : null}
        </section>
      </aside>
    </div>
  );
}

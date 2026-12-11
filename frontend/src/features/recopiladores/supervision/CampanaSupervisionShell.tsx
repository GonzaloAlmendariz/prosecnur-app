// La campaña de supervisión abierta (ADR 0125 A3): Columnas y Entrega sobre el lote que armó Monitoreo.
// Mismo cromo que la telefónica: secciones en la SectionPillbar y una pestaña por sección, sin rail.
//
// Contrato de Superficie: el panel activo es `material-campo/supervision/<sección>` (intrinsic) y es el
// único dueño del scroll (`.rec-tab-panel`, No Scroll Jail).

import type { ChipDeEntradaProps } from "../campanas/ChipDeEntrada";
import type { ChromeStatusChip } from "../../../components/ModuleCommandBar";
import { useCallback, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

import type { CampanaMaterial } from "../../../api/materialCampanas";
import { BarraDeCampana } from "../campanas/BarraDeCampana";
import { CabeceraDeMaterial } from "../CabeceraDeMaterial";
import { AdaptiveSplitView } from "../../../components/AdaptiveSplitView";
import { ContextTabRail, type ContextTabRailItem } from "../../../components/ContextTabRail";
import { PageFrame } from "../../../components/PageFrame";
import { SectionPillbar } from "../../../components/SectionPillbar";
import { useDireccion } from "../../../lib/navegacion/useDireccion";
import { searchDeCampanas } from "../campanas/direccionDeCampanas";
import { PESTANAS_SUPERVISION, SECCIONES_SUPERVISION, resolverSeccionSupervision, type SeccionSupervision } from "./navegacionSupervision";
import { ColumnasSupervision, EntregaSupervision } from "./SeccionesSupervision";
import { useColumnasSupervision } from "./useColumnasSupervision";
import "../styles/recopiladores-shell.css";
import "../territorial/territorial.css";
import "../telefonica/telefonica.css";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import "../styles/botonesPlanos.css";

const COPIA: Record<SeccionSupervision, { title: string; lead: string }> = {
  columnas: { title: "Columnas", lead: "Qué lleva la base: del barrido, de los resultados y las tres de la supervisión." },
  entrega: { title: "Entrega", lead: "La base del lote, una fila por caso, y lo que lee Monitoreo." },
};

type Props = { campana: CampanaMaterial; cabecera?: ReactNode };

export function CampanaSupervisionShell({ campana, cabecera = null }: Props) {
  const location = useLocation();
  const direccion = useDireccion();
  const { seccion, pestana } = resolverSeccionSupervision(direccion?.seccion);
  const datos = useColumnasSupervision(campana.id);
  const { columnas, cargando, guardando, error, recargar, guardar } = datos;
  const estado = campana.estado?.tipo === "supervision" ? campana.estado : null;
  const casos = estado?.casos ?? 0;

  const hrefDe = useCallback((s: SeccionSupervision) => (
    `${location.pathname}${searchDeCampanas(location.search, { modo: "supervision", campana: campana.id, seccion: s, pestana: PESTANAS_SUPERVISION[s][0] })}`
  ), [campana.id, location.pathname, location.search]);
  const copia = COPIA[seccion];
  const rail: readonly ContextTabRailItem<string>[] = (SECCIONES_SUPERVISION.find((s) => s.id === seccion)?.tabs ?? [])
    .map((t) => ({ key: t.id, label: t.label, icon: t.icon }));
  const listo = Boolean(columnas) || Boolean(error);

  // Origen y entrega de la campaña: van en la cabecera de la primera pestaña de cada sección (09-12).
  const origenDeCampana: ChipDeEntradaProps | null = estado ? {
            origen: "monitoreo",
            rotulo: estado.lote_id.replace(/^ronda-/, "Lote "),
            dato: `${casos.toLocaleString("es-PE")} ${casos === 1 ? "caso" : "casos"}`,
            aviso: Boolean(estado.sin_lote),
            detalle: estado.sin_lote ? "Monitoreo ya no tiene este lote" : "Lote que calculó Monitoreo con el avance de la campaña telefónica",
          } : null;
  const entregaDeCampana: ChromeStatusChip[] = estado?.sin_lote ? [{ id: "supervision-lote", label: "Sin lote", tone: "warn" }] : [];

  return (
    <PageFrame
      title={copia.title}
      lead={copia.lead}
      layout="workbench"
      scrollOwner="panels"
      bodyMode="fill"
      headerMode="sr-only"
      resetScrollKey={`supervision/${seccion}/${pestana}`}
      auditReady={listo ? `material-campo/supervision/${seccion}/${pestana}` : false}
      className="rec-page"
      chrome={(
        <BarraDeCampana
          cabecera={cabecera}
          secciones={(
            <SectionPillbar
              modulo="material-campo"
              ariaLabel="Secciones de la supervisión"
              seccionActiva={seccion}
              className="rec-section-selector"
              items={SECCIONES_SUPERVISION.map((s) => ({ id: s.id, label: s.label, href: hrefDe(s.id as SeccionSupervision) }))}
            />
          )}
          onActualizar={() => { void recargar(); }}
          actualizando={cargando}
          ariaLabel="Controles de la supervisión"
        />
      )}
    >
      {/* Como las demás campañas, la sección lleva su rail aunque tenga una sola pestaña (tanda 1): el panel queda
          enmarcado igual que en telefónica y territorial. */}
      <div className="rec-workbench rec-workbench--rail">
        <AdaptiveSplitView
          ariaLabel={`Mesa de ${copia.title}`}
          railLabel={`Pestañas de ${copia.title}`}
          className="rec-workbench-split pulso-context-tab-layout"
          rail={(
            <ContextTabRail
              ariaLabel={`Pestañas de ${copia.title}`}
              activeKey={pestana}
              items={rail}
              panelId={(key) => `rec-sup-panel-${key}`}
              tabId={(key) => `rec-sup-tab-${key}`}
              onChange={() => undefined}
            />
          )}
        >
          <section
            key={seccion}
            id={`rec-sup-panel-${pestana}`}
            className="rec-tab-panel rec-terr"
            role="tabpanel"
            aria-labelledby={`rec-sup-tab-${pestana}`}
            aria-busy={cargando}
          >
            <div className="rec-terr-seccion">
              <CabeceraDeMaterial modo="supervision" seccion={seccion} pestana={pestana} origen={origenDeCampana} entrega={entregaDeCampana} />
              {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
              <div className="rec-terr-tarjetas" data-qa-geometry-group={`material-campo/supervision/${seccion}`} data-qa-geometry-contract="intrinsic">
                {!columnas ? (cargando ? <CargaDeBloque label="Leyendo las columnas" /> : null) : seccion === "columnas" ? (
                  <ColumnasSupervision columnas={columnas} guardando={guardando} onGuardar={(e) => void guardar(e)} />
                ) : (
                  <EntregaSupervision campaignId={campana.id} columnas={columnas} casos={casos} sinLote={Boolean(estado?.sin_lote)} loteId={estado?.lote_id ?? ""} />
                )}
              </div>
            </div>
          </section>
        </AdaptiveSplitView>
      </div>
    </PageFrame>
  );
}

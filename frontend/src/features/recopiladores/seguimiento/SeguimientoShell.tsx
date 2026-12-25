// Material de campo > Seguimiento de correos: operaciones del estudio entero sobre todas sus campañas de
// Mailchimp (una por público), abiertas desde la lista de campañas, sin una campaña elegida. Dentro de una
// campaña de correo las mismas pestañas son su etapa Seguimiento (ADR 0161) y conservan la barra de la campaña.
//
// Contrato de Superficie: el panel activo es `material-campo/correo/seguimiento/<pestaña>`
// (intrinsic) y es el único dueño del scroll (`.rec-tab-panel`, No Scroll Jail).

import { useCallback } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { AdaptiveSplitView } from "../../../components/AdaptiveSplitView";
import { ContextTabRail } from "../../../components/ContextTabRail";
import { ModuleCommandBar } from "../../../components/ModuleCommandBar";
import { PageFrame } from "../../../components/PageFrame";
import { ArrowLeft, RefreshCw } from "../../../vendor/lucide-react";
import { searchDeCampanas } from "../campanas/direccionDeCampanas";
import { useDensidadDelChrome } from "../useDensidadDelChrome";
import { SECCION_SEGUIMIENTO, type PestanaDeSeguimiento } from "./navegacionSeguimiento";
import { CargaDeSeguimiento, COPIA_DE_SEGUIMIENTO, PanelDeSeguimiento, RAIL_DE_SEGUIMIENTO, recargarSeguimiento, useSeguimientoListo } from "./PanelDeSeguimiento";
import { useSeguimientoStore } from "./store";
import "../styles/recopiladores-shell.css";
import "../styles/botonesPlanos.css";

export function SeguimientoShell({ pestana }: { pestana: PestanaDeSeguimiento }) {
  const densidadChrome = useDensidadDelChrome();
  const location = useLocation();
  const navigate = useNavigate();
  const carga = useSeguimientoStore((s) => s.carga);
  const error = useSeguimientoStore((s) => s.error);
  const listo = useSeguimientoListo(pestana);

  const hrefDe = useCallback((p: PestanaDeSeguimiento) => (
    `${location.pathname}${searchDeCampanas(location.search, { modo: "correo", seccion: SECCION_SEGUIMIENTO, pestana: p })}`
  ), [location.pathname, location.search]);

  const copia = COPIA_DE_SEGUIMIENTO[pestana];

  return (
    <PageFrame
      title={copia.title}
      lead={copia.lead}
      layout="workbench"
      scrollOwner="panels"
      bodyMode="fill"
      headerMode="sr-only"
      resetScrollKey={`seguimiento/${pestana}`}
      auditReady={listo ? `material-campo/correo/seguimiento/${pestana}` : false}
      className="rec-page"
      chrome={(
        <ModuleCommandBar
          densidad={densidadChrome}
          modulo="material-campo"
          contexto={(
            <nav className="rec-campana-cabecera" aria-label="Seguimiento de correos">
              <Link className="rec-campana-volver" to="/material-campo">
                <ArrowLeft size={14} aria-hidden /> <span className="rec-campana-volver-rotulo">Campañas</span>
              </Link>
              <span className="rec-campana-cabecera-sep" aria-hidden>/</span>
              <span className="rec-campana-cabecera-nombre">Seguimiento de correos</span>
            </nav>
          )}
          acciones={[{
            id: "refresh",
            label: "Actualizar",
            icon: RefreshCw,
            onSelect: recargarSeguimiento,
            kind: "ghost",
            rank: 2,
            busy: carga === "cargando",
          }]}
          ariaLabel="Controles del seguimiento de correos"
        />
      )}
      notices={error ? <div className="rec-notice is-error" role="alert">{error}</div> : null}
    >
      <CargaDeSeguimiento />
      <div className="rec-workbench rec-workbench--rail">
        <AdaptiveSplitView
          ariaLabel="Seguimiento de correos"
          railLabel="Pestañas del seguimiento"
          className="rec-workbench-split pulso-context-tab-layout"
          rail={(
            <ContextTabRail
              showLabels
              ariaLabel="Pestañas del seguimiento"
              activeKey={pestana}
              items={RAIL_DE_SEGUIMIENTO}
              panelId={(key) => `rec-seg-panel-${key}`}
              tabId={(key) => `rec-seg-tab-${key}`}
              onChange={(key) => navigate(hrefDe(key))}
            />
          )}
        >
          <section
            key={pestana}
            id={`rec-seg-panel-${pestana}`}
            className="rec-tab-panel rec-seg"
            role="tabpanel"
            aria-labelledby={`rec-seg-tab-${pestana}`}
            aria-busy={carga === "cargando"}
            data-qa-geometry-group={`material-campo/correo/seguimiento/${pestana}`}
            data-qa-geometry-contract="intrinsic"
          >
            <PanelDeSeguimiento pestana={pestana} />
          </section>
        </AdaptiveSplitView>
      </div>
    </PageFrame>
  );
}

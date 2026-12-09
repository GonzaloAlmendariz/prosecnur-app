// La campaña telefónica abierta (P10, ADR 0155 §1 y §2): Origen, Material, Entrega y Supervisión sobre la
// configuración del barrido. Mismo cromo que la territorial: secciones en la SectionPillbar y, si una
// sección, el rail de la casa aunque tenga una sola pestaña (así el marco y los márgenes no cambian de una
// sección a otra, como en el correo).
//
// Contrato de Superficie: el panel activo es `material-campo/telefonica/<sección>/<pestaña>`
// (equal en Origen › Casos, intrinsic en las demás; también en Supervisión) y es el único dueño del scroll (`.rec-tab-panel`, No Scroll Jail).

import { useCallback, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import type { CampanaMaterial } from "../../../api/materialCampanas";
import { AdaptiveSplitView } from "../../../components/AdaptiveSplitView";
import { CifrasEnTarjeta } from "../../../components/CifrasEnTarjeta";
import { formatoConteo } from "../../../lib/formatoNumero";
import { ContextTabRail, type ContextTabRailItem } from "../../../components/ContextTabRail";
import { PageFrame } from "../../../components/PageFrame";
import { SectionPillbar } from "../../../components/SectionPillbar";
import { useDireccion } from "../../../lib/navegacion/useDireccion";
import { BarraDeCampana } from "../campanas/BarraDeCampana";
import { CabeceraDeMaterial } from "../CabeceraDeMaterial";
import { searchDeCampanas } from "../campanas/direccionDeCampanas";
import { PESTANAS_TELEFONICAS, SECCIONES_TELEFONICAS, resolverSeccionTelefonica, type SeccionTelefonica } from "./navegacionTelefonica";
import { AsignacionDeLaCampana, CasosTelefonicos, EntregaTelefonica, LibroTelefonico, OperadoresDeLaCampana, StatusTelefonico } from "./SeccionesTelefonicas";
import { SupervisionTelefonica } from "./SupervisionTelefonica";
import { useConfigTelefonica } from "./useConfigTelefonica";
import "../styles/recopiladores-shell.css";
import "../territorial/territorial.css";
import "./telefonica.css";

const COPIA: Record<SeccionTelefonica, { title: string; lead: string }> = {
  origen: { title: "Origen", lead: "Casos del cliente, catálogo de Status y operadores." },
  material: { title: "Material", lead: "Libro de barrido de los operadores." },
  entrega: { title: "Entrega", lead: "Asignación de casos a operadores y traspaso a Monitoreo." },
  supervision: { title: "Supervisión", lead: "Cortes de supervisión y base del supervisor." },
};

type Props = {
  campana: CampanaMaterial;
  /** Volver a la lista, nombre y menú de la campaña (migas de BarraDeCampana). */
  cabecera?: ReactNode;
};

export function CampanaTelefonicaShell({ campana, cabecera = null }: Props) {
  const location = useLocation();
  const navigate = useNavigate();
  const direccion = useDireccion();
  const { seccion, pestana } = resolverSeccionTelefonica(direccion?.seccion, direccion?.pestana);
  const datos = useConfigTelefonica(campana.id);
  const { config, cargando, recargar } = datos;

  const hrefDe = useCallback((s: SeccionTelefonica, p: string) => (
    `${location.pathname}${searchDeCampanas(location.search, { modo: "telefonica", campana: campana.id, seccion: s, pestana: p })}`
  ), [campana.id, location.pathname, location.search]);
  const irAPestana = useCallback((p: string) => navigate(hrefDe(seccion, p)), [hrefDe, navigate, seccion]);

  const pestanas = SECCIONES_TELEFONICAS.find((s) => s.id === seccion)?.tabs ?? [];
  const conRail = pestanas.length > 0;
  const rail: readonly ContextTabRailItem<string>[] = pestanas.map((t) => ({ key: t.id, label: t.label, icon: t.icon }));
  const copia = COPIA[seccion];
  const esCasos = seccion === "origen" && pestana === "casos";
  // Supervisión lee lo suyo (cortes y columnas) y avisa cuando llegó.
  const [supervisionLista, setSupervisionLista] = useState(false);
  const esSupervision = seccion === "supervision";
  const listo = (Boolean(config) || Boolean(datos.error)) && (!esSupervision || supervisionLista);

  const panel = (
    <section
      key={seccion}
      id={conRail ? `rec-tel-panel-${pestana}` : undefined}
      className="rec-tab-panel rec-terr"
      role={conRail ? "tabpanel" : undefined}
      aria-labelledby={conRail ? `rec-tel-tab-${pestana}` : undefined}
      aria-busy={cargando}
    >
      <div className="rec-terr-seccion">
        <CabeceraDeMaterial modo="telefonica" seccion={seccion} pestana={pestana} />
        {/* Pasada de diseño (2 nov 2026): las cifras del barrido arriba. Revamp 2026-12-08: solo en Origen y
            Material, que es donde se arma el barrido; en Entrega y Supervisión repetían cifras ajenas a la pestaña. */}
        {config && (seccion === "origen" || seccion === "material") ? (
          <CifrasEnTarjeta
            grupo="material-campo/telefonica/cifras"
            cifras={[
              { id: "muestra", rotulo: "Casos de muestra", valor: formatoConteo(config.muestra), nota: "los que entrega el cliente" },
              { id: "backup", rotulo: "Respaldo", valor: formatoConteo(config.backup), nota: "para reponer los que no contestan" },
              { id: "telefonos", rotulo: "Teléfonos por caso", valor: formatoConteo(config.telefonos), nota: `llave "${config.llave}"` },
              {
                id: "documento", rotulo: "Libro de barrido",
                valor: <span className="rec-cifra-estado">{config.barrido.conectado_en_monitoreo ? "Conectado" : config.barrido.construido ? "En Drive" : "Sin generar"}</span>,
                nota: config.barrido.conectado_en_monitoreo ? "Monitoreo ya lo lee" : config.barrido.construido ? "falta conectarlo en Monitoreo" : "se genera y sube a Drive en Material",
                tono: config.barrido.conectado_en_monitoreo ? "listo" : "aviso",
              },
            ]}
          />
        ) : null}
        {/* Revamp v5: en Casos los bloques son pares y comparten alto (C2); el resto son secciones independientes. */}
        <div
          className={`rec-terr-tarjetas${esCasos ? " rec-tel-pares" : ""}`}
          data-qa-geometry-group={`material-campo/telefonica/${seccion}/${pestana}`}
          data-qa-geometry-contract={esCasos ? "equal" : "intrinsic"}
        >
          {esCasos ? <CasosTelefonicos datos={datos} /> : null}
          {seccion === "origen" && pestana === "estados" ? <StatusTelefonico datos={datos} /> : null}
          {/* ADR 0155 §4: los operadores como tarjetas, en su propia pestaña. */}
          {seccion === "origen" && pestana === "operadores" ? <OperadoresDeLaCampana datos={datos} /> : null}
          {seccion === "material" ? <LibroTelefonico datos={datos} campaignId={campana.id} hrefCasos={hrefDe("origen", "casos")} /> : null}
          {seccion === "entrega" && pestana === "asignacion" ? <AsignacionDeLaCampana datos={datos} hrefOperadores={hrefDe("origen", "operadores")} /> : null}
          {seccion === "entrega" && pestana === "traspaso" ? <EntregaTelefonica config={config} /> : null}
          {/* ADR 0155 §2: cortes fechados y base del supervisor. */}
          {esSupervision ? <SupervisionTelefonica campaignId={campana.id} pestana={pestana} config={config} onListo={setSupervisionLista} /> : null}
        </div>
      </div>
    </section>
  );

  return (
    <PageFrame
      title={copia.title}
      lead={copia.lead}
      layout="workbench"
      scrollOwner="panels"
      bodyMode="fill"
      headerMode="sr-only"
      resetScrollKey={`telefonica/${seccion}/${pestana}`}
      auditReady={listo ? `material-campo/telefonica/${seccion}/${pestana}` : false}
      className="rec-page"
      chrome={(
        <BarraDeCampana
          cabecera={cabecera}
          origen={campana.relacion?.ronda ? {
            origen: "monitoreo",
            rotulo: "Ronda",
            dato: String(campana.relacion.ronda),
            detalle: `Ronda ${campana.relacion.ronda}${campana.relacion.publico ? ` de ${campana.relacion.publico}` : ""} del Modelo de Monitoreo${campana.relacion.viene_de ? ", viene de la ronda anterior" : ", primera ronda"}`,
          } : { origen: "monitoreo", rotulo: "Modelo de Monitoreo", detalle: "Las rondas y las cuotas las define el Modelo de Monitoreo" }}
          secciones={(
            <SectionPillbar
              modulo="material-campo"
              ariaLabel="Secciones de la campaña telefónica"
              seccionActiva={seccion}
              className="rec-section-selector"
              items={SECCIONES_TELEFONICAS.map((s) => {
                const id = s.id as SeccionTelefonica;
                const pendientes = !config ? 0
                  : id === "origen" ? Number(config.muestra + config.backup === 0) + Number(config.responsables.length === 0)
                  : id === "material" ? Number(!config.barrido.construido)
                  : 0;
                const lista = Boolean(config) && pendientes === 0 && id !== "entrega" && id !== "supervision";
                return { id, label: s.label, href: hrefDe(id, PESTANAS_TELEFONICAS[id][0]), pendientes, lista };
              })}
            />
          )}
          onActualizar={() => { void recargar(); }}
          actualizando={cargando}
          estado={config ? [{
            id: "telefonica-entrega",
            label: config.barrido.conectado_en_monitoreo ? "Conectado en Monitoreo" : config.barrido.construido ? "Sin conectar en Monitoreo" : "Libro de barrido sin generar",
            tone: config.barrido.conectado_en_monitoreo ? "success" : config.barrido.construido ? "warn" : "neutral",
            detail: "Lo que Monitoreo lee de esta campaña: el Sheets del barrido, conectado en Insumos › Fuentes",
          }] : []}
          ariaLabel="Controles de la campaña telefónica"
        />
      )}
    >
      <div className={`rec-workbench${conRail ? " rec-workbench--rail" : ""}`}>
        {conRail ? (
          <AdaptiveSplitView
            ariaLabel={`Mesa de ${copia.title}`}
            railLabel={`Pestañas de ${copia.title}`}
            className="rec-workbench-split pulso-context-tab-layout"
            rail={(
              <ContextTabRail
                ariaLabel={`Pestañas de ${copia.title}`}
                activeKey={pestana}
                items={rail}
                panelId={(key) => `rec-tel-panel-${key}`}
                tabId={(key) => `rec-tel-tab-${key}`}
                onChange={irAPestana}
              />
            )}
          >
            {panel}
          </AdaptiveSplitView>
        ) : panel}
      </div>
    </PageFrame>
  );
}

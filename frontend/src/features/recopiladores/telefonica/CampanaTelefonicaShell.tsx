// La campaña telefónica abierta (P10, ADR 0161): Preparación, Revisión, Salida a campo, Seguimiento y Cierre
// sobre la configuración del barrido. Mismo cromo que la territorial: secciones en la SectionPillbar y, si una
// sección, el rail de la casa aunque tenga una sola pestaña (así el marco y los márgenes no cambian de una
// sección a otra, como en el correo).
//
// Contrato de Superficie: el panel activo es `material-campo/telefonica/<sección>/<pestaña>`
// (intrinsic) y es el único dueño del scroll (`.rec-tab-panel`, No Scroll Jail).

import type { ChipDeEntradaProps } from "../campanas/ChipDeEntrada";
import type { ChromeStatusChip } from "../../../components/ModuleCommandBar";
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
import { AsignacionDeLaCampana, CasosTelefonicos, EntregaDeLaCampana, EntregaTelefonica, LibroTelefonico, OperadoresDeLaCampana, StatusTelefonico } from "./SeccionesTelefonicas";
import { useSinEntregar } from "./useSinEntregar";
import { SupervisionTelefonica } from "./SupervisionTelefonica";
import { lecturaDelBarrido } from "./filasDelTraspasoTelefonico";
import { useConfigTelefonica } from "./useConfigTelefonica";
import { ComprobacionesTelefonicas } from "./ComprobacionesTelefonicas";
import { comprobacionesTelefonicas } from "./modeloComprobaciones";
import { GuionDeLlamada } from "./guion/GuionDeLlamada";
import { useNombreOficial } from "../../home/useNombreOficial";
import "../styles/recopiladores-shell.css";
import "../territorial/territorial.css";
import "./telefonica.css";
import "../styles/botonesPlanos.css";

const COPIA: Record<SeccionTelefonica, { title: string; lead: string }> = {
  preparacion: { title: "Preparación", lead: "Casos del cliente, operadores, catálogo de Status, libro de barrido y guion de llamada." },
  revision: { title: "Revisión", lead: "Puntos por resolver antes de salir a campo." },
  salida: { title: "Salida a campo", lead: "Asignación de casos a operadores y entrega del libro al equipo." },
  seguimiento: { title: "Seguimiento", lead: "Cortes de supervisión y base del supervisor." },
  cierre: { title: "Cierre", lead: "Traspaso a Monitoreo." },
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
  // Con la base ya entregada, lo que cambió después queda pendiente en Salida a campo.
  const sinEntregar = useSinEntregar(config);
  const irAPestana = useCallback((p: string) => navigate(hrefDe(seccion, p)), [hrefDe, navigate, seccion]);

  const pestanas = SECCIONES_TELEFONICAS.find((s) => s.id === seccion)?.tabs ?? [];
  const conRail = pestanas.length > 0;
  const rail: readonly ContextTabRailItem<string>[] = pestanas.map((t) => ({ key: t.id, label: t.label, icon: t.icon }));
  const copia = COPIA[seccion];
  const esCasos = pestana === "casos";
  // Supervisión lee lo suyo (cortes y columnas) y avisa cuando llegó.
  const [supervisionLista, setSupervisionLista] = useState(false);
  const esSupervision = seccion === "seguimiento";
  const esGuion = pestana === "guion";
  const [guionListo, setGuionListo] = useState(false);
  const listo = (Boolean(config) || Boolean(datos.error)) && (!esSupervision || supervisionLista) && (!esGuion || guionListo || Boolean(datos.error));
  // Los puntos de Revisión que salen de los casos y del guion se conocen al abrirla; hasta entonces no se da por lista.
  const [faltanEnRevision, setFaltanEnRevision] = useState<number | null>(null);
  const estudio = useNombreOficial()?.trim() || campana.name;

  // Origen y entrega de la campaña: van en la cabecera de la primera pestaña de cada sección (09-12).
  const origenDeCampana: ChipDeEntradaProps | null = campana.relacion?.ronda ? {
            origen: "monitoreo",
            // "Ronda" a secas se confunde con las rondas de la base del cliente (Casos).
            rotulo: "Modelo de Monitoreo",
            dato: `ronda ${campana.relacion.ronda}`,
            detalle: `Ronda ${campana.relacion.ronda}${campana.relacion.publico ? ` de ${campana.relacion.publico}` : ""} del Modelo de Monitoreo${campana.relacion.viene_de ? ", viene de la ronda anterior" : ", primera ronda"}`,
          } : { origen: "monitoreo", rotulo: "Modelo de Monitoreo", detalle: "Las rondas y las cuotas las define el Modelo de Monitoreo" };
  const entregaDeCampana: ChromeStatusChip[] = config ? [{
            id: "telefonica-entrega",
            ...lecturaDelBarrido(config.barrido),
            detail: "Lo que Monitoreo lee de esta campaña: el Sheets del barrido, en Insumos › Fuentes",
          }] : [];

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
        <CabeceraDeMaterial modo="telefonica" seccion={seccion} pestana={pestana} origen={origenDeCampana} entrega={entregaDeCampana} />
        {/* Las cifras del barrido, una vez: en Casos y en el libro de barrido (auditoría M4, 09-12).
            Solo números; el estado del libro de barrido va como chip en la cabecera. */}
        {config && config.muestra + config.backup > 0 && (pestana === "casos" || pestana === "plantilla") ? (
          <CifrasEnTarjeta
            grupo="material-campo/telefonica/cifras"
            cifras={[
              { id: "muestra", rotulo: "Casos de muestra", valor: formatoConteo(config.muestra), nota: "los que se llaman primero" },
              { id: "backup", rotulo: "Respaldo", valor: formatoConteo(config.backup), nota: "para reponer los que no contestan" },
              { id: "telefonos", rotulo: "Teléfonos por caso", valor: formatoConteo(config.telefonos), nota: "columnas de teléfono del libro" },
            ]}
          />
        ) : null}
        <div
          className="rec-terr-tarjetas"
          data-qa-geometry-group={`material-campo/telefonica/${seccion}/${pestana}`}
          data-qa-geometry-contract="intrinsic"
        >
          {esCasos ? <CasosTelefonicos datos={datos} sinEntregar={sinEntregar} hrefEntrega={hrefDe("salida", "entrega")} rondaDelModelo={Boolean(campana.relacion?.ronda)} /> : null}
          {pestana === "estados" ? <StatusTelefonico datos={datos} /> : null}
          {/* ADR 0155 §4: los operadores como tarjetas, en su propia pestaña. */}
          {pestana === "operadores" ? <OperadoresDeLaCampana datos={datos} /> : null}
          {pestana === "plantilla" ? <LibroTelefonico datos={datos} campaignId={campana.id} hrefEntrega={hrefDe("salida", "entrega")} /> : null}
          {/* El guion de llamada: lo que dice el operador, con su vista previa e impreso. */}
          {esGuion && config ? <GuionDeLlamada campaignId={campana.id} config={config} estudio={estudio} onListo={setGuionListo} /> : null}
          {/* ADR 0161: lo que falta antes de salir los casos, con su enlace a la pestaña que lo resuelve. */}
          {pestana === "comprobaciones" ? <ComprobacionesTelefonicas config={config} hrefDe={hrefDe} onFaltan={setFaltanEnRevision} /> : null}
          {pestana === "asignacion" ? <AsignacionDeLaCampana datos={datos} hrefOperadores={hrefDe("preparacion", "operadores")} hrefEntrega={hrefDe("salida", "entrega")} /> : null}
          {pestana === "entrega" ? <EntregaDeLaCampana sinEntregar={sinEntregar} datos={datos} campaignId={campana.id} /> : null}
          {pestana === "traspaso" ? <EntregaTelefonica config={config} /> : null}
          {/* ADR 0155 §2: cortes fechados y base del supervisor. */}
          {esSupervision ? <SupervisionTelefonica campaignId={campana.id} pestana={pestana} config={config} onListo={setSupervisionLista} foco={direccion?.foco ?? null} publico={campana.relacion?.publico ?? null} /> : null}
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
          secciones={(
            <SectionPillbar
              modulo="material-campo"
              ariaLabel="Secciones de la campaña telefónica"
              seccionActiva={seccion}
              className="rec-section-selector"
              items={SECCIONES_TELEFONICAS.map((s) => {
                const id = s.id as SeccionTelefonica;
                const pendientes = !config ? 0
                  : id === "preparacion" ? Number(config.muestra + config.backup === 0) + Number(config.responsables.length === 0)
                  : id === "revision" ? faltanEnRevision ?? comprobacionesTelefonicas(config).filter((c) => !c.ok).length
                  : id === "salida" ? Number(sinEntregar !== null || config.barrido.diferencia !== null)
                  : 0;
                const lista = Boolean(config) && pendientes === 0 && (id === "preparacion" || (id === "revision" && faltanEnRevision === 0) || (id === "salida" && Boolean(config?.barrido.construido) && Boolean(config && config.muestra + config.backup > 0 && config.responsables.length > 0)));
                return { id, label: s.label, href: hrefDe(id, PESTANAS_TELEFONICAS[id][0]), pendientes, lista };
              })}
            />
          )}
          onActualizar={() => { void recargar(); }}
          actualizando={cargando}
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

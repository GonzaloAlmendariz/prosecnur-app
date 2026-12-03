// La campaña de correo abierta (ADR 0155 §1): Origen, Material, Revisión y Entrega, con sus pestañas en el rail
// de la casa. El editor (identidad, destinatarios, plataforma, envíos, revisión e importar son sus paneles) es
// Material › Editor; los contactos (ADR 0112 §4) son Origen › Contactos. Seguimiento, la última sección de la
// barra, es del estudio entero y su dirección no lleva `campana`. La miga de la campaña vive en la barra de cada
// pestaña (pedido de Gonzalo, 2026-10-20).
//
// Una pestaña del prototipo que la app todavía no tiene se pinta como vacío propio con su causa
// (`VacioDePestana`), sin inventar contenido (C5).
//
// El editor sigue montado —oculto— mientras se miran otras pestañas: su borrador sin guardar vive en él y volver
// al editor no lo relee del backend. Seguimiento y la lista de campañas sí lo desmontan: el borrador con cambios
// queda en el store y la recarga no lo pisa (`cargaLista`, store.ts).

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { AdaptiveSplitView } from "../../../components/AdaptiveSplitView";
import { ContextTabRail, type ContextTabRailItem } from "../../../components/ContextTabRail";
import { ModuleCommandBar } from "../../../components/ModuleCommandBar";
import { PageFrame } from "../../../components/PageFrame";
import { SectionPillbar } from "../../../components/SectionPillbar";
import { PROSECNUR_MODULES } from "../../../lib/modules";
import { useDireccion } from "../../../lib/navegacion/useDireccion";
import { GitMerge, Archive } from "../../../vendor/lucide-react";
import { AprobacionDelCliente } from "../correos/AprobacionDelCliente";
import { ReglasDeDestinatarios } from "../correos/ReglasDeDestinatarios";
import { ListaDePrueba } from "../correos/ListaDePrueba";
import { CalendarioDeEnvios } from "../correos/CalendarioDeEnvios";
import { ContactosVista } from "../correos/contactos/ContactosVista";
import { CorreosEditor } from "../correos/CorreosEditor";
import { CronogramaDeEnvios } from "../correos/CronogramaDeEnvios";
import { resolverSeccionCorreo, SECCIONES_DEL_CORREO, PESTANAS_DEL_CORREO_POR_SECCION, type SeccionCorreo } from "../correos/navegacionCorreo";
import { PANEL_CORREO_DESTINATARIOS, PANEL_CORREO_ENVIOS } from "../correos/panelesCorreos";
import { TraspasoCorreo } from "../correos/TraspasoCorreo";
import type { AccionesDeCampanas } from "../correos/useCampanas";
import { searchDeCampanas } from "./direccionDeCampanas";
import { refDeCorreo } from "./modeloRegistro";
import { SECCION_SEGUIMIENTO } from "../seguimiento/navegacionSeguimiento";
import { useDensidadDelChrome } from "../useDensidadDelChrome";
import { VacioDePestana, type DestinoDelVacioDePestana } from "../VacioDePestana";
import "../styles/recopiladores-shell.css";

function railDe(seccion: SeccionCorreo): readonly ContextTabRailItem<string>[] {
  return (SECCIONES_DEL_CORREO.find((s) => s.id === seccion)?.tabs ?? []).map((tab) => ({ key: tab.id, label: tab.label, icon: tab.icon }));
}

/** Pestañas sin vista propia: su título, su ícono y la causa. Un destino lleva a donde hoy se hace lo mismo. */
const SIN_VISTA: Readonly<Record<string, { icono: ReactNode; titulo: string; causa: string }>> = {
  "origen/cruce": { icono: <GitMerge size={20} aria-hidden />, titulo: "Cruce con otros estudios", causa: "Sin vista propia: la app todavía no cruza los contactos con los de otros estudios." },
  "entrega/audiencia": { icono: <Archive size={20} aria-hidden />, titulo: "Audiencia de Mailchimp", causa: "Sin vista propia todavía. La lista de Mailchimp se configura hoy en Seguimiento, en Quién respondió." },
};

type Props = {
  /** Id del registro (`correo.<campaign_id>`). */
  campana: string;
  nombre: string;
  cabecera: ReactNode;
  campanasAcc: AccionesDeCampanas;
  onStateRefresh: () => void | Promise<void>;
  /** Cuándo se exportó cada envío (`send_id` → ISO), del registro (F16). */
  exportados?: Readonly<Record<string, string>>;
};

export function CampanaCorreoShell({ campana, nombre, cabecera, campanasAcc, onStateRefresh, exportados }: Props) {
  const [cargandoEditor, setCargandoEditor] = useState(true);
  const [cargandoContactos, setCargandoContactos] = useState(true);
  const [cronogramaListo, setCronogramaListo] = useState(false);
  const [traspasoListo, setTraspasoListo] = useState(false);
  const [calendarioListo, setCalendarioListo] = useState(false);
  const [aprobacionLista, setAprobacionLista] = useState(false);
  const [pruebaLista, setPruebaLista] = useState(false);
  const [reglasListas, setReglasListas] = useState(false);
  const direccion = useDireccion();
  const location = useLocation();
  const navigate = useNavigate();
  const { seccion, pestana } = resolverSeccionCorreo(direccion?.seccion, direccion?.pestana);
  const clave = `${seccion}/${pestana}`;
  const esEditor = clave === "material/editor";
  const listo = clave === "origen/contactos" ? !cargandoContactos
    : esEditor ? !cargandoEditor
      : clave === "entrega/cronograma" ? cronogramaListo
        : clave === "entrega/traspaso" ? traspasoListo
          : clave === "entrega/calendario" ? calendarioListo
            : clave === "revision/aprobacion" ? aprobacionLista
              : clave === "revision/prueba" ? pruebaLista
                : clave === "origen/reglas" ? reglasListas
          : true;

  const hrefA = useCallback((sec: SeccionCorreo, pes: string, panel?: string) => `${location.pathname}${searchDeCampanas(location.search, {
    modo: "correo",
    campana,
    seccion: sec,
    pestana: pes,
    ...(panel ? { panel } : {}),
    ...(direccion?.foco ? { foco: direccion.foco } : {}),
  })}`, [campana, direccion?.foco, location.pathname, location.search]);

  const irA = useCallback((sec: SeccionCorreo, pes: string, panel?: string) => navigate(hrefA(sec, pes, panel)), [hrefA, navigate]);

  const irAImportar = useCallback(() => irA("material", "editor", PANEL_CORREO_DESTINATARIOS.id), [irA]);
  const densidadChrome = useDensidadDelChrome();

  const destinoDe = useCallback((k: string): readonly DestinoDelVacioDePestana[] => {
    if (k === "entrega/audiencia") {
      return [{ label: "Abrir Seguimiento", href: `${location.pathname}${searchDeCampanas(location.search, { modo: "correo", seccion: SECCION_SEGUIMIENTO, pestana: "respondieron" })}` }];
    }
    return [];
  }, [hrefA, location.pathname, location.search]);

  // Las secciones del modo correo, la misma barra que Seguimiento. Las cuatro primeras son de esta campaña;
  // "Seguimiento" es del estudio entero y su dirección no lleva `campana`.
  const secciones = (
    <SectionPillbar
      modulo="material-campo"
      ariaLabel="Secciones del correo"
      seccionActiva={seccion}
      className="rec-section-selector"
      items={SECCIONES_DEL_CORREO.map((s) => ({
        id: s.id,
        label: s.label,
        href: s.id === SECCION_SEGUIMIENTO
          ? `${location.pathname}${searchDeCampanas(location.search, { modo: "correo", seccion: SECCION_SEGUIMIENTO })}`
          : `${location.pathname}${searchDeCampanas(location.search, { modo: "correo", campana, seccion: s.id, pestana: PESTANAS_DEL_CORREO_POR_SECCION[s.id as SeccionCorreo][0] })}`,
      }))}
    />
  );

  const pestanas = useMemo(() => railDe(seccion), [seccion]);
  const vacio = SIN_VISTA[clave];
  const grupo = { "data-qa-geometry-group": `material-campo/correo/${clave}`, "data-qa-geometry-contract": "intrinsic" } as const;

  return (
    <PageFrame
      title={`Correo: ${nombre}`}
      lead="El correo de la campaña, sus contactos, sus envíos y su salida para la plataforma."
      layout="workbench"
      scrollOwner="panels"
      bodyMode="fill"
      headerMode="sr-only"
      resetScrollKey={`correo/${clave}`}
      auditReady={listo ? `material-campo/correo/${seccion}/${pestana}` : false}
      className="rec-page"
      chrome={(
        <ModuleCommandBar
          densidad={densidadChrome}
          modulo="material-campo"
          secciones={secciones}
          ariaLabel="Controles del correo"
        />
      )}
    >
      <div className="rec-workbench rec-workbench--rail">
        <AdaptiveSplitView
          ariaLabel={`Correo ${nombre}`}
          railLabel="Pestañas del correo"
          className="rec-workbench-split pulso-context-tab-layout"
          rail={(
            <ContextTabRail
              ariaLabel="Pestañas del correo"
              activeKey={pestana}
              items={pestanas}
              panelId={(key) => `rec-correo-panel-${key}`}
              tabId={(key) => `rec-correo-tab-${key}`}
              onChange={(key) => irA(seccion, key)}
            />
          )}
        >
          <div className="rec-correo-pestanas">
            <section
              id="rec-correo-panel-editor"
              className="rec-tab-panel"
              role="tabpanel"
              aria-labelledby="rec-correo-tab-editor"
              hidden={!esEditor}
              {...grupo}
            >
              <CorreosEditor
                onCargando={setCargandoEditor}
                onStateRefresh={onStateRefresh}
                campanasAcc={campanasAcc}
                cabecera={esEditor ? cabecera : null}
                exportados={exportados}
              />
            </section>
            {!esEditor ? (
              <section
                id={`rec-correo-panel-${pestana}`}
                className="rec-tab-panel"
                role="tabpanel"
                aria-labelledby={`rec-correo-tab-${pestana}`}
                {...grupo}
              >
                {clave === "origen/contactos" ? (
                  <ContactosVista
                    campaignId={refDeCorreo(campana)}
                    cabecera={cabecera}
                    onCargando={setCargandoContactos}
                    onIrAImportar={irAImportar}
                  />
                ) : (
                  <>
                    {cabecera}
                    {clave === "entrega/cronograma" ? <CronogramaDeEnvios onListo={setCronogramaListo} /> : null}
                    {clave === "origen/reglas" ? (
                      <ReglasDeDestinatarios
                        campaignId={refDeCorreo(campana) ?? campana}
                        hrefContactos={hrefA("origen", "contactos")}
                        hrefHorarios={`${location.pathname}${searchDeCampanas(location.search, { modo: "correo", seccion: SECCION_SEGUIMIENTO, pestana: "horarios" })}`}
                        onListo={setReglasListas}
                      />
                    ) : null}
                    {clave === "revision/prueba" ? (
                      <ListaDePrueba campaignId={refDeCorreo(campana) ?? campana} hrefEnvios={hrefA("material", "editor", PANEL_CORREO_ENVIOS.id)} onListo={setPruebaLista} />
                    ) : null}
                    {clave === "revision/aprobacion" ? (
                      <AprobacionDelCliente campaignId={refDeCorreo(campana) ?? campana} nombre={nombre} onListo={setAprobacionLista} />
                    ) : null}
                    {clave === "entrega/calendario" ? (
                      <CalendarioDeEnvios
                        campaignId={refDeCorreo(campana) ?? campana}
                        exportados={exportados}
                        hrefEnvios={hrefA("material", "editor", PANEL_CORREO_ENVIOS.id)}
                        onListo={setCalendarioListo}
                      />
                    ) : null}
                    {clave === "entrega/traspaso" ? <TraspasoCorreo onListo={setTraspasoListo} /> : null}
                    {vacio ? <VacioDePestana icono={vacio.icono} titulo={vacio.titulo} causa={vacio.causa} destinos={destinoDe(clave)} /> : null}
                  </>
                )}
              </section>
            ) : null}
          </div>
        </AdaptiveSplitView>
      </div>
    </PageFrame>
  );
}

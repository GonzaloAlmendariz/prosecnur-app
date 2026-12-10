// La campaña de correo abierta (ADR 0155 §1): Origen, Material, Revisión y Entrega, con sus pestañas en el rail
// de la casa. El editor (identidad, destinatarios, plataforma, envíos, revisión e importar son sus paneles) es
// Material › Editor; los contactos (ADR 0112 §4) son Origen › Contactos. Seguimiento, la última sección de la
// barra, es del estudio entero y su dirección no lleva `campana`.
//
// Revamp 2026-12-08 (decisiones de Gonzalo): la barra es `BarraDeCampana`, la misma de las otras campañas, con la
// miga de la campaña a la izquierda en todas las secciones (antes bajaba a una segunda banda dentro de cada
// pestaña). Entrega > Envío por Mailchimp guía la campaña de Mailchimp de la conexión al borrador de cada envío; "Cruce con otros estudios" salió del
// riel hasta que exista. Cada pestaña abre con su cabecera (`CabeceraDeMaterial`), salvo el editor, que es lienzo.
//
// El editor sigue montado —oculto— mientras se miran otras pestañas: su borrador sin guardar vive en él y volver
// al editor no lo relee del backend. Seguimiento y la lista de campañas sí lo desmontan: el borrador con cambios
// queda en el store y la recarga no lo pisa (`cargaLista`, store.ts).

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { AdaptiveSplitView } from "../../../components/AdaptiveSplitView";
import { ContextTabRail, type ContextTabRailItem } from "../../../components/ContextTabRail";
import { PageFrame } from "../../../components/PageFrame";
import { SectionPillbar } from "../../../components/SectionPillbar";
import { PROSECNUR_MODULES } from "../../../lib/modules";
import { useDireccion } from "../../../lib/navegacion/useDireccion";
import type { MailPlatform } from "../../../api/materialMail";
import { AprobacionDelCliente } from "../correos/AprobacionDelCliente";
import { ReglasDeDestinatarios } from "../correos/ReglasDeDestinatarios";
import { ListaDePrueba } from "../correos/ListaDePrueba";
import { CalendarioDeEnvios } from "../correos/CalendarioDeEnvios";
import { ContactosVista } from "../correos/contactos/ContactosVista";
import { CorreosEditor } from "../correos/CorreosEditor";
import { CronogramaDeEnvios } from "../correos/CronogramaDeEnvios";
import { resolverSeccionCorreo, SECCIONES_DEL_CORREO, PESTANAS_DEL_CORREO_POR_SECCION, type SeccionCorreo } from "../correos/navegacionCorreo";
import type { Llegada } from "../correos/llegada";
import { PANEL_CORREO_DESTINATARIOS, PANEL_CORREO_ENVIOS } from "../correos/panelesCorreos";
import { TraspasoCorreo } from "../correos/TraspasoCorreo";
import { EnvioPorMailchimp } from "../correos/ruta/EnvioPorMailchimp";
import type { AccionesDeCampanas } from "../correos/useCampanas";
import { searchDeCampanas } from "./direccionDeCampanas";
import { refDeCorreo } from "./modeloRegistro";
import { SECCION_SEGUIMIENTO } from "../seguimiento/navegacionSeguimiento";
import { CabeceraDeMaterial } from "../CabeceraDeMaterial";
import { BarraDeCampana } from "./BarraDeCampana";
import "../styles/recopiladores-shell.css";

function railDe(seccion: SeccionCorreo): readonly ContextTabRailItem<string>[] {
  return (SECCIONES_DEL_CORREO.find((s) => s.id === seccion)?.tabs ?? []).map((tab) => ({ key: tab.id, label: tab.label, icon: tab.icon }));
}

type Props = {
  /** Id del registro (`correo.<campaign_id>`). */
  campana: string;
  nombre: string;
  cabecera: ReactNode;
  campanasAcc: AccionesDeCampanas;
  onStateRefresh: () => void | Promise<void>;
  /** Cuándo se exportó cada envío (`send_id` → ISO), del registro (F16). */
  exportados?: Readonly<Record<string, string>>;
  /** Por dónde sale el correo, del registro; `null` si no lo publica. */
  plataforma?: MailPlatform | null;
};

export function CampanaCorreoShell({ campana, nombre, cabecera, campanasAcc, onStateRefresh, exportados, plataforma = null }: Props) {
  const [cargandoEditor, setCargandoEditor] = useState(true);
  const [cargandoContactos, setCargandoContactos] = useState(true);
  const [cronogramaListo, setCronogramaListo] = useState(false);
  const [traspasoListo, setTraspasoListo] = useState(false);
  const [calendarioListo, setCalendarioListo] = useState(false);
  const [aprobacionLista, setAprobacionLista] = useState(false);
  const [pruebaLista, setPruebaLista] = useState(false);
  const [reglasListas, setReglasListas] = useState(false);
  const [mailchimpListo, setMailchimpListo] = useState(false);
  // "Actualizar" de la barra vuelve a montar la pestaña a la vista: cada una relee lo suyo al montarse.
  // El editor no se vuelve a montar: su borrador sin guardar vive en él.
  const [vuelta, setVuelta] = useState(0);
  const [actualizando, setActualizando] = useState(false);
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
                  : clave === "entrega/mailchimp" ? mailchimpListo
                    : true;

  const hrefA = useCallback((sec: SeccionCorreo, pes: string, panel?: string) => `${location.pathname}${searchDeCampanas(location.search, {
    modo: "correo",
    campana,
    seccion: sec,
    pestana: pes,
    ...(panel ? { panel } : {}),
    ...(direccion?.foco ? { foco: direccion.foco } : {}),
  })}`, [campana, direccion?.foco, location.pathname, location.search]);

  const irA = useCallback(
    (sec: SeccionCorreo, pes: string, panel?: string, llegada?: Llegada) => navigate(hrefA(sec, pes, panel), llegada ? { state: llegada } : undefined),
    [hrefA, navigate],
  );

  // "Importar" llega con el selector de archivo abierto; "Revisar la lista" solo abre Personas.
  const irAImportar = useCallback(
    (abrirSelector = true) => irA("material", "editor", PANEL_CORREO_DESTINATARIOS.id, abrirSelector ? { abrirSelectorDeLista: true } : undefined),
    [irA],
  );
  const actualizar = useCallback(() => {
    setActualizando(true);
    setVuelta((v) => v + 1);
    void Promise.resolve(onStateRefresh()).finally(() => setActualizando(false));
  }, [onStateRefresh]);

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
          // Seguimiento es del estudio entero, pero se lleva la campaña de la que se viene: así las otras
          // secciones vuelven a ella y no a la lista.
          ? `${location.pathname}${searchDeCampanas(location.search, { modo: "correo", campana, seccion: SECCION_SEGUIMIENTO })}`
          : `${location.pathname}${searchDeCampanas(location.search, { modo: "correo", campana, seccion: s.id, pestana: PESTANAS_DEL_CORREO_POR_SECCION[s.id as SeccionCorreo][0] })}`,
      }))}
    />
  );

  const pestanas = useMemo(() => railDe(seccion), [seccion]);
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
        <BarraDeCampana
          cabecera={cabecera}
          secciones={secciones}
          onActualizar={actualizar}
          actualizando={actualizando}
          ariaLabel="Controles de la campaña de correo"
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
                exportados={exportados}
              />
            </section>
            {!esEditor ? (
              <section
                key={`${clave}/${vuelta}`}
                id={`rec-correo-panel-${pestana}`}
                className="rec-tab-panel"
                role="tabpanel"
                aria-labelledby={`rec-correo-tab-${pestana}`}
                {...grupo}
              >
                <CabeceraDeMaterial modo="correo" seccion={seccion} pestana={pestana} />
                {clave === "origen/contactos" ? (
                  <ContactosVista
                    campaignId={refDeCorreo(campana)}
                    onCargando={setCargandoContactos}
                    onIrAImportar={irAImportar}
                  />
                ) : (
                  <>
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
                    {clave === "entrega/mailchimp" ? (
                      <EnvioPorMailchimp campaignId={refDeCorreo(campana) ?? campana} plataforma={plataforma} irA={irA} onListo={setMailchimpListo} />
                    ) : null}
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

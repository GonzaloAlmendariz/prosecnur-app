// La campaña de correo abierta (ADR 0161): Preparación, Revisión, Salida a campo, Seguimiento y Cierre, con sus
// pestañas en el rail de la casa. Preparación junta los contactos (ADR 0112 §4), las reglas, el editor
// (identidad, destinatarios, plataforma, envíos, revisión e importar son sus paneles) y el calendario de envíos.
// Seguimiento obra sobre todas las campañas de Mailchimp del estudio, pero se mira sin salir de la campaña.
//
// Revamp 2026-12-08 (decisiones de Gonzalo): la barra es `BarraDeCampana`, la misma de las otras campañas, con la
// miga de la campaña a la izquierda en todas las secciones (antes bajaba a una segunda banda dentro de cada
// pestaña). Salida a campo > Envío por Mailchimp guía la campaña de Mailchimp de la conexión al borrador de cada envío; "Cruce con otros estudios" salió del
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
import { resolverSeccionCorreo, SECCIONES_DEL_CORREO, PESTANAS_DEL_CORREO_POR_SECCION, type SeccionCorreo } from "../correos/navegacionCorreo";
import type { Llegada } from "../correos/llegada";
import { PANEL_CORREO_ENVIOS, PANEL_CORREO_REVISION } from "../correos/panelesCorreos";
import { TraspasoCorreo } from "../correos/TraspasoCorreo";
import { EnvioPorMailchimp } from "../correos/ruta/EnvioPorMailchimp";
import type { AccionesDeCampanas } from "../correos/useCampanas";
import { searchDeCampanas } from "./direccionDeCampanas";
import { refDeCorreo } from "./modeloRegistro";
import { EmbudoDeEnvios } from "../seguimiento/EmbudoDeEnvios";
import { MomentoDelEnvio } from "../seguimiento/MomentoDelEnvio";
import { SECCION_SEGUIMIENTO, resolverPestanaDeSeguimiento } from "../seguimiento/navegacionSeguimiento";
import { CargaDeSeguimiento, PanelDeSeguimiento, recargarSeguimiento, useSeguimientoListo } from "../seguimiento/PanelDeSeguimiento";
import { CabeceraDeMaterial } from "../CabeceraDeMaterial";
import { BarraDeCampana } from "./BarraDeCampana";
import "../styles/recopiladores-shell.css";
import "../styles/botonesPlanos.css";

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
  const esEditor = pestana === "editor";
  const esSeguimiento = seccion === SECCION_SEGUIMIENTO;
  const pestanaDeSeguimiento = resolverPestanaDeSeguimiento(pestana);
  const seguimientoListo = useSeguimientoListo(pestanaDeSeguimiento);
  const listo = pestana === "contactos" ? !cargandoContactos
    : esEditor ? !cargandoEditor
      : pestana === "traspaso" ? traspasoListo
        : pestana === "calendario" ? calendarioListo
          : pestana === "aprobacion" ? aprobacionLista
            : pestana === "prueba" ? pruebaLista
              : pestana === "reglas" ? reglasListas
                : pestana === "mailchimp" ? mailchimpListo
                  : esSeguimiento ? seguimientoListo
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

  // "Importar" llega a Contactos con el selector de archivo abierto; sin él, solo a Contactos.
  const irAImportar = useCallback(
    (abrirSelector = true) => irA("preparacion", "contactos", undefined, abrirSelector ? { abrirSelectorDeLista: true } : undefined),
    [irA],
  );
  const actualizar = useCallback(() => {
    setActualizando(true);
    setVuelta((v) => v + 1);
    if (esSeguimiento) recargarSeguimiento();
    void Promise.resolve(onStateRefresh()).finally(() => setActualizando(false));
  }, [esSeguimiento, onStateRefresh]);

  // Las cinco etapas de la campaña (ADR 0161), todas con la campaña en la dirección.
  const secciones = (
    <SectionPillbar
      modulo="material-campo"
      ariaLabel="Etapas de la campaña de correo"
      seccionActiva={seccion}
      className="rec-section-selector"
      items={SECCIONES_DEL_CORREO.map((s) => ({
        id: s.id,
        label: s.label,
        href: `${location.pathname}${searchDeCampanas(location.search, { modo: "correo", campana, seccion: s.id, pestana: PESTANAS_DEL_CORREO_POR_SECCION[s.id as SeccionCorreo][0] })}`,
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
          tipo="correo"
          etapa={seccion}
          cabecera={cabecera}
          secciones={secciones}
          onActualizar={actualizar}
          actualizando={actualizando}
          ariaLabel="Controles de la campaña de correo"
        />
      )}
    >
      {/* Seguimiento lee lo del estudio (Quién respondió, la medición de envíos) mientras está a la vista. */}
      {esSeguimiento ? <CargaDeSeguimiento /> : null}
      <div className="rec-workbench rec-workbench--rail">
        <AdaptiveSplitView
          ariaLabel={`Correo ${nombre}`}
          railLabel="Pestañas del correo"
          className="rec-workbench-split pulso-context-tab-layout"
          rail={(
            <ContextTabRail
              showLabels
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
                hrefContactos={hrefA("preparacion", "contactos")}
                hrefPrueba={hrefA("revision", "prueba")}
                hrefSalida={hrefA("salida", "mailchimp")}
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
                {esSeguimiento ? (
                  <PanelDeSeguimiento
                    pestana={pestanaDeSeguimiento}
                    inicio={pestanaDeSeguimiento === "respondieron" ? (
                      <MomentoDelEnvio campaignId={refDeCorreo(campana) ?? campana} hrefEnvios={hrefA("preparacion", "editor", PANEL_CORREO_ENVIOS.id)} />
                    ) : null}
                  />
                ) : (
                  <CabeceraDeMaterial modo="correo" seccion={seccion} pestana={pestana} />
                )}
                {esSeguimiento && pestanaDeSeguimiento === "flujo" ? <EmbudoDeEnvios campanaId={campana} /> : null}
                {esSeguimiento ? null : pestana === "contactos" ? (
                  <ContactosVista
                    campaignId={refDeCorreo(campana)}
                    onCargando={setCargandoContactos}
                    onIrAImportar={irAImportar}
                  />
                ) : (
                  <>
                    {pestana === "reglas" ? (
                      <ReglasDeDestinatarios
                        campaignId={refDeCorreo(campana) ?? campana}
                        hrefContactos={hrefA("preparacion", "contactos")}
                        hrefHorarios={`${location.pathname}${searchDeCampanas(location.search, { modo: "correo", campana, seccion: SECCION_SEGUIMIENTO, pestana: "horarios" })}`}
                        onListo={setReglasListas}
                      />
                    ) : null}
                    {pestana === "prueba" ? (
                      <ListaDePrueba campaignId={refDeCorreo(campana) ?? campana} onListo={setPruebaLista} />
                    ) : null}
                    {pestana === "aprobacion" ? (
                      <AprobacionDelCliente campaignId={refDeCorreo(campana) ?? campana} nombre={nombre} onListo={setAprobacionLista} />
                    ) : null}
                    {pestana === "calendario" ? (
                      <CalendarioDeEnvios
                        campaignId={refDeCorreo(campana) ?? campana}
                        exportados={exportados}
                        hrefEnvios={hrefA("preparacion", "editor", PANEL_CORREO_ENVIOS.id)}
                        hrefs={{
                          fecha: hrefA("preparacion", "editor", PANEL_CORREO_ENVIOS.id),
                          revision: hrefA("preparacion", "editor", PANEL_CORREO_REVISION.id),
                          enlaces: hrefA("preparacion", "contactos"),
                          aprobacion: hrefA("revision", "aprobacion"),
                          borrador: hrefA("salida", "mailchimp"),
                          respuestas: hrefA(SECCION_SEGUIMIENTO, "respondieron"),
                        }}
                        onListo={setCalendarioListo}
                      />
                    ) : null}
                    {pestana === "traspaso" ? <TraspasoCorreo onListo={setTraspasoListo} /> : null}
                    {pestana === "mailchimp" ? (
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

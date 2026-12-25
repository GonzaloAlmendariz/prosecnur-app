// Material de campo (ADR 0111): la campaña es la entidad de primer nivel.
//
// `/material-campo` aterriza en la lista de campañas; al abrir una se ven sólo
// sus secciones, con el modo igual a su tipo. Este componente decide la vista
// a partir de la dirección y del registro (`redirecciones.ts`), reescribe con
// `replace` lo que llegue en forma vieja y es el dueño de lo que se comparte
// entre la lista y una campaña abierta: el registro, el ciclo de vida de los
// correos (`useCampanas`) y los diálogos de renombrar y borrar.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import type { CampanaMaterial, TipoDeCampana } from "../../../api/materialCampanas";
import type { MailPlatform } from "../../../api/materialMail";
import { conNivel, serializarDireccion } from "../../../lib/navegacion/direccion";
import { usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { useDireccion } from "../../../lib/navegacion/useDireccion";
import { ConfirmarBorrarCampana } from "../correos/ConfirmarBorrarCampana";
import { DialogoImportarHtml } from "../correos/DialogoImportarHtml";
import { cabeceraSinAlt } from "../correos/modeloCorreo";
import { nombreLibre } from "../correos/modeloCampanas";
import { PANEL_CORREO_CAMPANA_BORRAR, PANEL_CORREO_HERMANAS, PANEL_CORREO_IDENTIDAD, PANEL_CORREO_IMPORTAR } from "../correos/panelesCorreos";
import { AplicarAHermanas } from "../correos/AplicarAHermanas";
import { useHermanas } from "../correos/useHermanas";
import { DialogoBorradorSinGuardar } from "../correos/DialogoBorradorSinGuardar";
import { guardarBorradorPendiente } from "../correos/guardarPendiente";
import { campanaConBorradorPendiente, hayCambios } from "../correos/store";
import type { ParteHermana } from "../../../api/materialMailHermanas";
import { useCorreosStore } from "../correos/store";
import { useCampanas, type AccionesDeCampanas, type RondaDeCorreo } from "../correos/useCampanas";
import { RecopiladoresShell } from "../RecopiladoresShell";
import { usePlannerModos } from "../../estudio/usePlannerModos";
import { CampanaTelefonicaShell } from "../telefonica/CampanaTelefonicaShell";
import { CampanaTerritorialShell } from "../territorial/CampanaTerritorialShell";
import { SeguimientoShell } from "../seguimiento/SeguimientoShell";
import { SECCION_SEGUIMIENTO } from "../seguimiento/navegacionSeguimiento";
import type { FaseTerritorial } from "../../../api/materialTerritorial";
import { accionesDeCampana, type IdDeAccion } from "./accionesDeCampana";
import { CabeceraDeCampana } from "./CabeceraDeCampana";
import { seccionesDelTipo } from "./tiposDeCampana";
import type { Etapa } from "./etapas";
import { clavesQueCierran, etapasCerradasDe } from "./etapasDeMaterial";
import { EtapasCerradas } from "./SeccionesDeCampana";
import { CampanaCorreoShell } from "./CampanaCorreoShell";
import { DialogoNuevaCampana, type Resultado } from "./DialogoNuevaCampana";
import { DialogoFormulariosDeControl } from "../../formulariosConexion/DialogoFormulariosDeControl";
import { DialogoRenombrarCampana } from "./DialogoRenombrarCampana";
import { RUTA_MATERIAL_CAMPO, direccionDeApertura, hrefDeCampana, searchDeCampanas } from "./direccionDeCampanas";
import { ListaDeCampanas, type AvisoDeLaLista } from "./ListaDeCampanas";
import { ID_CAMPANA_AULAS, campanaPorId, exportadosDe, idDeCorreo, refDeCorreo } from "./modeloRegistro";
import { subtituloDeCampana } from "./nombreUnico";
import "./movimiento.css";

/** Donde Monitoreo calcula y sigue los lotes de supervisión (ADR 0125 A3). */
const A_MONITOREO_SUPERVISION = serializarDireccion({ modulo: "monitoreo", modo: "telefonico", seccion: "control", pestana: "supervision" });
/** El rendimiento de los envíos de correo (ADR 0169). */
const A_MONITOREO_CORREO = serializarDireccion({ modulo: "monitoreo", modo: "acreditacion", seccion: "control", pestana: "correo" });
import { PANEL_CALENDARIO_ENVIOS, PANEL_CANALES_PUBLICOS, PANEL_FORMULARIOS_CONTROL, PANEL_NUEVA_CAMPANA, PANEL_RENOMBRAR_CAMPANA, PANEL_TRAER_DE_OTRO_ESTUDIO } from "./panelesCampanas";
import { TraerDeOtroEstudio } from "../traer/TraerDeOtroEstudio";
import { DialogoCanalesPorPublico } from "./canales/DialogoCanalesPorPublico";
import { DialogoCalendarioDeEnvios } from "./DialogoCalendarioDeEnvios";
import { PANEL_RENDIMIENTO_LEGADO, resolverVistaDeCampanas } from "./redirecciones";
import { useRegistroDeCampanas } from "./useRegistroDeCampanas";
import "../styles/interruptores.css";

/** «Importar un correo existente» desde «Nueva campaña»: crea la campaña y la abre. */
function ImportarDesdeLaLista({ campanasAcc, plataforma, ronda, onAbrir, registradas }: {
  campanasAcc: AccionesDeCampanas;
  registradas: readonly CampanaMaterial[];
  plataforma: MailPlatform;
  /** La ronda elegida en "Nueva campaña" antes de pasar a importar (acreditación, ADR 0161). */
  ronda: RondaDeCorreo | null;
  onAbrir: (campaignId: string, aviso: string | undefined, conPanelDeIdentidad: boolean) => void;
}) {
  const panel = usePanelDireccionable(PANEL_CORREO_IMPORTAR);
  const campanas = useCorreosStore((s) => s.campanas);
  const ocupado = useCorreosStore((s) => s.ocupado === "campanas");
  return (
    <DialogoImportarHtml
      panel={panel}
      activa={null}
      campanas={campanas}
      plataformaPorDefecto={plataforma}
      conCambios={false}
      ocupado={ocupado}
      onCrear={(input) => campanasAcc.crearImportada(ronda ? { ...input, ronda } : input)}
      registradas={registradas}
      onReemplazar={() => undefined}
      onAbrir={(campaignId, aviso, importada) => {
        const sinAlt = cabeceraSinAlt(importada);
        useCorreosStore.getState().setPedirAlt(sinAlt);
        onAbrir(campaignId, aviso, Boolean(sinAlt));
      }}
    />
  );
}

export function MaterialCampoShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const direccion = useDireccion();
  const reg = useRegistroDeCampanas();
  const { recargar, marcarExportacion } = reg;
  const onEscrito = useCallback(() => { void recargar(); }, [recargar]);
  const campanasAcc = useCampanas({ onEscrito });
  const correos = useCorreosStore((s) => s.campanas);
  const presets = useCorreosStore((s) => s.presets);
  const miniaturas = useCorreosStore((s) => s.miniaturas);
  const ocupadoCorreos = useCorreosStore((s) => s.ocupado === "campanas");
  const exportacion = useCorreosStore((s) => s.exportacion);
  const correoAbierto = useCorreosStore((s) => s.campana);
  const nueva = usePanelDireccionable(PANEL_NUEVA_CAMPANA);
  const formulariosDeControl = usePanelDireccionable(PANEL_FORMULARIOS_CONTROL);
  const canalesPorPublico = usePanelDireccionable(PANEL_CANALES_PUBLICOS);
  const calendarioDeEnvios = usePanelDireccionable(PANEL_CALENDARIO_ENVIOS);
  const traer = usePanelDireccionable(PANEL_TRAER_DE_OTRO_ESTUDIO);
  // Lo importado (o deshecho) cambia la campaña abierta: se vuelve a montar para que relea lo suyo.
  const [vueltaDeImportar, setVueltaDeImportar] = useState(0);
  // El tipo elegido en el vacío de la lista: el diálogo se abre con él marcado (5 nov 2026).
  const [tipoInicial, setTipoInicial] = useState<TipoDeCampana | null>(null);
  const renombrar = usePanelDireccionable(PANEL_RENOMBRAR_CAMPANA);
  const borrar = usePanelDireccionable(PANEL_CORREO_CAMPANA_BORRAR);
  const hermanas = usePanelDireccionable(PANEL_CORREO_HERMANAS);
  const [aviso, setAviso] = useState<AvisoDeLaLista | null>(null);
  const [plataformaImportar, setPlataformaImportar] = useState<MailPlatform>("mailchimp");
  const [rondaImportar, setRondaImportar] = useState<RondaDeCorreo | null>(null);
  // ADR 0125 A4: en acreditación, «Nueva campaña» nombra «Acreditación telefónica» / «Acreditación en aulas».
  const { modos: modosDelEstudio } = usePlannerModos();

  const registro = reg.registro;
  const resolucion = useMemo(() => (registro
    ? resolverVistaDeCampanas({
      modo: direccion?.modo,
      campana: direccion?.campana,
      seccion: direccion?.seccion,
      pestana: direccion?.pestana,
      panel: direccion?.panel,
      foco: direccion?.foco,
    }, registro)
    : null), [direccion?.campana, direccion?.foco, direccion?.modo, direccion?.panel, direccion?.pestana, direccion?.seccion, registro]);

  // Una dirección vieja o en desacuerdo se reescribe a la canónica, sin historial.
  useEffect(() => {
    if (!resolucion?.reescribir) return;
    // Checklist F17: la campaña territorial pedida (p. ej. desde Hojas de ruta) que aún no existe no
    // se descarta en silencio: la lista dice cómo nace y lleva a donde se envía la muestra.
    if (direccion?.modo === "territorial" && !(registro?.campaigns ?? []).some((c) => c.tipo === "territorial")) {
      // M1: con la muestra ya enviada (el tipo territorial está disponible) falta crear la campaña, no volver a enviar.
      const enviada = (registro?.tipos ?? []).some((t) => t.tipo === "territorial" && t.disponible);
      setAviso(enviada
        ? { tono: "ok", texto: "La muestra ya se envió desde Hojas de ruta: falta crear su campaña territorial.", enlace: { href: "/material-campo?panel=nueva-campana", texto: "Crear la campaña", alAbrir: () => setTipoInicial("territorial") } }
        : { tono: "ok", texto: "La campaña territorial nace al enviar la muestra desde Hojas de ruta.", enlace: { href: "/hojas-ruta?seccion=seleccion&panel=salidas", texto: "Ir a Entrega" } });
    }
    const search = searchDeCampanas(location.search, resolucion.reescribir);
    if (search === location.search || search === `?${location.search.replace(/^\?/, "")}`) return;
    navigate({ pathname: location.pathname, search }, { replace: true });
  }, [location.pathname, location.search, navigate, resolucion, direccion?.modo, registro]);

  // "Rendimiento por envío" se ve en Monitoreo (ADR 0169): una dirección guardada llega a su vista de hoy.
  useEffect(() => {
    if (direccion?.panel === PANEL_RENDIMIENTO_LEGADO) navigate(A_MONITOREO_CORREO, { replace: true });
  }, [direccion?.panel, navigate]);

  const vista = resolucion && !resolucion.reescribir ? resolucion.vista : null;
  const abierta = vista?.vista === "campana" ? vista.campana : null;

  // Volver a la lista relee el registro: lo que se hizo dentro de la campaña
  // (sembrar, preparar accesos, entregar) cambia su tarjeta.
  const vistaAnterior = useRef<string | null>(null);
  useEffect(() => {
    const ahora = vista?.vista ?? null;
    if (ahora === "lista" && vistaAnterior.current === "campana") void recargar();
    if (ahora) vistaAnterior.current = ahora;
  }, [recargar, vista?.vista]);

  // Cada exportación registrada sube el avance de su tarjeta sin releer todo.
  useEffect(() => {
    const rec = exportacion?.export_recorded;
    if (rec && correoAbierto) marcarExportacion(idDeCorreo(correoAbierto), rec);
  }, [correoAbierto, exportacion, marcarExportacion]);

  const accionesDe = useCallback((c: CampanaMaterial) => accionesDeCampana(c, {
    fuente: reg.fuente,
    correos: registro?.campaigns.filter((x) => x.tipo === "correo").length ?? 0,
  }), [reg.fuente, registro]);

  /** La campaña sobre la que actúa un panel: la del foco en la lista, la abierta dentro. */
  const objetivo = registro
    ? campanaPorId(registro, direccion?.foco) ?? campanaPorId(registro, direccion?.campana)
    : null;
  const resumenDelObjetivo = objetivo ? correos.find((c) => idDeCorreo(c.campaign_id) === objetivo.id) ?? null : null;

  const abrirPanelSobre = useCallback((panelId: string, campana: CampanaMaterial) => {
    let search = conNivel(location.search, "panel", panelId);
    if (direccion?.campana !== campana.id) search = conNivel(search, "foco", campana.id);
    navigate({ pathname: location.pathname, search }, { replace: true });
  }, [direccion?.campana, location.pathname, location.search, navigate]);

  const cerrarPanel = useCallback(() => {
    let search = conNivel(location.search, "panel", null);
    if (!direccion?.campana) search = conNivel(search, "foco", null);
    navigate({ pathname: location.pathname, search }, { replace: true });
  }, [direccion?.campana, location.pathname, location.search, navigate]);

  const aLaLista = useCallback(() => navigate(RUTA_MATERIAL_CAMPO, { replace: true }), [navigate]);

  // Ítem 12 (recorrido del 2026-11-26): un correo a medio editar sobrevive a Seguimiento, a la lista y a salir del
  // módulo. Abrir OTRA campaña de correo lo descartaría, así que antes de montarla se pregunta.
  const pendiente = useCorreosStore(campanaConBorradorPendiente);
  const correoPedido = vista?.vista === "campana" && vista.modo === "correo" ? refDeCorreo(vista.campana.id) : null;
  const chocaConPendiente = Boolean(pendiente && correoPedido && pendiente !== correoPedido);
  const nombreDelPendiente = chocaConPendiente
    ? correos.find((c) => c.campaign_id === pendiente)?.name ?? "otra campaña"
    : null;
  const guardarPendiente = useCallback(() => guardarBorradorPendiente(onEscrito), [onEscrito]);

  const onAccion = useCallback((accion: IdDeAccion, campana: CampanaMaterial) => {
    setAviso(null);
    if (accion === "renombrar") return abrirPanelSobre(PANEL_RENOMBRAR_CAMPANA.id, campana);
    if (accion === "borrar") return abrirPanelSobre(PANEL_CORREO_CAMPANA_BORRAR.id, campana);
    if (accion === "ver-lote") return navigate(A_MONITOREO_SUPERVISION);
    if (accion === "hermanas") return abrirPanelSobre(PANEL_CORREO_HERMANAS.id, campana);
    if (accion === "duplicar") {
      const resumen = correos.find((c) => idDeCorreo(c.campaign_id) === campana.id);
      if (!resumen) return;
      void campanasAcc.duplicar(resumen).then((out) => setAviso(out.ok
        ? { tono: "ok", texto: "Campaña duplicada. Los destinatarios no se copian: se importan en la copia." }
        : { tono: "error", texto: out.mensaje }));
      return;
    }
    const archivar = accion === "archivar";
    void reg.cambiarAulas(campana.id, { archived: archivar }).then((out) => {
      if (!out.ok) {
        setAviso({ tono: "error", texto: out.mensaje });
        return;
      }
      setAviso({
        tono: "ok",
        texto: archivar
          ? campana.tipo === "territorial"
            ? `"${campana.name}" se archivó: sale de la lista sin tocar la muestra enviada. Se reabre desde "Archivadas".`
            : campana.tipo === "telefonica" || campana.tipo === "supervision"
            ? `"${campana.name}" se archivó: sale de la lista con su configuración intacta. Se reabre desde "Archivadas".`
            : `"${campana.name}" se archivó: sale de la lista sin perder plan, fichas ni traspaso. Se reabre desde "Archivadas".`
          : `"${campana.name}" volvió a la lista.`,
      });
      if (archivar && direccion?.campana === campana.id) aLaLista();
    });
  }, [aLaLista, abrirPanelSobre, campanasAcc, correos, direccion?.campana, navigate, reg]);

  const guardarNombre = useCallback(async (campana: CampanaMaterial, cambio: { name: string; actor: string; platform?: MailPlatform }): Promise<Resultado> => {
    if (campana.tipo === "aulas" || campana.tipo === "territorial" || campana.tipo === "telefonica" || campana.tipo === "supervision") {
      const out = await reg.cambiarAulas(campana.id, { name: cambio.name });
      if (!out.ok) return out;
    } else {
      const ref = refDeCorreo(campana.id);
      if (!ref) return { ok: false, mensaje: "Esa campaña ya no existe en el proyecto." };
      const out = await campanasAcc.renombrar(ref, cambio.name, cambio.actor, cambio.platform);
      if (!out.ok) return out;
      if (out.aviso) setAviso({ tono: "ok", texto: out.aviso });
    }
    cerrarPanel();
    return { ok: true };
  }, [campanasAcc, cerrarPanel, reg]);

  // L16: se aplica lo guardado; con el correo de origen abierto y sin guardar, el diálogo lo dice.
  const origenSinGuardar = useCorreosStore((st) => Boolean(resumenDelObjetivo) && st.campana === resumenDelObjetivo?.campaign_id && hayCambios(st));
  const simularOAplicar = useHermanas(campanasAcc.cargarCampanas, onEscrito);
  const aplicarAHermanas = useCallback(async (origen: string, destinos: string[], partes: ParteHermana[], simular: boolean) => {
    const out = await simularOAplicar(origen, destinos, partes, simular);
    if (out.ok && !simular) {
      const n = out.hermanas.filter((h) => h.cambios.length || h.campos_agregados.length || h.datos_agregados.length).length;
      setAviso({ tono: "ok", texto: `Se aplicó a ${n} ${n === 1 ? "campaña" : "campañas"}. Cada una conserva su trato, su enlace y sus datos.` });
      cerrarPanel();
    }
    return out;
  }, [cerrarPanel, simularOAplicar]);

  const borrarCorreo = useCallback(async (campaignId: string, confirmName: string) => {
    const out = await campanasAcc.borrar(campaignId, confirmName);
    if (!out.ok) return out;
    useCorreosStore.getState().setBorrarPedido(null);
    // El borrador de una campaña borrada no tiene dónde guardarse.
    if (campanaConBorradorPendiente(useCorreosStore.getState()) === campaignId) useCorreosStore.getState().descartarPendiente();
    setAviso({ tono: "ok", texto: "Campaña borrada con su plantilla y sus destinatarios." });
    // Borrar la abierta vuelve a la lista.
    if (direccion?.campana === idDeCorreo(campaignId)) aLaLista();
    else cerrarPanel();
    return out;
  }, [aLaLista, campanasAcc, cerrarPanel, direccion?.campana]);

  const crearAulas = useCallback(async (name: string): Promise<Resultado> => {
    if (reg.fuente !== "registro") {
      // Sin registro en el backend la campaña de aulas nace al abrirla.
      navigate(hrefDeCampana({ id: ID_CAMPANA_AULAS, tipo: "aulas" }));
      return { ok: true };
    }
    const out = await reg.crearAulas(name);
    if (!out.ok) return out;
    navigate(hrefDeCampana(out.campana));
    return { ok: true };
  }, [navigate, reg]);

  const crearTerritorial = useCallback(async (name: string, fase: FaseTerritorial | null): Promise<Resultado> => {
    const out = await reg.crearTerritorial(name, fase);
    if (!out.ok) return out;
    navigate(hrefDeCampana(out.campana));
    return { ok: true };
  }, [navigate, reg]);

  const crearTelefonica = useCallback(async (name: string, ronda?: { publico: string; ronda: number }): Promise<Resultado> => {
    const out = await reg.crearTelefonica(name, ronda);
    if (!out.ok) return out;
    navigate(hrefDeCampana(out.campana));
    return { ok: true };
  }, [navigate, reg]);

  const crearSupervision = useCallback(async (name: string, lote: string): Promise<Resultado> => {
    const out = await reg.crearSupervision(name, lote);
    if (!out.ok) return out;
    navigate(hrefDeCampana(out.campana));
    return { ok: true };
  }, [navigate, reg]);

  const crearCorreo = useCallback(async (input: { name: string; actor: string; origen: string; platform: MailPlatform; ronda?: { publico: string; ronda: number } }): Promise<Resultado> => {
    const out = await campanasAcc.crear({ ...input, name: nombreLibre(input.name, correos) });
    if (!out.ok) return out;
    if (out.aviso) setAviso({ tono: "ok", texto: out.aviso });
    navigate(hrefDeCampana({ id: idDeCorreo(out.campaignId), tipo: "correo" }));
    return { ok: true };
  }, [campanasAcc, correos, navigate]);

  // El asunto de cada correo, por id de campaña: distingue a dos homónimas sin actor (F1).
  const asuntos = useMemo(
    () => Object.fromEntries(correos.map((c) => [idDeCorreo(c.campaign_id), c.subject])),
    [correos],
  );
  const seccionActiva = direccion?.seccion;
  const rotuloDeSeccion = abierta && seccionActiva ? seccionesDelTipo(abierta.tipo).find((s) => s.id === seccionActiva)?.label : undefined;
  // ADR 0161 §3: una etapa también cuenta como cerrada por las secciones de antes que la componían; reabrirla
  // quita su clave y esas, una por una (la respuesta de cada cambio trae la lista al día).
  const etapasCerradas = useMemo(() => (abierta ? etapasCerradasDe(abierta) ?? [] : []), [abierta]);
  const etapaCerrada = Boolean(seccionActiva && etapasCerradas.includes(seccionActiva));
  const cierre = abierta && seccionActiva && rotuloDeSeccion && abierta.tipo !== "correo"
    ? {
      seccion: rotuloDeSeccion,
      cerrada: etapaCerrada,
      ocupado: reg.ocupado,
      onAlternar: () => {
        if (!etapaCerrada) {
          void reg.marcarSeccionCerrada(abierta, seccionActiva, true).then((out) => {
            if (!out.ok) setAviso({ tono: "error", texto: out.mensaje });
          });
          return;
        }
        void (async () => {
          let campana = abierta;
          for (const clave of clavesQueCierran(abierta, seccionActiva)) {
            const out = await reg.marcarSeccionCerrada(campana, clave, false);
            if (!out.ok) {
              setAviso({ tono: "error", texto: out.mensaje });
              return;
            }
            campana = out.campana;
          }
        })();
      },
    }
    : null;
  const cabecera = abierta ? (
    <CabeceraDeCampana
      cierre={cierre}
      campana={abierta}
      acciones={accionesDe(abierta)}
      onAccion={onAccion}
      subtitulo={subtituloDeCampana(abierta, asuntos[abierta.id])}
    />
  ) : null;

  const alImportar = async () => {
    await Promise.all([recargar(), campanasAcc.cargarCampanas()]);
    setVueltaDeImportar((v) => v + 1);
  };

  const dialogosComunes = registro ? (
    <>
      <TraerDeOtroEstudio
        entreCampanas={registro.campaigns.filter((c) => c.tipo === "telefonica" && !c.archived).length > 1}
        onCambio={alImportar}
      />
      <DialogoRenombrarCampana
        panel={renombrar}
        campana={renombrar.abierto ? objetivo : null}
        campanas={registro.campaigns}
        ocupado={reg.ocupado || ocupadoCorreos}
        onGuardar={guardarNombre}
        onCerrar={cerrarPanel}
      />
      <AplicarAHermanas
        panel={hermanas}
        origen={hermanas.abierto ? resumenDelObjetivo : null}
        campanas={correos}
        sinGuardar={origenSinGuardar}
        onAplicar={aplicarAHermanas}
        onCerrar={cerrarPanel}
      />
      <ConfirmarBorrarCampana
        panel={borrar}
        campana={resumenDelObjetivo}
        onBorrar={borrarCorreo}
        onCancelar={cerrarPanel}
      />
    </>
  ) : null;

  if (vista?.vista === "seguimiento") {
    return <SeguimientoShell pestana={vista.pestana} />;
  }

  if (vista?.vista === "campana" && vista.modo === "aulas") {
    return (
      <EtapasCerradas.Provider value={etapasCerradas}>
        <RecopiladoresShell key={vueltaDeImportar} cabecera={cabecera} />
        {dialogosComunes}
      </EtapasCerradas.Provider>
    );
  }

  if (vista?.vista === "campana" && vista.modo === "territorial") {
    return (
      <EtapasCerradas.Provider value={etapasCerradas}>
        <CampanaTerritorialShell key={`${vista.campana.id}/${vueltaDeImportar}`} campana={vista.campana} cabecera={cabecera} />
        {dialogosComunes}
      </EtapasCerradas.Provider>
    );
  }

  if (vista?.vista === "campana" && vista.modo === "telefonica") {
    return (
      <EtapasCerradas.Provider value={etapasCerradas}>
        <CampanaTelefonicaShell key={`${vista.campana.id}/${vueltaDeImportar}`} campana={vista.campana} cabecera={cabecera} />
        {dialogosComunes}
      </EtapasCerradas.Provider>
    );
  }

  if (vista?.vista === "campana" && vista.modo === "correo" && !chocaConPendiente) {
    return (
      <EtapasCerradas.Provider value={etapasCerradas}>
        <CampanaCorreoShell
          campana={vista.campana.id}
          nombre={vista.campana.name}
          cabecera={cabecera}
          campanasAcc={campanasAcc}
          onStateRefresh={onEscrito}
          exportados={exportadosDe(vista.campana)}
          plataforma={vista.campana.estado?.tipo === "correo" ? vista.campana.estado.platform : null}
        />
        {dialogosComunes}
      </EtapasCerradas.Provider>
    );
  }

  return (
    <>
      <ListaDeCampanas
        registro={vista ? registro : null}
        carga={reg.carga}
        error={reg.error}
        fuente={reg.fuente}
        aviso={aviso}
        onCerrarAviso={() => setAviso(null)}
        hrefDe={hrefDeCampana}
        accionesDe={accionesDe}
        onAccion={onAccion}
        onNueva={(tipo) => { setTipoInicial(tipo ?? null); nueva.abrir(); }}
        onFormulariosDeControl={formulariosDeControl.abrir}
        onCalendarioDeEnvios={(registro?.campaigns ?? []).some((c) => c.tipo === "correo" && !c.archived) ? calendarioDeEnvios.abrir : undefined}
        onCanalesPorPublico={modosDelEstudio?.material.proposito === "acreditacion" ? canalesPorPublico.abrir : undefined}
        onTraer={traer.abrir}
        onReintentar={() => { void recargar(false); }}
        asuntos={asuntos}
        ocupado={reg.ocupado}
        onCerrarEtapas={(cierres) => {
          // Una campaña a la vez: cada cierre devuelve la revisión con que se guarda el siguiente.
          void (async () => {
            for (const { campana, etapas } of cierres) {
              const out = await reg.cerrarEtapas(campana, etapas);
              if (!out.ok) return setAviso({ tono: "error", texto: out.mensaje });
            }
          })();
        }}
        hrefSeguimiento={(registro?.campaigns ?? []).some((c) => c.tipo === "correo" && !c.archived)
          ? `${RUTA_MATERIAL_CAMPO}${searchDeCampanas("", { modo: "correo", seccion: SECCION_SEGUIMIENTO })}`
          : null}
      />
      {vista ? (
        <>
          <DialogoNuevaCampana
            panel={nueva}
            tipoInicial={tipoInicial}
            registro={registro}
            fuente={reg.fuente}
            presets={presets}
            miniaturas={miniaturas}
            ocupado={reg.ocupado || ocupadoCorreos}
            onCrearAulas={crearAulas}
            onCrearTerritorial={crearTerritorial}
            onCrearTelefonica={crearTelefonica}
            onCrearSupervision={crearSupervision}
            proposito={modosDelEstudio?.material.proposito ?? null}
            onCrearCorreo={crearCorreo}
            onImportar={(platform, ronda) => {
              setPlataformaImportar(platform);
              setRondaImportar(ronda ?? null);
              navigate({ pathname: location.pathname, search: conNivel(location.search, "panel", PANEL_CORREO_IMPORTAR.id) }, { replace: true });
            }}
          />
          <ImportarDesdeLaLista
            campanasAcc={campanasAcc}
            registradas={registro?.campaigns ?? []}
            plataforma={plataformaImportar}
            ronda={rondaImportar}
            onAbrir={(campaignId, avisoDeCreacion, conIdentidad) => {
              if (avisoDeCreacion) setAviso({ tono: "ok", texto: avisoDeCreacion });
              const apertura = direccionDeApertura({ id: idDeCorreo(campaignId), tipo: "correo" });
              navigate(`${RUTA_MATERIAL_CAMPO}${searchDeCampanas("", conIdentidad ? { ...apertura, panel: PANEL_CORREO_IDENTIDAD.id } : apertura)}`);
            }}
          />
          {dialogosComunes}
          <DialogoFormulariosDeControl />
          <DialogoCanalesPorPublico onGuardado={() => { void recargar(); }} />
          <DialogoCalendarioDeEnvios />
          <DialogoBorradorSinGuardar
            campana={nombreDelPendiente}
            onGuardar={guardarPendiente}
            onDescartar={() => useCorreosStore.getState().descartarPendiente()}
            onCancelar={aLaLista}
          />
        </>
      ) : null}
    </>
  );
}

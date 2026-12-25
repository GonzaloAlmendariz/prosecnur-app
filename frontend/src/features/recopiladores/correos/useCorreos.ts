import { useCallback, useEffect, useRef, useState } from "react";

import {
  MailApiError,
  apiMailExport,
  apiMailImageUpload,
  apiMailPresets,
  apiMailPreview,
  apiMailRecipients,
  apiMailRecipientsDelete,
  apiMailRecipientsImport,
  apiMailRecipientsMapping,
  apiMailRecipientsRestaurar,
  apiMailReview,
  apiMailTemplate,
  apiMailTemplatePut,
  type MailExportPayload,
  type MailExportScope,
  type MailRecipients,
  type MailRecipientsMappingPut,
  type MailTemplate,
} from "../../../api/materialMail";
import { apiUsarListaDeLaRonda } from "../../../api/mailRonda";
import { mensajeDeError } from "../../../components/errorPresentation";
import { errorLegible, type ErrorLegible } from "../../../components/entregables/generacionModelo";
import { avisarConDeshacer } from "../../../components/avisoConDeshacer";
import { registerPendingFlush } from "../../../lib/pendingFlushRegistry";
import { camposNoDeclarados } from "./camposDeclarados";
import { useContactosStore } from "./contactos/store";
import { useListaDelCorreo } from "./listaDelCorreo";
import { conDestinatarios, conPlantillaGuardada } from "./modeloCampanas";
import { huellaDeEdicion, mensajeDeCambioDeLista } from "./modeloCorreo";
import { enviosParaGuardar, huellaDeEnvios, rotuloDeEnvio } from "./modeloEnvios";
import { NOTA_DEL_PROYECTO, envioElegido, hayCambios, hayQueGuardar, useCorreosStore, type EstadoCorreos } from "./store";

const GUARDADA_INVALIDA = "E_COLLECTION_MAIL_TEMPLATE_STORED_INVALID";

/** Espera sin cambios antes del guardado automático: la misma que el editor de PPT (`useGraficosAutosave`). */
export const ESPERA_AUTOGUARDADO_MS = 2000;

/** ¿El aviso es de un guardado anterior (su error o su nota)? El guardado automático solo reemplaza esos. */
function esAvisoDeGuardado(aviso: EstadoCorreos["aviso"]): boolean {
  if (!aviso) return false;
  return aviso.texto === NOTA_DEL_PROYECTO || (aviso.tono === "error" && /guardar|guardó/.test(aviso.texto));
}

/** Lo que identifica un borrador para el guardado automático: si falló, no se reintenta hasta que cambie. */
export function claveDeBorrador(st: Pick<EstadoCorreos, "campana" | "borrador" | "envios">): string {
  return `${st.campana ?? ""}|${huellaDeEdicion(st.borrador)}|${huellaDeEnvios(st.envios)}`;
}

/** Exportar exige la revisión que la vista leyó; sin ella no se sabe qué se exporta. */
export const AVISO_SIN_REVISION = "No se sabe qué versión del correo está guardada. Vuelve a cargar el correo antes de exportar.";

/** Textos propios para los rechazos del import que la persona sí puede corregir. */
const AVISO_DE_IMPORTACION: Record<string, string> = {
  E_COLLECTION_MAIL_PLATFORM: "Esta campaña sale por SurveyMonkey: los contactos se cargan en su recopilador, no aquí.",
  E_COLLECTION_MAIL_RECIPIENTS_NO_HEADER: "La primera fila parece un destinatario; agrega una fila de encabezados.",
  E_COLLECTION_MAIL_RECIPIENTS_ENCODING: 'No se reconoce la codificación del archivo. Guárdalo como "CSV UTF-8" o como XLSX.',
};

/** Por qué no se aceptó una imagen (`details.reason` de E_COLLECTION_MAIL_IMAGE_INVALID). */
const AVISO_DE_IMAGEN: Record<string, string> = {
  format: "La imagen tiene que ser PNG o JPEG.",
  too_large: "La imagen es demasiado grande para reducirla aquí: exporta una versión de hasta 1.200 px de ancho y vuelve a subirla.",
  unreadable: "No se pudo leer la imagen: vuelve a exportarla como PNG o JPEG.",
  width: "La imagen tiene que medir al menos 40 px de ancho.",
  name: "El nombre de la imagen no sirve como archivo para Mailchimp: usa letras, números y guiones.",
};

/** El aviso de una subida de imagen rechazada, con el motivo en la voz de la vista. */
export function avisoDeImagen(cause: unknown): string {
  if (cause instanceof MailApiError && cause.code === "E_COLLECTION_MAIL_IMAGE_INVALID") {
    return AVISO_DE_IMAGEN[cause.reason] ?? "La imagen no cumple lo que pide el correo (PNG o JPEG, de al menos 40 px de ancho).";
  }
  return mensajeDe(cause, "No se pudo subir la imagen.");
}

/** El aviso de un import rechazado; el motivo interno nunca llega a la vista. */
export function avisoDeImportacion(cause: unknown): string {
  if (cause instanceof MailApiError && AVISO_DE_IMPORTACION[cause.code]) return AVISO_DE_IMPORTACION[cause.code];
  return mensajeDe(cause, "No se pudo leer la lista de destinatarios.");
}
const AVISO_GUARDADA_INVALIDA = "La plantilla guardada en el proyecto no es válida. Corrige lo marcado y guarda el correo para reemplazarla.";

const BLOQUEO_DE_REVISION = "E_COLLECTION_MAIL_REVIEW_BLOCKING";

/** Exportar falló porque la revisión tiene puntos que corregir: hay que ir a verla. */
export function esBloqueoDeRevision(cause: unknown): boolean {
  return cause instanceof MailApiError && cause.code === BLOQUEO_DE_REVISION;
}

/** Lo que exportar no pudo hacer, dicho en la voz de la vista, para el contenedor del entregable. */
const CAUSA_DE_EXPORTACION: Record<string, string> = {
  [BLOQUEO_DE_REVISION]: "La revisión tiene puntos por corregir antes de exportar.",
  E_COLLECTION_MAIL_EXPORT_TOO_LARGE: "El paquete supera 5 MB: revisa el peso de las imágenes.",
  E_COLLECTION_STATE_STALE: "Otro cambio del módulo se guardó antes. Vuelve a cargar el correo.",
  [GUARDADA_INVALIDA]: AVISO_GUARDADA_INVALIDA,
};

export function causaDeExportacion(cause: unknown): ErrorLegible {
  if (cause instanceof MailApiError && CAUSA_DE_EXPORTACION[cause.code]) {
    return { causa: CAUSA_DE_EXPORTACION[cause.code], codigo: cause.code };
  }
  return errorLegible(cause);
}

function mensajeDe(cause: unknown, fallback: string): string {
  if (cause instanceof MailApiError && cause.code === GUARDADA_INVALIDA) return AVISO_GUARDADA_INVALIDA;
  return mensajeDeError(cause, fallback);
}

/**
 * El pedido del HTML que se pega en la plataforma: `mode: "export"` (las
 * etiquetas reales del dialecto de la campaña), sobre el borrador y con el
 * envío que se mira. Nunca la vista previa, que resuelve los campos.
 */
const CLAVE_NOTA_DEL_PROYECTO = "pulso.correos.nota-del-proyecto";

/** La nota del .pulso se dice una vez por sesión del navegador, no en cada guardado. */
function primeraVezQueSeGuarda(): boolean {
  try {
    if (typeof sessionStorage === "undefined") return true;
    if (sessionStorage.getItem(CLAVE_NOTA_DEL_PROYECTO)) return false;
    sessionStorage.setItem(CLAVE_NOTA_DEL_PROYECTO, "1");
    return true;
  } catch {
    return true;
  }
}

export function pedidoDelHtmlDeLaPlataforma(
  st: Pick<EstadoCorreos, "borrador" | "campana" | "envios" | "envio">,
): Parameters<typeof apiMailPreview>[0] | null {
  if (!st.borrador || !st.campana) return null;
  return { mode: "export", template: st.borrador, campaign_id: st.campana, envio: { send: envioElegido(st) } };
}

const ESPERA_VISTA_MS = 280;

/** `blob:` para mostrar el PNG recién subido; `null` donde no hay `URL.createObjectURL`. */
function urlLocalDe(file: File): string | null {
  return typeof URL !== "undefined" && typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : null;
}
const ESPERA_REVISION_MS = 650;

/**
 * Carga, vista previa, revisión y acciones del editor de correos.
 *
 * La vista previa y la revisión se piden sobre el BORRADOR (el backend acepta
 * una plantilla sin guardar), con una espera corta para no llamar en cada
 * tecla. Exportar trabaja sobre la plantilla GUARDADA: si hay cambios, se
 * guardan antes.
 *
 * Todo trabaja sobre la campaña del store (`campana`, la que elige el foco):
 * cada llamada lleva su `campaign_id`. Cambiar de campaña lo hace quien la
 * elige (`reiniciarCampana`); aquí sólo se vuelve a cargar.
 *
 * `onEscrito` avisa al shell de cada escritura del estado (guardar): su
 * revisión quedó vieja y otras secciones darían 409 (H-f).
 */
export function useCorreos(opciones: { onEscrito?: () => void } = {}) {
  const s = useCorreosStore;
  const campana = useCorreosStore((st) => st.campana);
  const onEscrito = useRef(opciones.onEscrito);
  onEscrito.current = opciones.onEscrito;
  const borrador = useCorreosStore((st) => st.borrador);
  const persona = useCorreosStore((st) => st.persona);
  const ejemplo = useCorreosStore((st) => st.ejemplo);
  const carga = useCorreosStore((st) => st.carga);
  const destinatariosHuella = useCorreosStore((st) => (st.destinatarios
    ? `${st.destinatarios.imported_at ?? ""}|${JSON.stringify(st.destinatarios.mapping)}`
    : ""));
  const refresco = useCorreosStore((st) => st.refresco);
  // El envío que se mira entra a la vista previa y a la revisión como borrador:
  // su asunto o su apertura se ven antes de guardar.
  const huellaDelEnvio = useCorreosStore((st) => huellaDeEnvios([envioElegido(st)]));
  const plataforma = useCorreosStore((st) => st.plataforma);
  const huella = huellaDeEdicion(borrador);
  const turnoVista = useRef(0);
  const turnoRevision = useRef(0);
  const vivo = useRef(true);
  const enVuelo = useRef<Promise<boolean> | null>(null);
  // El borrador cuyo guardado automático falló (bloques o envíos por corregir): no se reintenta solo.
  const [falloAutomatico, setFalloAutomatico] = useState<string | null>(null);
  const clave = useCorreosStore(claveDeBorrador);
  const conCambios = useCorreosStore(hayCambios);
  const ocupado = useCorreosStore((st) => st.ocupado);
  const conRevision = useCorreosStore((st) => st.stateRevision !== null);

  useEffect(() => {
    vivo.current = true;
    return () => { vivo.current = false; };
  }, []);

  /** ¿La respuesta es todavía de la campaña que se mira? */
  const vigente = useCallback((id: string) => vivo.current && s.getState().campana === id, [s]);

  const cargar = useCallback(async () => {
    const id = s.getState().campana;
    if (!id) return;
    s.getState().cargaInicio();
    try {
      const conocidos = s.getState().presets;
      const [presets, plantilla, destinatarios] = await Promise.all([
        conocidos.length ? Promise.resolve(null) : apiMailPresets(),
        apiMailTemplate(id),
        apiMailRecipients(id),
      ]);
      if (!vigente(id)) return;
      s.getState().cargaLista({ presets: presets?.presets ?? conocidos, plantilla, destinatarios });
      s.getState().setCampanas((lista) => conDestinatarios(lista, id, destinatarios.loaded));
      if (plantilla.stored_problems.length) s.getState().setAviso({ tono: "error", texto: AVISO_GUARDADA_INVALIDA });
    } catch (cause) {
      if (vigente(id)) s.getState().cargaError(mensajeDe(cause, "No se pudo leer el correo."));
    }
  }, [s, vigente]);

  // Cada campaña se carga al elegirla; el store ya olvidó la anterior. Al volver a montar el editor (se regresa de
  // Seguimiento) se relee la misma campaña: `cargaLista` refresca lo guardado y deja el borrador con cambios.
  useEffect(() => {
    if (campana) void cargar();
  }, [campana, cargar]);

  // Vista previa del borrador, para la persona elegida.
  useEffect(() => {
    if (carga !== "lista") return;
    const template = s.getState().borrador;
    if (!template) return;
    const turno = ++turnoVista.current;
    // N5: con un campo que la campaña no declara el backend responde 422; la
    // vista se queda con la última buena y el lienzo lo dice.
    if (camposNoDeclarados(template, envioElegido(s.getState())).length) {
      s.getState().vistaPreviaRetenida();
      return;
    }
    const timer = window.setTimeout(() => {
      s.getState().vistaPreviaInicio();
      const envio = envioElegido(s.getState());
      apiMailPreview({ mode: "preview", recipient_index: persona, ejemplo: persona ? null : ejemplo, template, campaign_id: s.getState().campana, envio: { send: envio } }).then(
        (preview) => { if (vivo.current && turno === turnoVista.current) s.getState().vistaPreviaLista(preview); },
        (cause: unknown) => {
          if (!vivo.current || turno !== turnoVista.current) return;
          if (cause instanceof MailApiError && cause.code === "E_COLLECTION_MAIL_RECIPIENT_INDEX") {
            s.getState().setPersona(null);
            return;
          }
          const problemas = cause instanceof MailApiError && cause.problems.length ? cause.problems : undefined;
          s.getState().vistaPreviaFallo(mensajeDe(cause, "No se pudo armar la vista previa."), problemas);
        },
      );
    }, ESPERA_VISTA_MS);
    return () => window.clearTimeout(timer);
  }, [campana, carga, ejemplo, huella, huellaDelEnvio, persona, plataforma, refresco, s]);

  // Revisión del borrador: también depende de la lista de destinatarios.
  const revisar = useCallback(async (template: MailTemplate | null) => {
    const turno = ++turnoRevision.current;
    s.getState().revisionInicio();
    try {
      const st = s.getState();
      const review = await apiMailReview({ template, campaign_id: st.campana, envio: { send: envioElegido(st) } });
      if (vivo.current && turno === turnoRevision.current) s.getState().revisionLista(review);
    } catch (cause) {
      // Un borrador inválido no se puede revisar: sus problemas ya los pinta la
      // vista previa junto a cada bloque. La revisión anterior queda a la vista.
      if (vivo.current && turno === turnoRevision.current) s.getState().revisionLista(null);
      if (!(cause instanceof MailApiError && cause.problems.length) && vivo.current) {
        s.getState().setAviso({ tono: "error", texto: mensajeDe(cause, "No se pudo revisar el correo.") });
      }
    }
  }, [s]);

  useEffect(() => {
    if (carga !== "lista") return;
    const template = s.getState().borrador;
    if (!template) return;
    // La revisión tampoco se pide con un campo no declarado: queda la anterior.
    if (camposNoDeclarados(template, envioElegido(s.getState())).length) return;
    const timer = window.setTimeout(() => { void revisar(template); }, ESPERA_REVISION_MS);
    return () => window.clearTimeout(timer);
  }, [campana, carga, huella, huellaDelEnvio, plataforma, destinatariosHuella, refresco, revisar, s]);

  /**
   * Guarda el borrador. Devuelve `false` si no se pudo. Un guardado espera al que está en vuelo: dos PUT con la
   * misma revisión chocarían (409). El automático no llena el aviso con bloques por corregir mientras se escribe:
   * los marca en la lista y la barra ofrece "Guardar", que sí dice la causa.
   */
  const guardar = useCallback(async ({ automatico = false }: { automatico?: boolean } = {}): Promise<boolean> => {
    while (enVuelo.current) await enVuelo.current.catch(() => false);
    const operacion = guardarAhora(automatico);
    enVuelo.current = operacion;
    try {
      return await operacion;
    } finally {
      if (enVuelo.current === operacion) enVuelo.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s, vigente]);

  async function guardarAhora(automatico: boolean): Promise<boolean> {
    const st = s.getState();
    const id = st.campana;
    if (!id || !st.borrador || st.stateRevision === null) return false;
    if (!hayQueGuardar(st) && !st.builtin) return true;
    st.setOcupado("guardando");
    // El automático no borra un aviso ajeno al guardado (una imagen rechazada, por ejemplo).
    if (!automatico || esAvisoDeGuardado(st.aviso)) st.setAviso(null);
    // Plantilla y envíos viajan juntos: una sola subida de revisión (E1k).
    const enviados = st.envios;
    const enviada = st.borrador;
    const plantillaCambio = huellaDeEdicion(st.borrador) !== huellaDeEdicion(st.guardada);
    try {
      const payload = await apiMailTemplatePut({
        template: st.borrador,
        expected_revision: st.stateRevision,
        campaign_id: id,
        sends: enviosParaGuardar(enviados),
        import_id: plantillaCambio ? st.importPendiente : null,
      });
      // La revisión nueva vale para todo el estado, aunque ya se mire otra campaña.
      s.getState().anotarRevision(payload.state_revision);
      if (!payload.noop) onEscrito.current?.();
      if (!vigente(id)) return true;
      s.getState().guardado(payload, enviados, enviada);
      s.getState().setCampanas((lista) => conPlantillaGuardada(lista, id, payload.template, payload.sends));
      const fechas = payload.send_warnings.map((w) => w.detail).join(" ");
      // F6: el estado lo dice la barra («Guardado»); aquí sólo lo que la barra no
      // dice: un aviso de fechas, o —la primera vez— por qué el proyecto sigue
      // «sin guardar» (el .pulso se guarda aparte).
      const avisoActual = s.getState().aviso;
      s.getState().setAviso(fechas
        ? { tono: "info", texto: fechas }
        : !payload.noop && primeraVezQueSeGuarda()
          ? { tono: "info", texto: NOTA_DEL_PROYECTO }
          : automatico && avisoActual && !esAvisoDeGuardado(avisoActual) ? avisoActual
          : null);
      return true;
    } catch (cause) {
      if (!vivo.current) return false;
      if (cause instanceof MailApiError && cause.code === "E_COLLECTION_MAIL_SEND_INVALID") {
        const detalle = cause.problems.map((p) => p.detail).filter(Boolean).join(" ");
        if (!automatico) s.getState().setAviso({ tono: "error", texto: `Hay envíos por corregir antes de guardar.${detalle ? ` ${detalle}` : ""}` });
      } else if (cause instanceof MailApiError && cause.problems.length) {
        s.getState().setProblemas(cause.problems);
        if (!automatico) s.getState().setAviso({ tono: "error", texto: "Hay bloques por corregir antes de guardar: están marcados en la lista." });
      } else if (cause instanceof MailApiError && cause.code === "E_COLLECTION_STATE_STALE") {
        s.getState().setAviso({ tono: "error", texto: "Otro cambio del módulo se guardó antes. Vuelve a cargar el correo para no pisarlo." });
      } else {
        s.getState().setAviso({ tono: "error", texto: mensajeDe(cause, "No se pudo guardar el correo.") });
      }
      return false;
    } finally {
      if (vivo.current) s.getState().setOcupado(null);
    }
  }

  // Guardado automático, como el editor de PPT: tras dos segundos sin cambios. Lo definitivo (el archivo .pulso)
  // es Ctrl+S o Cmd+S, que guarda el proyecto y antes vacía este guardado pendiente.
  useEffect(() => {
    if (!campana || carga !== "lista" || !conCambios || ocupado || !conRevision) return;
    if (falloAutomatico === clave) return;
    const timer = window.setTimeout(() => {
      const intento = claveDeBorrador(s.getState());
      void guardar({ automatico: true }).then((ok) => {
        if (vivo.current) setFalloAutomatico(ok ? null : intento);
      });
    }, ESPERA_AUTOGUARDADO_MS);
    return () => window.clearTimeout(timer);
  }, [campana, carga, clave, conCambios, conRevision, falloAutomatico, guardar, ocupado, s]);

  // Guardar el proyecto (Ctrl+S o Cmd+S, o desde su nombre) no espera los dos segundos: guarda el correo antes.
  useEffect(() => registerPendingFlush(async () => {
    if (hayCambios(s.getState())) await guardar();
  }), [guardar, s]);

  /**
   * Exporta el envío que se mira (lo GUARDADO: si hay cambios, se guardan antes) y devuelve el paquete. Si no
   * se puede, lanza: la causa la dice el contenedor del entregable (`causaDeExportacion`); si la revisión
   * bloquea, además la relee para que la pestaña Revisión muestre los puntos.
   */
  const exportar = useCallback(async (scope: MailExportScope = "completo"): Promise<MailExportPayload> => {
    if (hayQueGuardar(s.getState())) {
      const ok = await guardar();
      if (!ok) throw new Error("No se pudo guardar el correo antes de exportarlo.");
    }
    const st = s.getState();
    // El backend exige la revisión que esta vista vio: sin ella no se exporta.
    const revision = st.stateRevision;
    if (revision === null) throw new Error(AVISO_SIN_REVISION);
    st.setOcupado(scope === "plantilla" ? "exportando-plantilla" : "exportando");
    // La nota del .pulso que dejó el guardado previo se queda (F6); el resto se limpia.
    if (st.aviso?.texto !== NOTA_DEL_PROYECTO) st.setAviso(null);
    st.setExportacion(null);
    try {
      // Tras guardar, el envío elegido ya tiene su id del servidor.
      const payload = await apiMailExport({ expected_revision: revision, campaign_id: st.campana, scope, send_id: st.envio });
      if (vivo.current) s.getState().setExportacion(payload);
      return payload;
    } catch (cause) {
      if (vivo.current && esBloqueoDeRevision(cause)) void revisar(null);
      throw cause;
    } finally {
      if (vivo.current) s.getState().setOcupado(null);
    }
  }, [guardar, revisar, s]);

  /**
   * El HTML del envío que se mira, tal como se pega en la plataforma
   * (`mode: "export"`, con sus etiquetas), no el de la vista previa. Se arma
   * sobre el borrador: es lo que la persona está viendo.
   */
  const htmlParaLaPlataforma = useCallback(async (): Promise<string | null> => {
    const pedido = pedidoDelHtmlDeLaPlataforma(s.getState());
    if (!pedido) return null;
    try {
      const preview = await apiMailPreview(pedido);
      return preview.html;
    } catch (cause) {
      if (vivo.current) {
        const envio = envioElegido(s.getState());
        s.getState().setAviso({ tono: "error", texto: mensajeDe(cause, `No se pudo armar el HTML de ${rotuloDeEnvio(envio)}.`) });
      }
      return null;
    }
  }, [s]);

  const recibirLista = useCallback((id: string | null, destinatarios: MailRecipients) => {
    if (!id || !vigente(id)) return;
    s.getState().setDestinatarios(destinatarios);
    s.getState().setCampanas((lista) => conDestinatarios(lista, id, destinatarios.loaded));
  }, [s, vigente]);
  // Cambiar u olvidar la lista se lleva los enlaces personales y quién respondió: se avisa con "Deshacer".
  const avisarCambioDeLista = useCallback((mensaje: string, id: string | null) => {
    avisarConDeshacer(mensaje, async () => {
      recibirLista(id, await apiMailRecipientsRestaurar(id));
      useContactosStore.getState().refrescar();
    });
  }, [recibirLista]);
  const traerLista = useCallback(async (leer: (id: string | null) => Promise<MailRecipients>, falla: (cause: unknown) => string): Promise<MailRecipients | null> => {
    // El mapeo adivinado lee los campos de la plantilla GUARDADA.
    if (hayQueGuardar(s.getState()) && !(await guardar())) return null;
    s.getState().setOcupado("importando");
    s.getState().setAviso(null);
    try {
      const id = s.getState().campana;
      const destinatarios = await leer(id);
      recibirLista(id, destinatarios);
      const cambio = mensajeDeCambioDeLista(destinatarios.archivo?.cambios ?? null);
      if (cambio) avisarCambioDeLista(cambio, id);
      return destinatarios;
    } catch (cause) {
      if (vivo.current) s.getState().setAviso({ tono: "error", texto: falla(cause) });
      return null;
    } finally {
      if (vivo.current) s.getState().setOcupado(null);
    }
  }, [avisarCambioDeLista, guardar, recibirLista, s]);
  const importar = useCallback(async (file: File, hoja?: string | null) => {
    const leida = await traerLista((id) => apiMailRecipientsImport(file, null, id, hoja), avisoDeImportacion);
    if (leida) useListaDelCorreo.getState().setArchivo({ file, importedAt: leida.imported_at });
  }, [traerLista]);
  const usarRonda = useCallback(async () => {
    await traerLista((id) => apiUsarListaDeLaRonda(id ?? ""), (cause) => mensajeDe(cause, "No se pudo armar la lista de la ronda."));
  }, [traerLista]);

  const releer = useCallback(async () => {
    const id = s.getState().campana;
    if (!id) return;
    try {
      recibirLista(id, await apiMailRecipients(id));
    } catch (cause) {
      if (vigente(id)) s.getState().setAviso({ tono: "error", texto: mensajeDe(cause, "No se pudo leer la lista de destinatarios.") });
    }
  }, [recibirLista, s, vigente]);

  const mapear = useCallback(async (mapping: MailRecipientsMappingPut) => {
    // Un campo nuevo sólo se puede mapear cuando la plantilla que lo declara está guardada.
    if (hayQueGuardar(s.getState()) && !(await guardar())) return;
    s.getState().setOcupado("mapeando");
    try {
      const id = s.getState().campana;
      const destinatarios = await apiMailRecipientsMapping(mapping, id);
      if (id && vigente(id)) s.getState().setDestinatarios(destinatarios);
    } catch (cause) {
      if (vivo.current) s.getState().setAviso({ tono: "error", texto: mensajeDe(cause, "No se pudo cambiar la columna.") });
    } finally {
      if (vivo.current) s.getState().setOcupado(null);
    }
  }, [guardar, s, vigente]);

  const olvidar = useCallback(async () => {
    s.getState().setOcupado("olvidando");
    try {
      const id = s.getState().campana;
      recibirLista(id, await apiMailRecipientsDelete(id));
      avisarCambioDeLista("Lista olvidada", id);
    } catch (cause) {
      if (vivo.current) s.getState().setAviso({ tono: "error", texto: mensajeDe(cause, "No se pudo olvidar la lista.") });
    } finally {
      if (vivo.current) s.getState().setOcupado(null);
    }
  }, [avisarCambioDeLista, recibirLista, s]);

  /**
   * Sube el PNG de una imagen de la cabecera con su mismo id.
   *
   * El backend resuelve cada imagen por el slug del nombre del archivo y se
   * queda con el MÁS RECIENTE: volver a subir `logo-cliente` reemplaza al
   * anterior sin tocar la plantilla. La vista local se recuerda con un
   * `blob:` que el store revoca al reemplazarlo o al salir de la vista; si la
   * vista ya no existe cuando termina la subida, no se crea ninguno.
   */
  const subirImagen = useCallback(async (id: string, file: File) => {
    const st = s.getState();
    if (!st.borrador) return;
    st.setOcupado("subiendo");
    st.setAviso(null);
    try {
      const subida = await apiMailImageUpload(file, id);
      if (!vivo.current) return;
      s.getState().recordarReduccion(id, subida.reduccion);
      const local = urlLocalDe(file);
      if (local) s.getState().recordarImagen(id, local);
      else s.getState().refrescar();
    } catch (cause) {
      if (vivo.current) s.getState().setAviso({ tono: "error", texto: avisoDeImagen(cause) });
    } finally {
      if (vivo.current) s.getState().setOcupado(null);
    }
  }, [s]);

  const guardarAMano = useCallback(async () => {
    const ok = await guardar();
    if (ok && vivo.current) setFalloAutomatico(null);
    return ok;
  }, [guardar]);

  return {
    cargar, guardar: guardarAMano, exportar, htmlParaLaPlataforma, revisar, importar, usarRonda, mapear, olvidar, releer, subirImagen,
    /** El guardado automático de este borrador falló: la barra ofrece "Guardar" para ver la causa. */
    autoguardadoFallido: falloAutomatico !== null && falloAutomatico === clave,
  };
}

export type AccionesDeCorreos = ReturnType<typeof useCorreos>;

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  apiConnectionCheck,
  apiConnectionGoogleSheetsConnect,
  apiConnectionProfileDelete,
  apiConnectionProfileSave,
  apiConnectionProfileSetDefault,
  apiConnectionTokenClear,
  apiConnectionTokenSave,
  apiConnectionsList,
  apiPath,
  type ConnectionProfileState,
  type ConnectionProvider,
  type ConnectionTokenState,
} from "../../api/client";
import { Alert } from "../../components/Alert";
import { BotonCerrar } from "../../components/BotonCerrar";
import { GlidingTabList } from "../../components/GlidingTabList";
import { Panel } from "../../components/Panel";
import { useFocoDeVuelta } from "../../components/useFocoDeVuelta";
import { PULSO_HF_DEFAULT_NAMESPACE, PULSO_HF_DEFAULT_TOKEN_ALIAS } from "../../lib/huggingFace";
import { BookText, FolderLock, Info, KeyRound, Monitor, ScrollText, type LucideIcon } from "../../vendor/lucide-react";
import { ConexionCloudflare } from "./ConexionCloudflare";
import type { ReleaseNote } from "./releaseNotes";
import { NOMBRE_DE_SECCION, type SettingsTab, type TarjetaDeConfiguracion } from "./seccionesConfiguracion";
import { SeccionAcercaDe } from "./ajustes/SeccionAcercaDe";
import { SeccionVocabulario } from "./ajustes/SeccionVocabulario";
import { SeccionNovedades } from "./ajustes/SeccionNovedades";
import { SeccionPantalla } from "./ajustes/SeccionPantalla";
import { SeccionProyecto } from "./ajustes/SeccionProyecto";
import { useProteccionDiseno } from "../proteccionDiseno/store";
import { porcentajeDeTamano, useTamanoInterfaz } from "./ajustes/tamanoInterfaz";
import {
  KOBO_SERVIDOR_GLOBAL,
  mensajeDeLaPrueba,
  nombreDeServidorKobo,
  PROVEEDORES,
  servidorKoboDeLaConexion,
  TarjetaDeConexion,
  type VerificacionCredencial,
} from "./ajustes/TarjetaDeConexion";
import { esEspacioValido, TarjetaHuggingFace, type HfBusyState, type HfMessage, type HfSettingsState } from "./ajustes/TarjetaHuggingFace";
import "./ajustes/ajustes.css";

// Ajustes de Prosecnur (`?panel=configuracion`): cuentas conectadas, pantalla, novedades y acerca de.
// Las secciones conservan sus ids de enlace (`foco=connections|appearance|notes|credits`) para no romper los
// enlaces que ya existen desde Carga y Publicación; lo que ve la persona es su nombre nuevo.

type GlobalSettingsDialogProps = {
  open: boolean;
  notes: ReleaseNote[];
  pulsoName: string;
  onClose: () => void;
  /** Sección con la que abre; sin ella, Cuentas conectadas. */
  seccionInicial?: SettingsTab | null;
  /** Tarjeta de Cuentas a la que llega: la deja a la vista, abierta y con el foco (Publicación, "Abrir Cuentas conectadas"). */
  tarjetaInicial?: TarjetaDeConfiguracion | null;
};

/** Cuentas por tarea: qué quiere hacer la persona, no qué servicio es. */
const GRUPOS_DE_CUENTAS: Array<{ id: string; titulo: string; ayuda: string; proveedores: ConnectionProvider[]; publicar?: boolean }> = [
  { id: "datos", titulo: "Traer formularios y respuestas", ayuda: "Las plataformas desde donde llegan los cuestionarios y las bases.", proveedores: ["surveymonkey", "kobo"] },
  { id: "hojas", titulo: "Hojas de cálculo compartidas", ayuda: "Para leer y publicar las hojas de Monitoreo y Material de campo.", proveedores: ["google_sheets"] },
  { id: "correo", titulo: "Envío de correos", ayuda: "Para las campañas de correo de Material de campo.", proveedores: ["mailchimp"] },
  { id: "publicar", titulo: "Publicar tableros en la web", ayuda: "Para compartir los tableros de Presentaciones con un enlace.", proveedores: [], publicar: true },
];

const EMPTY_HF_SETTINGS: HfSettingsState = {
  hf_username: "",
  default_namespace: "",
  token_configured: false,
  encryption_available: true,
  saved_tokens: [],
  recent_destinations: [],
};

const PROVIDERS_LIST: ConnectionProvider[] = ["surveymonkey", "kobo", "google_sheets", "mailchimp"];

const EMPTY_CONNECTIONS: Record<ConnectionProvider, ConnectionTokenState> = {
  surveymonkey: {
    ok: true,
    provider: "surveymonkey",
    label: "SurveyMonkey",
    has_token: false,
    masked_token: "",
    persisted: false,
    ephemeral: false,
    active_profile_id: "",
    active_profile_alias: "",
    active_profile_base_url: "",
    active_profile_server_label: "",
    profile_count: 0,
    profiles: [],
  },
  kobo: {
    ok: true,
    provider: "kobo",
    label: "KoboToolbox",
    has_token: false,
    masked_token: "",
    persisted: false,
    ephemeral: false,
    active_profile_id: "",
    active_profile_alias: "",
    active_profile_base_url: "",
    active_profile_server_label: "",
    profile_count: 0,
    profiles: [],
  },
  mailchimp: {
    ok: true,
    provider: "mailchimp",
    label: "Mailchimp",
    has_token: false,
    masked_token: "",
    persisted: false,
    ephemeral: false,
    active_profile_id: "",
    active_profile_alias: "",
    active_profile_base_url: "",
    active_profile_server_label: "",
    profile_count: 0,
    profiles: [],
  },
  google_sheets: {
    ok: true,
    provider: "google_sheets",
    label: "Google Sheets",
    has_token: false,
    masked_token: "",
    persisted: false,
    ephemeral: false,
    active_profile_id: "",
    active_profile_alias: "",
    active_profile_base_url: "",
    active_profile_server_label: "",
    profile_count: 0,
    profiles: [],
  },
};

function formatDate(iso: string): string {
  try {
    return new Date(iso + "T00:00:00").toLocaleDateString("es-PE", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}


function normalizeConnections(items: ConnectionTokenState[]): Record<ConnectionProvider, ConnectionTokenState> {
  const next = { ...EMPTY_CONNECTIONS };
  for (const item of items) {
    next[item.provider] = { ...next[item.provider], ...item };
  }
  return next;
}

/** Acepta la clave sola o el JSON que algunas plataformas descargan con ella. */
function parseTokenInput(value: string): string {
  const text = value.trim();
  if (!text.startsWith("{")) return text;
  try {
    const parsed = JSON.parse(text) as { token?: unknown; api_key?: unknown; key?: unknown };
    return String(parsed.token ?? parsed.api_key ?? parsed.key ?? text).trim();
  } catch {
    return text;
  }
}

/** Tope de la salida si animationend no llega: la animación dura 200 ms (home-v2.css). */
const SALIDA_RESPALDO_MS = 320;

export function GlobalSettingsDialog({ open, notes, pulsoName, onClose, seccionInicial, tarjetaInicial = null }: GlobalSettingsDialogProps) {
  const dialogoRef = useRef<HTMLElement | null>(null);
  const [activeTab, setActiveTab] = useState<SettingsTab>("connections");
  const { estado: proteccion } = useProteccionDiseno();
  const [connections, setConnections] = useState<Record<ConnectionProvider, ConnectionTokenState>>(EMPTY_CONNECTIONS);
  const [hfSettings, setHfSettings] = useState<HfSettingsState>(EMPTY_HF_SETTINGS);
  const [hfUsername, setHfUsername] = useState("");
  const [hfDefaultNamespace, setHfDefaultNamespace] = useState("");
  const [hfToken, setHfToken] = useState("");
  const [hfTokenName, setHfTokenName] = useState(PULSO_HF_DEFAULT_TOKEN_ALIAS);
  const [hfSelectedTokenId, setHfSelectedTokenId] = useState("");
  const [hfBusy, setHfBusy] = useState<HfBusyState>(null);
  const [hfMessage, setHfMessage] = useState<HfMessage>(null);
  const [inputs, setInputs] = useState<Record<ConnectionProvider, string>>({ surveymonkey: "", kobo: "", google_sheets: "", mailchimp: "" });
  const [aliases, setAliases] = useState<Record<ConnectionProvider, string>>({ surveymonkey: "", kobo: "", google_sheets: "", mailchimp: "" });
  const [baseUrls, setBaseUrls] = useState<Record<ConnectionProvider, string>>({ surveymonkey: "", kobo: KOBO_SERVIDOR_GLOBAL, google_sheets: "", mailchimp: "" });
  const [remember, setRemember] = useState<Record<ConnectionProvider, boolean>>({ surveymonkey: true, kobo: true, google_sheets: true, mailchimp: true });
  const [authUrls, setAuthUrls] = useState<Partial<Record<ConnectionProvider, string>>>({});
  const [busy, setBusy] = useState<Partial<Record<ConnectionProvider, "save" | "check" | "clear">>>({});
  // Sólo «Verificar» decide si una credencial está verificada; guardar, activar o quitar la deja «sin verificar» (U3).
  const [verificaciones, setVerificaciones] = useState<Partial<Record<ConnectionProvider, VerificacionCredencial>>>({});
  const [loadingConnections, setLoadingConnections] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [messages, setMessages] = useState<Partial<Record<ConnectionProvider, { kind: "ok" | "error"; text: string }>>>({});

  const latestNote = notes[0];
  // Antes del retorno temprano de abajo: los hooks no pueden quedar detrás de un `return null`.
  const [tamano] = useTamanoInterfaz();

  // Salida animada: al cerrarse, velo y diálogo siguen montados con
  // data-state="closed" hasta que termina su animación (home-v2.css). El
  // respaldo por tiempo cubre el caso en que animationend no llega (pestaña
  // oculta, animación anulada), para que nunca quede un velo colgado.
  const [saliendo, setSaliendo] = useState(false);
  const [abiertoAntes, setAbiertoAntes] = useState(open);
  if (open !== abiertoAntes) {
    setAbiertoAntes(open);
    setSaliendo(!open);
  }

  // Abierta por dirección desde otro módulo (L7), devuelve el foco a quien la
  // abrió. Al terminar la salida y no al empezarla: mientras el diálogo sigue en
  // el DOM, React le devuelve el foco a su botón cerrar al confirmar el render.
  useFocoDeVuelta(open || saliendo);
  useEffect(() => {
    if (!saliendo) return;
    const id = window.setTimeout(() => setSaliendo(false), SALIDA_RESPALDO_MS);
    return () => window.clearTimeout(id);
  }, [saliendo]);

  useEffect(() => {
    if (!open) return;
    // El foco va al diálogo y no a la X: así su globo "Cerrar ajustes" no aparece encima del título al abrir.
    dialogoRef.current?.focus();
    setActiveTab("connections");
    setLoadError("");
    setMessages({});
    setLoadingConnections(true);
    let cancelled = false;
    async function loadConnections() {
      try {
        const result = await apiConnectionsList();
        if (cancelled) return;
        const next = normalizeConnections(result.connections);
        setConnections(next);
        setRemember({
          surveymonkey: next.surveymonkey.persisted || !next.surveymonkey.has_token,
          kobo: true,
          google_sheets: true,
          mailchimp: true,
        });
        setBaseUrls((current) => ({
          ...current,
          kobo: servidorKoboDeLaConexion(next.kobo),
        }));
      } catch (error) {
        if (!cancelled) setLoadError(String((error as Error)?.message ?? error));
      } finally {
        if (!cancelled) setLoadingConnections(false);
      }
    }
    async function loadHfSettings() {
      if (!window.prosecnurApi?.getHfSettings) {
        setHfSettings(EMPTY_HF_SETTINGS);
        return;
      }
      try {
        const settings = await window.prosecnurApi.getHfSettings();
        if (cancelled) return;
        setHfSettings(settings);
        setHfUsername((current) => current || settings.hf_username || PULSO_HF_DEFAULT_TOKEN_ALIAS);
        setHfDefaultNamespace((current) => current || settings.default_namespace || settings.recent_destinations?.[0]?.namespace || PULSO_HF_DEFAULT_NAMESPACE);
      } catch (error) {
        if (!cancelled) {
          setHfMessage({ kind: "error", text: String((error as Error)?.message ?? error) });
        }
      }
    }
    void loadConnections();
    void loadHfSettings();
    const handler = (event: KeyboardEvent) => {
      // Un Esc que ya cerró un menú desplegable de adentro (Servidor de Kobo) no cierra también Ajustes.
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", handler);
    return () => {
      cancelled = true;
      window.removeEventListener("keydown", handler);
    };
  }, [open, onClose]);

  // Después del efecto de apertura, que vuelve a Conexiones: así gana la sección del enlace.
  useEffect(() => {
    if (open && seccionInicial) setActiveTab(seccionInicial);
  }, [open, seccionInicial]);

  // Llega a una tarjeta de Conexiones: desplazada a la vista y con el foco, después del foco de apertura.
  useEffect(() => {
    if (!open || !tarjetaInicial || activeTab !== "connections") return undefined;
    const cuadro = requestAnimationFrame(() => {
      const tarjeta = document.querySelector<HTMLElement>(`[data-tarjeta-de-configuracion="${tarjetaInicial}"]`);
      if (!tarjeta) return;
      const reducido = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      tarjeta.scrollIntoView?.({ block: "start", behavior: reducido ? "auto" : "smooth" });
      tarjeta.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(cuadro);
  }, [open, tarjetaInicial, activeTab]);

  if (!open && !saliendo) return null;
  const estado = open ? "open" : "closed";

  function mergeConnection(next: ConnectionTokenState) {
    setConnections((current) => ({ ...current, [next.provider]: { ...current[next.provider], ...next } }));
  }

  function setProviderBusy(provider: ConnectionProvider, next: "save" | "check" | "clear" | null) {
    setBusy((current) => ({ ...current, [provider]: next ?? undefined }));
  }

  function marcarVerificacion(provider: ConnectionProvider, valor: VerificacionCredencial) {
    setVerificaciones((actual) => ({ ...actual, [provider]: valor }));
  }

  function setProviderMessage(provider: ConnectionProvider, kind: "ok" | "error", text: string) {
    setMessages((current) => ({ ...current, [provider]: { kind, text } }));
  }

  async function saveProvider(provider: ConnectionProvider) {
    const token = provider === "google_sheets" ? inputs[provider].trim() : parseTokenInput(inputs[provider]);
    if (!token) {
      setProviderMessage(provider, "error", provider === "google_sheets" ? "Pega el contenido del archivo de autorización descargado de Google Cloud." : "Pega la clave antes de guardarla.");
      return;
    }
    setProviderBusy(provider, "save");
    try {
      const aliasInput = aliases[provider].trim();
      const next = provider === "google_sheets"
        ? await authorizeGoogleSheets(token)
        : provider === "kobo"
        ? await (async () => {
            const servidor = baseUrls[provider] || KOBO_SERVIDOR_GLOBAL;
            // **Un token de OTRO servidor es de otra cuenta y nunca pisa al
            // anterior.** Sin alias, el guardado reusaba el `profile_id` del
            // perfil activo, así que conectar el Kobo europeo del estudio de
            // aulas reemplazaba en silencio el perfil de UNHCR y dejaba el otro
            // estudio sin credencial. Gonzalo se topó con ello el 2026-09-07:
            // «además no me deja crear uno más». Sí dejaba, pero sólo si
            // adivinabas que había que escribir un alias, y nada lo decía.
            const otroServidor =
              servidor !== servidorKoboDeLaConexion(connections[provider]);
            const reutiliza = !aliasInput && !otroServidor;
            return apiConnectionProfileSave(provider, token, {
              alias: aliasInput
                || (otroServidor ? nombreDeServidorKobo(servidor) : connections[provider].active_profile_alias)
                || "Kobo",
              profile_id: reutiliza ? connections[provider].active_profile_id || undefined : undefined,
              make_default: true,
              base_url: servidor,
            });
          })()
        : provider === "surveymonkey" && remember[provider]
        ? await apiConnectionProfileSave(provider, token, {
            alias: aliasInput || connections[provider].active_profile_alias || "Principal",
            profile_id: aliasInput ? undefined : connections[provider].active_profile_id || undefined,
            make_default: true,
          })
        : await apiConnectionTokenSave(provider, token, { persist: remember[provider] });
      if ("authorization_required" in next && next.authorization_required) {
        setAuthUrls((current) => ({ ...current, [provider]: next.auth_url }));
        mergeConnection(next.status as ConnectionTokenState);
        setProviderMessage(provider, "ok", "Abre Google, autoriza Prosecnur y vuelve a esta pantalla.");
        window.open(next.auth_url, "_blank", "noopener,noreferrer");
      } else {
        mergeConnection(next as ConnectionTokenState);
        setInputs((current) => ({ ...current, [provider]: "" }));
        setAliases((current) => ({ ...current, [provider]: "" }));
        setAuthUrls((current) => ({ ...current, [provider]: "" }));
        setProviderMessage(provider, "ok", provider === "google_sheets" ? "Cuenta de Google autorizada." : "Clave guardada.");
      marcarVerificacion(provider, "sin_probar");
      }
    } catch (error) {
      setProviderMessage(provider, "error", String((error as Error)?.message ?? error));
    } finally {
      setProviderBusy(provider, null);
    }
  }

  async function authorizeGoogleSheets(text: string) {
    const oauth = text.startsWith("{") ? JSON.parse(text) : { access_token: text };
    const callbackUrl = new URL(apiPath("/api/connections/google_sheets/oauth/callback"), window.location.origin).toString();
    return apiConnectionGoogleSheetsConnect(oauth, callbackUrl);
  }

  async function checkProvider(provider: ConnectionProvider) {
    setProviderBusy(provider, "check");
    try {
      const result = await apiConnectionCheck(provider, provider === "kobo"
        ? {
            base_url: baseUrls.kobo || servidorKoboDeLaConexion(connections.kobo),
            profile_id: connections.kobo.active_profile_id || undefined,
          }
        : provider === "surveymonkey"
          ? { profile_id: connections.surveymonkey.active_profile_id || undefined }
        : {});
      setProviderMessage(provider, result.ok ? "ok" : "error", mensajeDeLaPrueba(provider, result));
      marcarVerificacion(provider, result.ok ? "probada" : "rechazada");
    } catch (error) {
      setProviderMessage(provider, "error", String((error as Error)?.message ?? error));
      marcarVerificacion(provider, "rechazada");
    } finally {
      setProviderBusy(provider, null);
    }
  }

  async function clearProvider(provider: ConnectionProvider) {
    setProviderBusy(provider, "clear");
    try {
      const next = await apiConnectionTokenClear(provider);
      mergeConnection(next);
      setProviderMessage(provider, "ok", provider === "google_sheets" ? "Autorización de Google quitada de este equipo." : "Clave quitada de este equipo.");
      marcarVerificacion(provider, "sin_probar");
    } catch (error) {
      setProviderMessage(provider, "error", String((error as Error)?.message ?? error));
    } finally {
      setProviderBusy(provider, null);
    }
  }

  async function setDefaultProfile(provider: ConnectionProvider, profile: ConnectionProfileState) {
    setProviderBusy(provider, "save");
    try {
      const next = await apiConnectionProfileSetDefault(provider, profile.id);
      mergeConnection(next);
      if (provider === "kobo" && profile.base_url) {
        setBaseUrls((current) => ({ ...current, kobo: profile.base_url || KOBO_SERVIDOR_GLOBAL }));
      }
      setProviderMessage(provider, "ok", `Ahora se usa la cuenta ${profile.alias}.`);
      marcarVerificacion(provider, "sin_probar");
    } catch (error) {
      setProviderMessage(provider, "error", String((error as Error)?.message ?? error));
    } finally {
      setProviderBusy(provider, null);
    }
  }

  async function deleteProfile(provider: ConnectionProvider, profile: ConnectionProfileState) {
    setProviderBusy(provider, "clear");
    try {
      const next = await apiConnectionProfileDelete(provider, profile.id);
      mergeConnection(next);
      setProviderMessage(provider, "ok", `Cuenta ${profile.alias} quitada de este equipo.`);
      marcarVerificacion(provider, "sin_probar");
    } catch (error) {
      setProviderMessage(provider, "error", String((error as Error)?.message ?? error));
    } finally {
      setProviderBusy(provider, null);
    }
  }

  function useSavedHfToken(id: string) {
    if (!id) return;
    setHfBusy("load");
    setHfMessage(null);
    try {
      const saved = hfSettings.saved_tokens.find((item) => item.id === id);
      if (!saved) {
        setHfMessage({ kind: "error", text: "Esa clave ya no está guardada." });
        return;
      }
      if (saved.requires_reauth) {
        setHfSelectedTokenId("");
        setHfToken("");
        setHfMessage({
          kind: "error",
          text: "Esta clave se guardó con una versión anterior sin cifrado. Pégala otra vez para seguir usándola.",
        });
        return;
      }
      setHfSelectedTokenId(id);
      setHfUsername(saved.hf_username || "");
      setHfTokenName(saved.name || "Hugging Face");
      setHfToken("");
      setHfMessage({
        kind: "ok",
        text: "Clave elegida. Se usará en la próxima publicación.",
      });
    } catch (error) {
      setHfMessage({ kind: "error", text: String((error as Error)?.message ?? error) });
    } finally {
      setHfBusy(null);
    }
  }

  async function saveHfToken() {
    if (!window.prosecnurApi?.rememberSuccessfulHfToken) {
      setHfMessage({ kind: "error", text: "Hugging Face se conecta desde la app de escritorio." });
      return;
    }
    const username = hfUsername.trim();
    const token = hfToken.trim();
    if (!token) {
      setHfMessage({ kind: "error", text: "Pega una clave de escritura de Hugging Face." });
      return;
    }
    setHfBusy("save");
    setHfMessage(null);
    try {
      const settings = await window.prosecnurApi.rememberSuccessfulHfToken({
        id: hfSelectedTokenId || undefined,
        name: hfTokenName.trim() || username,
        credential_username: username,
        hf_token: token,
      });
      setHfSettings(settings);
      setHfUsername(settings.hf_username || username);
      setHfToken("");
      setHfSelectedTokenId("");
      setHfMessage(
        settings.persistence_status === "unavailable" || !settings.encryption_available
          ? {
              kind: "error",
              text: "Este equipo no ofrece cifrado seguro, así que la clave no se guardó. Tendrás que pegarla cada vez que publiques.",
            }
          : { kind: "ok", text: "Clave de Hugging Face guardada en este equipo." },
      );
    } catch (error) {
      setHfMessage({ kind: "error", text: String((error as Error)?.message ?? error) });
    } finally {
      setHfBusy(null);
    }
  }

  async function checkHfToken() {
    if (!window.prosecnurApi?.checkHfToken) {
      setHfMessage({ kind: "error", text: "La prueba de Hugging Face funciona en la app de escritorio." });
      return;
    }
    // Sin elección explícita se prueba la clave que la ficha muestra en uso: la
    // primera guardada que no pide volver a autorizarse.
    const idAProbar = hfSelectedTokenId || hfSettings.saved_tokens.find((item) => !item.requires_reauth)?.id || "";
    if (!hfToken.trim() && !idAProbar) {
      setHfMessage({ kind: "error", text: "Pega una clave o elige una guardada para probarla." });
      return;
    }
    setHfBusy("check");
    setHfMessage(null);
    try {
      const result = await window.prosecnurApi.checkHfToken({
        id: idAProbar || undefined,
        hf_token: hfToken.trim() || undefined,
      });
      if (result.ok) {
        const orgs = result.org_count ? `, ${result.org_count} organizaciones visibles` : "";
        if (result.name) setHfUsername((current) => current || result.name);
        setHfMessage({ kind: "ok", text: `Hugging Face responde${result.name ? ` como ${result.name}` : ""}${orgs}.` });
      } else {
        setHfMessage({ kind: "error", text: result.error });
      }
    } catch (error) {
      setHfMessage({ kind: "error", text: String((error as Error)?.message ?? error) });
    } finally {
      setHfBusy(null);
    }
  }

  async function deleteHfToken(id: string) {
    if (!window.prosecnurApi?.forgetHfToken) return;
    setHfBusy("clear");
    setHfMessage(null);
    try {
      const settings = await window.prosecnurApi.forgetHfToken(id);
      setHfSettings(settings);
      if (hfSelectedTokenId === id) {
        setHfSelectedTokenId("");
        setHfToken("");
      }
      setHfMessage({ kind: "ok", text: "Clave de Hugging Face quitada de este equipo." });
    } catch (error) {
      setHfMessage({ kind: "error", text: String((error as Error)?.message ?? error) });
    } finally {
      setHfBusy(null);
    }
  }

  async function saveHfDefaultNamespace() {
    if (!window.prosecnurApi?.saveHfDefaultNamespace) {
      setHfMessage({ kind: "error", text: "El espacio de publicación se guarda desde la app de escritorio." });
      return;
    }
    const namespace = hfDefaultNamespace.trim();
    if (!namespace || !esEspacioValido(namespace)) {
      setHfMessage({ kind: "error", text: `Escribe un espacio válido, por ejemplo ${PULSO_HF_DEFAULT_NAMESPACE}.` });
      return;
    }
    setHfBusy("destination");
    setHfMessage(null);
    try {
      const settings = await window.prosecnurApi.saveHfDefaultNamespace(namespace);
      setHfSettings(settings);
      setHfDefaultNamespace(settings.default_namespace || namespace);
      setHfMessage({ kind: "ok", text: `Los tableros se publicarán en ${namespace}.` });
    } catch (error) {
      setHfMessage({ kind: "error", text: String((error as Error)?.message ?? error) });
    } finally {
      setHfBusy(null);
    }
  }

  async function deleteHfDestination(id: string) {
    if (!window.prosecnurApi?.forgetHfDestination) return;
    setHfBusy("destination");
    setHfMessage(null);
    try {
      const settings = await window.prosecnurApi.forgetHfDestination(id);
      setHfSettings(settings);
      setHfDefaultNamespace(settings.default_namespace || "");
      setHfMessage({ kind: "ok", text: "Espacio quitado de la lista." });
    } catch (error) {
      setHfMessage({ kind: "error", text: String((error as Error)?.message ?? error) });
    } finally {
      setHfBusy(null);
    }
  }

  const conectadas = PROVIDERS_LIST.filter((provider) => connections[provider].has_token).length + (hfSettings.token_configured ? 1 : 0);
  const totalDeCuentas = PROVIDERS_LIST.length + 2;
  const sections: { id: SettingsTab; label: string; hint: string; Icon: LucideIcon; meta: string; title: string; description: string }[] = [
    {
      id: "connections",
      label: NOMBRE_DE_SECCION.connections,
      hint: "Plataformas y claves",
      Icon: KeyRound,
      meta: loadingConnections ? "" : `${conectadas} de ${totalDeCuentas}`,
      title: "Cuentas conectadas",
      description: "Las claves quedan guardadas en este equipo y sirven para todos tus proyectos. Nunca viajan dentro del archivo .pulso.",
    },
    {
      id: "project",
      label: NOMBRE_DE_SECCION.project,
      hint: "Clave del diseño",
      Icon: FolderLock,
      meta: proteccion.activa ? (proteccion.bloqueada ? "Protegido" : "Desbloqueado") : "",
      title: "Proyecto",
      description: "Rige para el proyecto abierto y viaja dentro de su archivo .pulso.",
    },
    {
      id: "appearance",
      label: NOMBRE_DE_SECCION.appearance,
      hint: "Tamaño de la interfaz",
      Icon: Monitor,
      meta: porcentajeDeTamano(tamano),
      title: "Pantalla",
      description: "",
    },
    {
      id: "vocabulary",
      label: NOMBRE_DE_SECCION.vocabulary,
      hint: "Términos y definiciones",
      Icon: BookText,
      meta: "",
      title: "Vocabulario",
      description: "",
    },
    {
      id: "notes",
      label: NOMBRE_DE_SECCION.notes,
      hint: "Historial de versiones",
      Icon: ScrollText,
      meta: latestNote ? latestNote.version : "",
      title: "Novedades",
      description: "",
    },
    {
      id: "credits",
      label: NOMBRE_DE_SECCION.credits,
      hint: "Versión y créditos",
      Icon: Info,
      meta: "",
      title: "Acerca de Prosecnur",
      description: "",
    },
  ];
  const activeSection = sections.find((section) => section.id === activeTab) ?? sections[0];

  function tarjetaDe(provider: ConnectionProvider) {
    return (
      <TarjetaDeConexion
        key={provider}
        meta={PROVEEDORES[provider]}
        state={connections[provider]}
        input={inputs[provider]}
        alias={aliases[provider]}
        baseUrl={baseUrls[provider]}
        remember={remember[provider]}
        busy={busy[provider] ?? null}
        message={messages[provider] ? { tipo: messages[provider]!.kind, texto: messages[provider]!.text } : null}
        verificacion={verificaciones[provider] ?? "sin_probar"}
        onInputChange={(value) => setInputs((current) => ({ ...current, [provider]: value }))}
        onAliasChange={(value) => setAliases((current) => ({ ...current, [provider]: value }))}
        onBaseUrlChange={(value) => setBaseUrls((current) => ({ ...current, [provider]: value }))}
        onRememberChange={(value) => setRemember((current) => ({ ...current, [provider]: value }))}
        onSave={() => void saveProvider(provider)}
        onCheck={() => void checkProvider(provider)}
        onClear={() => void clearProvider(provider)}
        onSetDefault={(profile) => void setDefaultProfile(provider, profile)}
        onDeleteProfile={(profile) => void deleteProfile(provider, profile)}
        authUrl={authUrls[provider] ?? ""}
        onOpenAuth={() => authUrls[provider] && window.open(authUrls[provider], "_blank", "noopener,noreferrer")}
      />
    );
  }

  // Portal a body: dentro de .pulso-route-surface cualquier ancestro con
  // transform recortaría el backdrop fixed al área de la ruta.
  return createPortal(
    <>
      <div className="home-settings-backdrop" data-state={estado} onClick={open ? onClose : undefined} aria-hidden="true" />
      <section
        ref={dialogoRef}
        tabIndex={-1}
        className="home-settings-dialog is-split ajustes-dialogo"
        data-state={estado}
        role="dialog"
        aria-modal="true"
        aria-labelledby="home-settings-title"
        onAnimationEnd={(event) => {
          if (!open && event.target === event.currentTarget) setSaliendo(false);
        }}
      >
        <aside className="home-settings-rail ajustes-rail">
          <h3 id="home-settings-title" className="ajustes-titulo">Ajustes</h3>
          <GlidingTabList as="nav" className="home-settings-nav" activeKey={activeTab} orientation="vertical" role="tablist" aria-label="Secciones de Ajustes">
            {sections.map((section) => (
              <button
                key={section.id}
                id={`home-settings-tab-${section.id}`}
                type="button"
                role="tab"
                aria-selected={activeTab === section.id}
                aria-controls={`home-settings-panel-${section.id}`}
                data-gliding-key={section.id}
                className={activeTab === section.id ? "is-active" : ""}
                onClick={() => setActiveTab(section.id)}
              >
                <span className="home-settings-nav-icon" aria-hidden="true">
                  <section.Icon size={16} strokeWidth={2} />
                </span>
                <span className="home-settings-nav-text">
                  <strong>{section.label}</strong>
                  <span>{section.hint}</span>
                </span>
                {section.meta ? <span className="ajustes-nav-meta">{section.meta}</span> : null}
              </button>
            ))}
          </GlidingTabList>
        </aside>

        <div className="home-settings-main">
          <header className="home-settings-main-head ajustes-cabecera">
            <div className="home-settings-main-copy">
              <h4>{activeSection.title}</h4>
              {activeSection.description ? <p>{activeSection.description}</p> : null}
            </div>
            <BotonCerrar className="home-settings-close" onClick={onClose} aria-label="Cerrar Ajustes" atajo="Esc" />
          </header>

          <div
            className="home-settings-body ajustes-cuerpo"
            role="tabpanel"
            id={`home-settings-panel-${activeTab}`}
            aria-labelledby={`home-settings-tab-${activeTab}`}
          >
            {activeTab === "connections" && (
              <div className="ajustes-seccion" aria-busy={loadingConnections}>
                {loadError ? <Alert kind="error">No se pudieron leer las cuentas guardadas: {loadError}</Alert> : null}
                {GRUPOS_DE_CUENTAS.map((grupo) => (
                  <Panel
                    key={grupo.id}
                    className="ajustes-grupo"
                    aria-labelledby={`ajustes-grupo-${grupo.id}`}
                    title={<span id={`ajustes-grupo-${grupo.id}`}>{grupo.titulo}</span>}
                    hint={grupo.ayuda}
                  >
                    <div className="ajustes-cuentas">
                      {grupo.proveedores.map((provider) => tarjetaDe(provider))}
                      {grupo.publicar ? (
                        <>
                          <TarjetaHuggingFace
                            settings={hfSettings}
                            username={hfUsername}
                            defaultNamespace={hfDefaultNamespace}
                            token={hfToken}
                            tokenName={hfTokenName}
                            selectedTokenId={hfSelectedTokenId}
                            busy={hfBusy}
                            message={hfMessage}
                            desktopAvailable={Boolean(window.prosecnurApi?.getHfSettings)}
                            onUsernameChange={setHfUsername}
                            onDefaultNamespaceChange={setHfDefaultNamespace}
                            onTokenChange={setHfToken}
                            onTokenNameChange={setHfTokenName}
                            onUseSavedToken={useSavedHfToken}
                            onSave={() => void saveHfToken()}
                            onSaveDefaultNamespace={() => void saveHfDefaultNamespace()}
                            onCheck={() => void checkHfToken()}
                            onDelete={(id) => void deleteHfToken(id)}
                            onDeleteDestination={(id) => void deleteHfDestination(id)}
                          />
                          <ConexionCloudflare abiertaInicial={tarjetaInicial === "cloudflare"} />
                        </>
                      ) : null}
                    </div>
                  </Panel>
                ))}
              </div>
            )}
            {activeTab === "project" && <SeccionProyecto />}
            {activeTab === "appearance" && <SeccionPantalla />}
            {activeTab === "vocabulary" && <SeccionVocabulario />}
            {activeTab === "notes" && <SeccionNovedades notas={notes} />}
            {activeTab === "credits" && <SeccionAcercaDe pulsoName={pulsoName} ultima={latestNote} onVerNovedades={() => setActiveTab("notes")} />}
          </div>
        </div>
      </section>
    </>,
    document.body,
  );
}

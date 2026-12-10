import { useState } from "react";
import type {
  ConnectionCheckResult,
  ConnectionProfileState,
  ConnectionProvider,
  ConnectionTokenState,
} from "../../../api/client";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { PulsoTextarea } from "../../../components/PulsoTextarea";
import {
  ClipboardList,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  ServerCog,
  Trash2,
  type LucideIcon,
} from "../../../vendor/lucide-react";
import { AccionesDeCuenta, FichaDeCuenta, type EstadoDeCuenta, type MensajeDeCuenta } from "./FichaDeCuenta";

/** Lo que se sabe de la clave en esta sesión: probada, rechazada o sin probar. Solo "Probar conexión" la marca probada. */
export type VerificacionCredencial = "probada" | "rechazada" | "sin_probar";

export type ProveedorDeCuenta = {
  provider: ConnectionProvider;
  titulo: string;
  paraQue: string;
  Icon: LucideIcon;
  tipo: "clave" | "autorizacion";
  rotuloDelCampo: string;
  ayudaDelCampo: string;
  ejemplo: string;
};

export const PROVEEDORES: Record<ConnectionProvider, ProveedorDeCuenta> = {
  surveymonkey: {
    provider: "surveymonkey",
    titulo: "SurveyMonkey",
    paraQue: "Trae encuestas y respuestas a Formularios y a Carga.",
    Icon: ClipboardList,
    tipo: "clave",
    rotuloDelCampo: "Clave de API",
    ayudaDelCampo: "Basta con una clave de solo lectura, que se crea en la cuenta de desarrollador de SurveyMonkey.",
    ejemplo: "Pega la clave de SurveyMonkey",
  },
  kobo: {
    provider: "kobo",
    titulo: "KoboToolbox",
    paraQue: "Trae formularios y respuestas de campo a Formularios, Carga y Monitoreo.",
    Icon: ServerCog,
    tipo: "clave",
    rotuloDelCampo: "Clave de API",
    ayudaDelCampo: "En Kobo: tu perfil, Configuración de la cuenta, Seguridad, Clave de API.",
    ejemplo: "Pega la clave de KoboToolbox",
  },
  google_sheets: {
    provider: "google_sheets",
    titulo: "Google Sheets",
    paraQue: "Lee y publica las hojas de cálculo de Monitoreo y Material de campo.",
    Icon: FileSpreadsheet,
    tipo: "autorizacion",
    rotuloDelCampo: "Archivo de autorización de Google",
    ayudaDelCampo: "En Google Cloud, crea un cliente de escritorio, descarga su archivo y pega aquí su contenido. Después Google te pedirá elegir la cuenta.",
    ejemplo: "Pega el contenido del archivo descargado",
  },
  mailchimp: {
    provider: "mailchimp",
    titulo: "Mailchimp",
    paraQue: "Prepara los envíos de correo y marca a quien ya respondió para no escribirle de nuevo.",
    Icon: Mail,
    tipo: "clave",
    rotuloDelCampo: "Clave de API",
    ayudaDelCampo: "En Mailchimp: tu perfil, Extras, API keys, Create A Key. Cópiala al crearla, porque Mailchimp la muestra una sola vez.",
    ejemplo: "Pega la clave de Mailchimp (termina en -us y un número)",
  },
};

export const KOBO_SERVIDOR_GLOBAL = "https://kf.kobotoolbox.org";

const SERVIDORES_KOBO = [
  { value: KOBO_SERVIDOR_GLOBAL, label: "Global (kf.kobotoolbox.org)", corto: "Global" },
  { value: "https://eu.kobotoolbox.org", label: "Europa (eu.kobotoolbox.org)", corto: "Europa" },
  { value: "https://kobo.unhcr.org", label: "ACNUR (kobo.unhcr.org)", corto: "ACNUR" },
];
const OTRO_SERVIDOR = "otro";

/** "https://eu.kobotoolbox.org" → "Kobo Europa"; el nombre de una cuenta nueva sin nombre. */
export function nombreDeServidorKobo(direccion: string): string {
  const conocido = SERVIDORES_KOBO.find((opcion) => opcion.value === direccion);
  if (conocido) return `Kobo ${conocido.corto}`;
  try {
    return `Kobo ${new URL(direccion).hostname}`;
  } catch {
    return "Kobo";
  }
}

export function servidorKoboDeLaConexion(state: ConnectionTokenState): string {
  return (
    state.active_profile_base_url ||
    state.profiles?.find((profile) => profile.is_default)?.base_url ||
    state.profiles?.find((profile) => profile.base_url)?.base_url ||
    KOBO_SERVIDOR_GLOBAL
  );
}

export function estadoDeLaCuenta(meta: ProveedorDeCuenta, state: ConnectionTokenState, verificacion: VerificacionCredencial): EstadoDeCuenta {
  if (!state.has_token) return { texto: "Sin conectar", tono: "neutral" };
  if (meta.tipo === "autorizacion") return { texto: "Autorizada", tono: "success" };
  if (verificacion === "rechazada") return { texto: "No responde", tono: "danger" };
  if (state.ephemeral) return { texto: "Solo en esta sesión", tono: "warn" };
  if (verificacion === "probada") return { texto: "Conectada y probada", tono: "success" };
  return { texto: "Conectada, sin probar", tono: "info" };
}

/** Con qué cuenta trabaja la app ahora, en una línea. */
export function cuentaEnUso(meta: ProveedorDeCuenta, state: ConnectionTokenState): string {
  if (meta.tipo === "autorizacion") return "Cuenta de Google autorizada en este equipo.";
  const partes: string[] = [];
  if (meta.provider === "kobo") {
    partes.push(state.active_profile_alias || "Cuenta de Kobo");
    if (state.active_profile_server_label) partes.push(`en ${state.active_profile_server_label}`);
  } else if (state.active_profile_alias) {
    partes.push(state.active_profile_alias);
  }
  if (state.masked_token) partes.push(`${partes.length ? ", " : ""}clave ${state.masked_token}`);
  const texto = partes.join(" ").replace(" ,", ",");
  return `Usando ${texto || "la clave guardada"}.`;
}

export function mensajeDeLaPrueba(provider: ConnectionProvider, result: ConnectionCheckResult): string {
  if (!result.ok) return result.error;
  if (provider === "surveymonkey") {
    const n = result.n_surveys_visible;
    return n == null ? "SurveyMonkey responde." : `SurveyMonkey responde: la cuenta tiene ${n} ${n === 1 ? "encuesta visible" : "encuestas visibles"}.`;
  }
  if (provider === "mailchimp") {
    const n = result.count;
    return n == null ? "Mailchimp responde." : `Mailchimp responde: la cuenta tiene ${n} ${n === 1 ? "audiencia" : "audiencias"}.`;
  }
  if (provider === "google_sheets") return "Google responde. El acceso a cada hoja se revisa al registrarla en Monitoreo.";
  const n = result.count;
  return n == null ? "Kobo responde." : `Kobo responde: la cuenta ve ${n} ${n === 1 ? "formulario" : "formularios"}.`;
}

function detalleDeCuentaGuardada(profile: ConnectionProfileState, esKobo: boolean): string {
  const partes: string[] = [profile.is_default ? "En uso" : "Guardada"];
  if (esKobo && (profile.server_label || profile.base_url)) partes.push(profile.server_label || profile.base_url || "");
  if (profile.masked_token) partes.push(`clave ${profile.masked_token}`);
  return partes.join(", ");
}

export function TarjetaDeConexion({
  meta,
  state,
  input,
  alias,
  baseUrl,
  remember,
  busy,
  message,
  verificacion,
  onInputChange,
  onAliasChange,
  onBaseUrlChange,
  onRememberChange,
  onSave,
  onCheck,
  onClear,
  onSetDefault,
  onDeleteProfile,
  authUrl,
  onOpenAuth,
}: {
  meta: ProveedorDeCuenta;
  state: ConnectionTokenState;
  input: string;
  alias: string;
  baseUrl: string;
  remember: boolean;
  busy: "save" | "check" | "clear" | null;
  message: MensajeDeCuenta;
  verificacion: VerificacionCredencial;
  onInputChange: (value: string) => void;
  onAliasChange: (value: string) => void;
  onBaseUrlChange: (value: string) => void;
  onRememberChange: (value: boolean) => void;
  onSave: () => void;
  onCheck: () => void;
  onClear: () => void;
  onSetDefault: (profile: ConnectionProfileState) => void;
  onDeleteProfile: (profile: ConnectionProfileState) => void;
  authUrl: string;
  onOpenAuth: () => void;
}) {
  const [abierta, setAbierta] = useState(false);
  const libre = busy == null;
  const esKobo = meta.provider === "kobo";
  const esAutorizacion = meta.tipo === "autorizacion";
  const conVariasCuentas = meta.provider === "surveymonkey" || esKobo;
  const recordable = meta.provider === "surveymonkey";
  const guardadas = conVariasCuentas ? state.profiles ?? [] : [];
  const servidor = SERVIDORES_KOBO.some((opcion) => opcion.value === baseUrl) ? baseUrl : OTRO_SERVIDOR;
  const hayClave = input.trim().length > 0;
  const rotuloGuardar = esAutorizacion
    ? "Autorizar cuenta"
    : conVariasCuentas && alias.trim() && guardadas.length > 0
      ? "Guardar como otra cuenta"
      : state.has_token
        ? "Reemplazar clave"
        : "Guardar clave";

  return (
    <FichaDeCuenta
      icono={meta.Icon}
      titulo={meta.titulo}
      paraQue={meta.paraQue}
      estado={estadoDeLaCuenta(meta, state, verificacion)}
      actual={cuentaEnUso(meta, state)}
      conectada={state.has_token}
      abierta={abierta}
      onAlternar={() => setAbierta((valor) => !valor)}
      mensaje={message}
    >
      {guardadas.length > 1 || (guardadas.length === 1 && esKobo) ? (
        <div className="ajustes-cuenta-guardadas" aria-label={`Cuentas de ${meta.titulo} guardadas`}>
          <h5>Cuentas guardadas</h5>
          <ul>
            {guardadas.map((profile) => (
              <li key={profile.id} className={profile.is_default ? "is-en-uso" : undefined}>
                <span>
                  <strong>{profile.alias}</strong>
                  <small>{detalleDeCuentaGuardada(profile, esKobo)}</small>
                </span>
                {!profile.is_default ? (
                  <PulsoButton variant="ghost" size="sm" onClick={() => onSetDefault(profile)} disabled={!libre}>
                    Usar esta
                  </PulsoButton>
                ) : null}
                <PulsoButton variant="icon" intent="remove" size="sm" aria-label={`Quitar ${profile.alias}`} ayuda="Quitar de este equipo" onClick={() => onDeleteProfile(profile)} disabled={!libre}>
                  <Trash2 size={14} />
                </PulsoButton>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="ajustes-cuenta-campos">
        {esKobo ? (
          <PulsoFieldRow geometryGroup="ajustes/kobo-servidor">
            <PulsoField label="Servidor" hint="Donde vive tu cuenta de Kobo.">
              <PulsoSelect
                size="sm"
                value={servidor}
                onValueChange={(value) => onBaseUrlChange(value === OTRO_SERVIDOR ? (baseUrl && servidor === OTRO_SERVIDOR ? baseUrl : "https://") : value)}
                options={[...SERVIDORES_KOBO.map(({ value, label }) => ({ value, label })), { value: OTRO_SERVIDOR, label: "Otro servidor" }]}
                disabled={!libre}
              />
            </PulsoField>
            {servidor === OTRO_SERVIDOR ? (
              <PulsoField label="Dirección del servidor">
                <PulsoInput size="sm" value={baseUrl} onChange={(event) => onBaseUrlChange(event.target.value)} placeholder="https://kobo.ejemplo.org" disabled={!libre} />
              </PulsoField>
            ) : null}
          </PulsoFieldRow>
        ) : null}

        <PulsoField label={meta.rotuloDelCampo} hint={meta.ayudaDelCampo}>
          {esAutorizacion ? (
            <PulsoTextarea value={input} onChange={(event) => onInputChange(event.target.value)} placeholder={meta.ejemplo} lineas={4} disabled={!libre} />
          ) : (
            <PulsoInput
              size="sm"
              type="password"
              autoComplete="off"
              value={input}
              onChange={(event) => onInputChange(event.target.value)}
              placeholder={state.has_token ? "Pega una clave nueva para reemplazarla" : meta.ejemplo}
              disabled={!libre}
            />
          )}
        </PulsoField>

        {conVariasCuentas && (!recordable || remember) ? (
          <PulsoField
            label="Nombre de la cuenta"
            labelDetail="opcional"
            hint="Con un nombre, la clave se guarda como otra cuenta y puedes elegir cuál usar."
          >
            <PulsoInput size="sm" value={alias} onChange={(event) => onAliasChange(event.target.value)} placeholder={state.active_profile_alias || "Por ejemplo: Cuenta del equipo"} disabled={!libre} />
          </PulsoField>
        ) : null}

        {recordable ? (
          <PulsoSwitch
            size="sm"
            label="Recordar la clave en este equipo"
            checked={remember}
            onCheckedChange={onRememberChange}
            disabled={!libre}
          />
        ) : null}
      </div>

      <AccionesDeCuenta>
        <PulsoButton variant="primary" size="sm" onClick={onSave} disabled={!hayClave || !libre}>
          {busy === "save" ? <Loader2 size={14} className="pulso-spin" /> : <KeyRound size={14} />}
          {rotuloGuardar}
        </PulsoButton>
        {esAutorizacion && authUrl ? (
          <PulsoButton variant="secondary" size="sm" onClick={onOpenAuth} disabled={!libre}>
            <ExternalLink size={14} />
            Continuar en Google
          </PulsoButton>
        ) : null}
        {state.has_token ? (
          <PulsoButton variant="secondary" size="sm" onClick={onCheck} disabled={!libre}>
            {busy === "check" ? <Loader2 size={14} className="pulso-spin" /> : <RefreshCw size={14} />}
            Probar conexión
          </PulsoButton>
        ) : null}
        {state.has_token ? (
          <PulsoButton variant="danger" size="sm" onClick={onClear} disabled={!libre}>
            {busy === "clear" ? <Loader2 size={14} className="pulso-spin" /> : <Trash2 size={14} />}
            {esAutorizacion ? "Quitar autorización" : "Quitar clave"}
          </PulsoButton>
        ) : null}
      </AccionesDeCuenta>
    </FichaDeCuenta>
  );
}

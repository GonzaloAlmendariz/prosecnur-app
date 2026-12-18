import { useState } from "react";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { openHuggingFaceTokens, PULSO_HF_DEFAULT_NAMESPACE, PULSO_HF_DEFAULT_TOKEN_ALIAS } from "../../../lib/huggingFace";
import { Cloud, ExternalLink, KeyRound, Loader2, RefreshCw, Trash2 } from "../../../vendor/lucide-react";
import type { HfSavedDestination, HfSavedToken } from "../../project/types";
import { AccionesDeCuenta, FichaDeCuenta, type EstadoDeCuenta } from "./FichaDeCuenta";

export type HfSettingsState = {
  hf_username: string;
  default_namespace: string;
  token_configured: boolean;
  encryption_available: boolean;
  persistence_status?: "available" | "unavailable";
  saved_tokens: HfSavedToken[];
  recent_destinations: HfSavedDestination[];
};

export type HfBusyState = "load" | "save" | "check" | "clear" | "destination" | null;
export type HfMessage = { kind: "ok" | "error"; text: string } | null;

export function esEspacioValido(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9_.-]{0,95}$/.test(value.trim());
}

function nombreDelDestino(destination: HfSavedDestination): string {
  if (destination.repo_id) return destination.repo_id;
  if (destination.namespace && destination.space_name) return `${destination.namespace}/${destination.space_name}`;
  return destination.namespace || destination.label || "Destino";
}

function estadoDeHuggingFace(desktopAvailable: boolean, utiles: number, guardadas: number): EstadoDeCuenta {
  if (!desktopAvailable) return { texto: "Solo en la app de escritorio", tono: "neutral" };
  if (utiles > 0) return { texto: "Conectada", tono: "success" };
  if (guardadas > 0) return { texto: "Vuelve a pegar la clave", tono: "warn" };
  return { texto: "Sin conectar", tono: "neutral" };
}

/** Hugging Face en Ajustes, Cuentas, Publicar tableros: la clave de escritura y el espacio donde se publica. */
export function TarjetaHuggingFace({
  settings,
  username,
  defaultNamespace,
  token,
  tokenName,
  selectedTokenId,
  busy,
  message,
  desktopAvailable,
  onUsernameChange,
  onDefaultNamespaceChange,
  onTokenChange,
  onTokenNameChange,
  onUseSavedToken,
  onSave,
  onSaveDefaultNamespace,
  onCheck,
  onDelete,
  onDeleteDestination,
}: {
  settings: HfSettingsState;
  username: string;
  defaultNamespace: string;
  token: string;
  tokenName: string;
  selectedTokenId: string;
  busy: HfBusyState;
  message: HfMessage;
  desktopAvailable: boolean;
  onUsernameChange: (value: string) => void;
  onDefaultNamespaceChange: (value: string) => void;
  onTokenChange: (value: string) => void;
  onTokenNameChange: (value: string) => void;
  onUseSavedToken: (id: string) => void;
  onSave: () => void;
  onSaveDefaultNamespace: () => void;
  onCheck: () => void;
  onDelete: (id: string) => void;
  onDeleteDestination: (id: string) => void;
}) {
  const [abierta, setAbierta] = useState(false);
  const guardadas = settings.saved_tokens ?? [];
  const utiles = guardadas.filter((item) => !item.requires_reauth);
  const destinos = settings.recent_destinations ?? [];
  const seleccionada = guardadas.find((item) => item.id === selectedTokenId) ?? utiles[0] ?? null;
  const espacio = defaultNamespace.trim() || settings.default_namespace || destinos[0]?.namespace || PULSO_HF_DEFAULT_NAMESPACE;
  const libre = busy == null;
  const puedeProbar = desktopAvailable && libre && (token.trim().length > 0 || Boolean(seleccionada && !seleccionada.requires_reauth));

  return (
    <FichaDeCuenta
      icono={Cloud}
      titulo="Hugging Face"
      paraQue="Publica los tableros de Presentaciones como página web."
      estado={estadoDeHuggingFace(desktopAvailable, utiles.length, guardadas.length)}
      actual={seleccionada ? `Usando ${seleccionada.name || seleccionada.hf_username || "la clave guardada"}${seleccionada.masked_token ? `, clave ${seleccionada.masked_token}` : ""}. Publica en ${espacio}.` : null}
      conectada={utiles.length > 0}
      abierta={abierta}
      onAlternar={() => setAbierta((valor) => !valor)}
      mensaje={message ? { tipo: message.kind, texto: message.text } : null}
    >
      {!desktopAvailable ? (
        <p className="ajustes-cuenta-nota">Hugging Face se conecta desde la app de escritorio, que guarda la clave cifrada en el equipo.</p>
      ) : (
        <>
          {guardadas.length > 0 ? (
            <div className="ajustes-cuenta-guardadas" aria-label="Claves de Hugging Face guardadas">
              <h5>Claves guardadas</h5>
              <ul>
                {guardadas.map((saved) => (
                  <li key={saved.id} className={saved.id === seleccionada?.id ? "is-en-uso" : undefined}>
                    <span>
                      <strong>{saved.name || saved.hf_username || "Clave de Hugging Face"}</strong>
                      <small>
                        {saved.requires_reauth ? "Hay que volver a pegarla" : saved.id === seleccionada?.id ? "En uso" : "Guardada"}
                        {saved.masked_token ? `, clave ${saved.masked_token}` : ""}
                      </small>
                    </span>
                    {saved.id !== seleccionada?.id || saved.requires_reauth ? (
                      <PulsoButton variant="ghost" size="sm" onClick={() => onUseSavedToken(saved.id)} disabled={!libre}>
                        {saved.requires_reauth ? "Volver a pegar" : "Usar esta"}
                      </PulsoButton>
                    ) : null}
                    <PulsoButton variant="icon" intent="remove" size="sm" aria-label={`Quitar ${saved.name || "clave"}`} ayuda="Quitar de este equipo" onClick={() => onDelete(saved.id)} disabled={!libre}>
                      <Trash2 size={14} />
                    </PulsoButton>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {destinos.length > 0 ? (
            <div className="ajustes-cuenta-guardadas" aria-label="Espacios donde ya publicaste">
              <h5>Donde ya publicaste</h5>
              <ul>
                {destinos.map((destino) => (
                  <li key={destino.id} className={destino.namespace === espacio ? "is-en-uso" : undefined}>
                    <span>
                      <strong>{nombreDelDestino(destino)}</strong>
                      <small>{destino.private ? "Privado" : "Público"}{destino.audience ? `, ${destino.audience}` : ""}</small>
                    </span>
                    {destino.namespace && destino.namespace !== espacio ? (
                      <PulsoButton variant="ghost" size="sm" onClick={() => onDefaultNamespaceChange(destino.namespace)} disabled={!libre}>
                        Publicar aquí
                      </PulsoButton>
                    ) : null}
                    <PulsoButton variant="icon" intent="remove" size="sm" aria-label={`Quitar ${nombreDelDestino(destino)}`} ayuda="Quitar de la lista" onClick={() => onDeleteDestination(destino.id)} disabled={!libre}>
                      <Trash2 size={14} />
                    </PulsoButton>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="ajustes-cuenta-campos">
            <PulsoField label="Clave de escritura" hint="Se crea en Hugging Face con permiso de escritura. Queda cifrada en este equipo, nunca dentro del proyecto.">
              <PulsoInput
                size="sm"
                type="password"
                autoComplete="off"
                value={token}
                onChange={(event) => onTokenChange(event.target.value)}
                placeholder={utiles.length ? "Pega una clave nueva para reemplazarla" : "Empieza con hf_"}
                disabled={!libre}
                data-lpignore="true"
                data-1p-ignore="true"
              />
            </PulsoField>
            <PulsoFieldRow geometryGroup="ajustes/hf-cuenta">
              <PulsoField label="Nombre de la clave" hint="Para reconocerla en la lista.">
                <PulsoInput size="sm" value={tokenName} onChange={(event) => onTokenNameChange(event.target.value)} placeholder={PULSO_HF_DEFAULT_TOKEN_ALIAS} disabled={!libre} />
              </PulsoField>
              <PulsoField label="Usuario de Hugging Face" hint="El dueño de la clave.">
                <PulsoInput size="sm" value={username} onChange={(event) => onUsernameChange(event.target.value)} placeholder={PULSO_HF_DEFAULT_TOKEN_ALIAS} disabled={!libre} autoCapitalize="none" spellCheck={false} />
              </PulsoField>
            </PulsoFieldRow>
            <PulsoField
              label="Espacio donde se publica"
              hint={`Usuario u organización donde se crean las páginas, por ejemplo ${PULSO_HF_DEFAULT_NAMESPACE}. El nombre de cada página se elige al publicar.`}
              error={defaultNamespace && !esEspacioValido(defaultNamespace) ? "Usa solo letras, números, guion, guion bajo y punto." : undefined}
            >
              <PulsoInput size="sm" value={defaultNamespace} onChange={(event) => onDefaultNamespaceChange(event.target.value.trim())} placeholder={PULSO_HF_DEFAULT_NAMESPACE} disabled={!libre} autoCapitalize="none" spellCheck={false} />
            </PulsoField>
          </div>

          <AccionesDeCuenta>
            <PulsoButton variant="primary" size="sm" onClick={onSave} disabled={!libre || token.trim().length === 0}>
              {busy === "save" ? <Loader2 size={14} className="pulso-spin" /> : <KeyRound size={14} />}
              Guardar clave
            </PulsoButton>
            <PulsoButton variant="secondary" size="sm" onClick={onSaveDefaultNamespace} disabled={!libre || !esEspacioValido(defaultNamespace)}>
              {busy === "destination" ? <Loader2 size={14} className="pulso-spin" /> : <Cloud size={14} />}
              Guardar espacio
            </PulsoButton>
            <PulsoButton variant="secondary" size="sm" onClick={onCheck} disabled={!puedeProbar}>
              {busy === "check" ? <Loader2 size={14} className="pulso-spin" /> : <RefreshCw size={14} />}
              Probar conexión
            </PulsoButton>
            <PulsoButton variant="ghost" size="sm" onClick={openHuggingFaceTokens}>
              <ExternalLink size={14} />
              Crear una clave en Hugging Face
            </PulsoButton>
          </AccionesDeCuenta>
        </>
      )}
    </FichaDeCuenta>
  );
}

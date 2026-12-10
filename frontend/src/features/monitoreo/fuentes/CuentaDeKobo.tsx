// La cuenta de Kobo, pedida dentro de "Conectar fuente" cuando el equipo todavía no tiene una.
//
// Antes, quien conectaba su primera encuesta pulsaba "Ver mis formularios" y recibía "Falta token KoboToolbox
// guardado." con el código E_KOBO_TOKEN al final, sin decir dónde se pone ni qué es. La clave se guardaba solo en Configuración ›
// Conexiones, fuera del flujo. Aquí se pide en el mismo paso, con dónde encontrarla en Kobo, se prueba contra el
// servidor antes de darla por buena y se guarda como perfil de conexión (en este equipo, fuera del .pulso: ADR 0005).

import { useState } from "react";

import { apiConnectionCheck, apiConnectionProfileDelete, apiConnectionProfileSave } from "../../../api/multiIntegrado";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { AlertTriangle, KeyRound, Loader2 } from "../../../vendor/lucide-react";
import { servidorDeLaCuenta, SERVIDORES_KOBO, OTRO_SERVIDOR } from "./servidorKobo";

export function CuentaDeKobo({ onConectada, rechazada = false }: { onConectada: () => void; rechazada?: boolean }) {
  const [servidor, setServidor] = useState<string>(SERVIDORES_KOBO[0].value);
  const [otro, setOtro] = useState("");
  const [clave, setClave] = useState("");
  const [probando, setProbando] = useState(false);
  const [error, setError] = useState("");

  const elegido = servidorDeLaCuenta(servidor, otro);
  const puede = Boolean(clave.trim()) && elegido.ok && !probando;

  async function conectar() {
    if (!elegido.ok) return;
    setProbando(true);
    setError("");
    try {
      const guardada = await apiConnectionProfileSave("kobo", clave.trim(), {
        base_url: elegido.url,
        server_label: elegido.corto,
        make_default: true,
      });
      const prueba = await apiConnectionCheck("kobo", { base_url: elegido.url });
      if (!prueba.ok) {
        // Una clave que Kobo rechaza no se queda guardada: si quedara, el panel la daría por
        // conectada al volver a abrirlo y ya no ofrecería este formulario para corregirla.
        const perfil = guardada.active_profile_id ?? "";
        if (perfil) await apiConnectionProfileDelete("kobo", perfil).catch(() => undefined);
        throw new Error(`Kobo no aceptó la clave en ${elegido.url}. ${prueba.error}`);
      }
      setClave("");
      onConectada();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message.replace(/\s\u00B7\s[A-Z0-9_]+$/, "") : "No se pudo guardar la clave de Kobo.");
    } finally {
      setProbando(false);
    }
  }

  return (
    <form
      className="fuentes-conectar-grupo fuentes-conectar-cuenta"
      aria-label="Cuenta de Kobo"
      onSubmit={(event) => {
        event.preventDefault();
        if (puede) void conectar();
      }}
    >
      <p className="fuentes-conectar-cuenta-titulo"><KeyRound size={14} aria-hidden="true" /> Cuenta de Kobo</p>
      <p className="fuentes-conectar-pista is-neutra">
        {rechazada
          ? "Kobo no aceptó la clave guardada en este equipo. Pega la clave de nuevo; la nueva reemplaza a la anterior."
          : "Este equipo todavía no tiene una cuenta de Kobo."}{" "}
        Con su clave, la app lista tus formularios y lee sus respuestas; no crea ni cambia nada en Kobo.
      </p>
      <ol className="fuentes-conectar-cuenta-pasos" aria-label="Dónde está la clave de Kobo">
        <li>En Kobo, abre tu cuenta (arriba a la derecha) y entra a <b>Account Settings</b>, <b>Security</b>.</li>
        <li>En <b>API Key</b> pulsa <b>Display</b> y copia la clave.</li>
      </ol>
      <PulsoFieldRow className="fuentes-conectar-cuenta-campos" geometryGroup="monitoreo/conectar-fuente/cuenta-kobo">
        <PulsoField label="Servidor" hint="El de la dirección donde entras a Kobo.">
          <PulsoSelect
            value={servidor}
            options={SERVIDORES_KOBO.map(({ value, label }) => ({ value, label }))}
            disabled={probando}
            onValueChange={setServidor}
          />
        </PulsoField>
        {servidor === OTRO_SERVIDOR ? (
          <PulsoField label="Dirección del servidor" error={otro.trim() && !elegido.ok ? elegido.motivo : undefined}>
            <PulsoInput
              value={otro}
              placeholder="https://kobo.miinstitucion.org"
              spellCheck={false}
              disabled={probando}
              onChange={(event) => setOtro(event.currentTarget.value)}
            />
          </PulsoField>
        ) : null}
        <PulsoField label="Clave de Kobo" hint="Se guarda en este equipo, fuera del proyecto.">
          <PulsoInput
            value={clave}
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="Pega la clave"
            disabled={probando}
            onChange={(event) => setClave(event.currentTarget.value)}
          />
        </PulsoField>
      </PulsoFieldRow>
      {error ? (
        <p className="fuentes-conectar-pista is-aviso" role="alert"><AlertTriangle size={13} /> {error}</p>
      ) : null}
      <div className="fuentes-conectar-cuenta-accion">
        <PulsoButton type="submit" variant="primary" size="accion" disabled={!puede}>
          {probando ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : <KeyRound size={14} aria-hidden="true" />}
          {probando ? "Probando la clave" : "Conectar la cuenta"}
        </PulsoButton>
      </div>
    </form>
  );
}

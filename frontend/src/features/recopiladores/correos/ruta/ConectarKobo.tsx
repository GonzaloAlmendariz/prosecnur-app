// Conectar Kobo sin salir de la campaña: el servidor y la clave de la cuenta donde está el formulario. Se guarda
// como perfil de Kobo, igual que en Ajustes, Cuentas conectadas (fuera del .pulso, ADR 0005), y se prueba antes.

import { useState } from "react";

import { apiConnectionCheck, apiConnectionProfileSave } from "../../../../api/multiIntegrado";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { KeyRound, Loader2 } from "../../../../vendor/lucide-react";
import { useAccion } from "./useAccion";
import "./ruta.css";

const SERVIDORES = [
  { value: "https://kf.kobotoolbox.org", label: "Global (kf.kobotoolbox.org)", corto: "Global" },
  { value: "https://eu.kobotoolbox.org", label: "Europa (eu.kobotoolbox.org)", corto: "EU" },
  { value: "https://kobo.unhcr.org", label: "ACNUR (kobo.unhcr.org)", corto: "UNHCR" },
] as const;

export function ConectarKobo({ onConectado }: { onConectado: () => void }) {
  const [servidor, setServidor] = useState<string>(SERVIDORES[0].value);
  const [clave, setClave] = useState("");
  const accion = useAccion();
  const conectar = () => void accion.correr(async () => {
    const s = SERVIDORES.find((x) => x.value === servidor) ?? SERVIDORES[0];
    await apiConnectionProfileSave("kobo", clave.trim(), { base_url: s.value, server_label: s.corto, make_default: true });
    const r = await apiConnectionCheck("kobo", { base_url: s.value });
    if (!r.ok) throw new Error(`Kobo no aceptó la clave en ${s.label}: ${r.error}`);
    setClave("");
    onConectado();
  }, "No se pudo guardar la clave de Kobo.");
  return (
    <form className="rec-ruta-form" onSubmit={(e) => { e.preventDefault(); if (clave.trim()) conectar(); }}>
      <ol className="rec-ruta-instrucciones" aria-label="Dónde está la clave de Kobo">
        <li>En Kobo, abre tu cuenta (arriba a la derecha), <b>Account Settings</b>, <b>Security</b>.</li>
        <li>En <b>API Key</b> pulsa <b>Display</b> y copia la clave.</li>
      </ol>
      <PulsoFieldRow className="rec-ruta-rejilla" geometryGroup="material-campo/correo/kobo/conexion">
        <PulsoField label="Servidor de Kobo" hint="El de la dirección donde entras a Kobo.">
          <PulsoSelect value={servidor} options={SERVIDORES.map(({ value, label }) => ({ value, label }))}
            disabled={accion.corriendo} onValueChange={setServidor} />
        </PulsoField>
        <PulsoField label="Clave de Kobo" hint="Se guarda en este equipo, fuera del proyecto.">
          <PulsoInput value={clave} type="password" autoComplete="off" spellCheck={false} placeholder="Pega la clave"
            disabled={accion.corriendo} onChange={(e) => setClave(e.target.value)} />
        </PulsoField>
      </PulsoFieldRow>
      <div className="rec-ruta-acciones">
        <PulsoButton type="submit" variant="primary" size="sm" disabled={!clave.trim() || accion.corriendo}>
          {accion.corriendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <KeyRound size={14} aria-hidden />}
          {accion.corriendo ? "Probando la clave" : "Conectar Kobo"}
        </PulsoButton>
      </div>
      {accion.error ? <p className="rec-ruta-error" role="alert">{accion.error}</p> : null}
    </form>
  );
}

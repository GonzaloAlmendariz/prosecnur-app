// Paso 1 de Envío por Mailchimp: la clave de la cuenta, pegada aquí. Se guarda donde la guarda Configuración ›
// Conexiones (fuera del .pulso, ADR 0005) y se prueba contra Mailchimp antes de darla por buena.

import { useState } from "react";

import { apiConnectionCheck, apiConnectionTokenSave } from "../../../../api/multiIntegrado";
import type { EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoField } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { KeyRound, Loader2 } from "../../../../vendor/lucide-react";
import { useAccion } from "./useAccion";

const FORMA_DE_CLAVE = /^[0-9a-f]{32}-[a-z]{2,4}[0-9]{1,3}$/;

type Props = { estado: EstadoDeLaRuta; onCambio: () => void };

export function PasoConexion({ estado, onCambio }: Props) {
  const mc = estado.conexiones.mailchimp;
  const [clave, setClave] = useState("");
  const [cambiar, setCambiar] = useState(false);
  const accion = useAccion();
  const limpia = clave.trim();
  const malFormada = limpia.length > 0 && !FORMA_DE_CLAVE.test(limpia);

  const conectar = () => void accion.correr(async () => {
    await apiConnectionTokenSave("mailchimp", limpia);
    const r = await apiConnectionCheck("mailchimp");
    if (!r.ok) throw new Error(`Mailchimp no aceptó la clave: ${r.error}`);
    setClave("");
    setCambiar(false);
    onCambio();
  }, "No se pudo guardar la clave.");

  const formulario = (
    <form className="rec-ruta-form" onSubmit={(e) => { e.preventDefault(); if (limpia && !malFormada) conectar(); }}>
      <PulsoField
        label="Clave de Mailchimp"
        error={malFormada ? 'La clave tiene 32 letras y números, un guion y el servidor al final, como "-us21".' : undefined}
        hint="Se guarda en este equipo, fuera del proyecto: el .pulso no la lleva."
      >
        <PulsoInput
          value={clave}
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder="Termina en -us y un número, por ejemplo -us21"
          disabled={accion.corriendo}
          onChange={(e) => setClave(e.target.value)}
        />
      </PulsoField>
      <div className="rec-ruta-acciones">
        <PulsoButton type="submit" variant="primary" size="sm" disabled={!limpia || malFormada || accion.corriendo}>
          {accion.corriendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <KeyRound size={14} aria-hidden />}
          {accion.corriendo ? "Probando la clave" : "Conectar"}
        </PulsoButton>
        {cambiar ? <PulsoButton variant="ghost" size="sm" onClick={() => setCambiar(false)}>Cancelar</PulsoButton> : null}
      </div>
      {accion.error ? <p className="rec-ruta-error" role="alert">{accion.error}</p> : null}
    </form>
  );

  if (mc.conectado && !mc.error && !cambiar) {
    return (
      <div className="rec-ruta-bloque">
        <p className="rec-ruta-texto">
          La app usa esta cuenta para subir los contactos, crear los borradores y leer si cada envío salió.
        </p>
        <div className="rec-ruta-acciones">
          <PulsoButton variant="secondary" size="sm" onClick={() => setCambiar(true)}>Cambiar la clave</PulsoButton>
        </div>
      </div>
    );
  }

  return (
    <div className="rec-ruta-bloque">
      <ol className="rec-ruta-instrucciones" aria-label="Dónde está la clave">
        <li>En Mailchimp, abre tu perfil (arriba a la derecha) y entra a <b>Extras</b>, <b>API keys</b>.</li>
        <li>Pulsa <b>Create A Key</b>, ponle un nombre como "Prosecnur" y cópiala: Mailchimp la muestra una sola vez.</li>
        <li>Pégala aquí y pulsa Conectar. La app la prueba antes de guardarla.</li>
      </ol>
      {formulario}
    </div>
  );
}

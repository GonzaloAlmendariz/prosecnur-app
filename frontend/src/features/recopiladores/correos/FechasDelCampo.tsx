// Revisión › Fechas del texto: cada fecha posterior al cierre, con cambiarla por la del cierre o dejarla. La que se deja
// no vuelve a salir en la campaña. En la apertura de un envío no hay cambio directo: vive en Envíos, no en la plantilla.

import { useState } from "react";

import type { MailCheck, MailTemplate } from "../../../api/materialMail";
import { PulsoButton } from "../../../components/PulsoButton";
import { fechaCorta } from "../../../lib/formatoFecha";
import { APERTURA } from "./estructuraCorreo";
import { apiDejarFecha, conFechaDelCierre, fechasPosteriores } from "./fechasDelCampoModelo";
import { fechaLocal } from "./modeloCalendarioDeEnvios";
import { useCorreosStore } from "./store";

type Props = { check: MailCheck; onEditar: (update: (t: MailTemplate) => MailTemplate) => void; onDejada: () => void };

export function FechasDelCampo({ check, onEditar, onDejada }: Props) {
  const campana = useCorreosStore((s) => s.campana);
  const hoy = fechaLocal(new Date());
  const [ocupada, setOcupada] = useState("");
  const [error, setError] = useState(false);
  const dejar = async (fecha: string) => {
    if (!campana) return;
    setOcupada(fecha); setError(false);
    try { await apiDejarFecha(campana, fecha); onDejada(); } catch { setError(true); } finally { setOcupada(""); }
  };
  return (
    <span className="rec-mail-fechas">
      {fechasPosteriores(check).map((f) => (
        <span key={f.texto} className="rec-mail-fecha">
          <span>El correo dice "{f.texto}".</span>
          <span className="rec-mail-fecha-acciones">
            {/* Con el campo ya cerrado, su fecha tampoco sirve de plazo. */}
            {f.propuesta && f.bloque !== APERTURA && f.cierre >= hoy ? (
              <PulsoButton variant="secondary" size="sm" onClick={() => onEditar((t) => conFechaDelCierre(t, f))}>{`Cambiar al ${fechaCorta(f.cierre)}`}</PulsoButton>
            ) : null}
            <PulsoButton variant="ghost" size="sm" disabled={ocupada === f.fecha} onClick={() => void dejar(f.fecha)}>Dejar la fecha</PulsoButton>
          </span>
        </span>
      ))}
      {error ? <span className="rec-ruta-error" role="alert">No se pudo guardar la decisión. Vuelve a intentarlo.</span> : null}
    </span>
  );
}

// Paso 6 de Envío por Mailchimp: el correo sin puntos por corregir, probado con la lista de prueba y aprobado por
// el cliente. Cada parte vive en su pestaña; aquí se ve cómo va y se abre.

import type { EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { PulsoButton } from "../../../../components/PulsoButton";
import { fechaCorta } from "../../../../lib/formatoFecha";
import { CheckCircle2, ListChecks, Mail, Send } from "../../../../vendor/lucide-react";
import { PANEL_CORREO_REVISION } from "../panelesCorreos";
import type { IrA } from "./tipos";

type Props = { estado: EstadoDeLaRuta; irA: IrA };

const APROBACION: Readonly<Record<string, string>> = {
  aprobado: "Aprobado por el cliente",
  cambio_despues: "Cambió después de la aprobación",
  sin_aprobar: "Sin aprobación anotada",
};

export function PasoRevision({ estado, irA }: Props) {
  const filas = estado.envios.map((s) => {
    const r = s.revision;
    const texto = !r ? "Sin revisar"
      : r.listo ? (r.avisos ? `Listo, ${r.avisos} ${r.avisos === 1 ? "aviso" : "avisos"}` : "Listo")
        : `${r.errores ?? "Algún"} ${r.errores === 1 ? "punto" : "puntos"} por corregir`;
    return { id: s.send_id, label: s.label, texto, listo: Boolean(r?.listo) };
  });
  const apr = estado.aprobacion;
  return (
    <div className="rec-ruta-bloque">
      <dl className="rec-ruta-datos">
        {filas.map((f) => (
          <div key={f.id} className={`rec-ruta-dato${f.listo ? " is-listo" : ""}`}>
            <dt>{f.label}</dt>
            <dd>{f.listo ? <CheckCircle2 size={14} aria-hidden /> : null}{f.texto}</dd>
          </div>
        ))}
        <div className={`rec-ruta-dato${apr?.estado === "aprobado" ? " is-listo" : ""}`}>
          <dt>Aprobación del cliente</dt>
          <dd>
            {apr?.estado === "aprobado" ? <CheckCircle2 size={14} aria-hidden /> : null}
            {APROBACION[apr?.estado ?? "sin_aprobar"] ?? "Sin aprobación anotada"}
            {apr?.estado === "aprobado" && apr.aprobado_en ? `, ${fechaCorta(apr.aprobado_en)}` : ""}
          </dd>
        </div>
      </dl>
      <div className="rec-ruta-acciones">
        <PulsoButton variant="secondary" size="sm" onClick={() => irA("preparacion", "editor", PANEL_CORREO_REVISION.id)}>
          <ListChecks size={14} aria-hidden /> Revisión del correo
        </PulsoButton>
        <PulsoButton variant="secondary" size="sm" onClick={() => irA("revision", "prueba")}>
          <Send size={14} aria-hidden /> Lista de prueba
        </PulsoButton>
        <PulsoButton variant="secondary" size="sm" onClick={() => irA("revision", "aprobacion")}>
          <Mail size={14} aria-hidden /> Aprobación del cliente
        </PulsoButton>
      </div>
    </div>
  );
}

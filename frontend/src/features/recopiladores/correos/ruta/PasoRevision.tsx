// Paso 6 de Envío por Mailchimp: el correo sin puntos por corregir, probado con la lista de prueba y aprobado por
// el cliente. Cada parte vive en su pestaña; aquí se ve cómo va y se abre.

import type { EstadoDeLaRuta, RevisionDelEnvio } from "../../../../api/mailchimpRuta";
import { PulsoButton } from "../../../../components/PulsoButton";
import { fechaCorta } from "../../../../lib/formatoFecha";
import { AlertTriangle, CheckCircle2, ListChecks, Mail, Send } from "../../../../vendor/lucide-react";
import { yaSalio } from "../estadoDelEnvio";
import { causaDelChequeo } from "../comoArreglar";
import { PANEL_CORREO_REVISION } from "../panelesCorreos";
import type { IrA } from "./tipos";

type Props = { estado: EstadoDeLaRuta; irA: IrA };

/** Los puntos de la revisión, sin repetir los que comparten todos los envíos: cuáles son y a qué envíos tocan. */
export function puntosDeLaRevision(envios: readonly { label: string; revision: RevisionDelEnvio | null }[]): { clave: string; texto: string; error: boolean; envios: string }[] {
  const conRevision = envios.filter((s) => s.revision);
  const porTexto = new Map<string, { texto: string; error: boolean; de: string[] }>();
  for (const s of conRevision) {
    for (const p of s.revision!.puntos) {
      const texto = causaDelChequeo(p) ?? p.detail;
      if (!texto) continue;
      const previo = porTexto.get(texto) ?? { texto, error: false, de: [] };
      previo.error ||= p.status === "error";
      if (!previo.de.includes(s.label)) previo.de.push(s.label);
      porTexto.set(texto, previo);
    }
  }
  return [...porTexto.values()]
    .sort((a, b) => Number(b.error) - Number(a.error))
    .map((p) => ({ clave: p.texto, texto: p.texto, error: p.error, envios: p.de.length === conRevision.length ? "" : p.de.join(", ") }));
}

const APROBACION: Readonly<Record<string, string>> = {
  aprobado: "Aprobado por el cliente",
  cambio_despues: "Cambió después de la aprobación",
  sin_aprobar: "Sin aprobación anotada",
};

export function PasoRevision({ estado, irA }: Props) {
  const filas = estado.envios.map((s) => {
    const r = s.revision;
    const texto = !r ? "Sin revisar"
      : r.listo ? (r.avisos ? `Sin errores, ${r.avisos} ${r.avisos === 1 ? "aviso" : "avisos"}` : "Listo")
        : `${r.errores ?? "Algún"} ${r.errores === 1 ? "punto" : "puntos"} por corregir`;
    return { id: s.send_id, label: s.label, texto, listo: Boolean(r?.listo) && !r?.avisos };
  });
  const apr = estado.aprobacion;
  const puntos = puntosDeLaRevision(estado.envios.filter((s) => !yaSalio(s)));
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
      {puntos.length ? (
        <ul className="rec-ruta-puntos" aria-label="Puntos de la revisión">
          {puntos.map((p) => (
            <li key={p.clave} className={p.error ? "is-error" : "is-aviso"}>
              <AlertTriangle size={14} aria-hidden />
              <span>{p.envios ? <b>{p.envios}: </b> : null}{p.texto}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="rec-ruta-acciones">
        <PulsoButton variant="secondary" size="sm" onClick={() => irA("preparacion", "editor", PANEL_CORREO_REVISION.id)}>
          <ListChecks size={14} aria-hidden /> Revisión del correo
        </PulsoButton>
        <PulsoButton variant="secondary" size="sm" onClick={() => irA("revision", "prueba")}>
          <Send size={14} aria-hidden /> Lista de prueba
        </PulsoButton>
        <PulsoButton variant={apr?.estado === "aprobado" ? "secondary" : "primary"} size="sm" onClick={() => irA("revision", "aprobacion")}>
          <Mail size={14} aria-hidden /> Aprobación del cliente
        </PulsoButton>
      </div>
    </div>
  );
}

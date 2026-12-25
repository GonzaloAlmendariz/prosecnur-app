// El envío elegido: lo propio de cada envío (fecha, nombre, asunto y vista previa), editable mientras no sale. La
// apertura se escribe sobre el correo, en el editor. Uno que ya salió se muestra como quedó.

import { useId } from "react";
import { useNavigate } from "react-router-dom";

import type { EventoDelCalendario } from "../../../../api/materialCorreoCronograma";
import type { MailPlatform, MailSend, MailTemplate } from "../../../../api/materialMail";
import { CampoFecha } from "../../../../components/CampoFecha";
import { EstadoChip } from "../../../../components/EstadoChip";
import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { fechaDia } from "../../../../lib/formatoFecha";
import { PencilLine, Send, Trash2 } from "../../../../vendor/lucide-react";
import { CampoDeTexto } from "../CampoDeTexto";
import type { LecturaDelEnvio } from "../estadoDelEnvio";
import {
  LARGO_ASUNTO, LARGO_ETIQUETA, ROTULO_DE_AUDIENCIA, aQuienVa, asuntoDelEnvio, audienciasDeRecordatorio, avisosDeFechas,
} from "../modeloEnvios";
import { motivoParaEvitar } from "./planDeEnvios";

type Props = {
  envio: MailSend;
  envios: readonly MailSend[];
  plantilla: Pick<MailTemplate, "subject" | "preheader">;
  plataforma: MailPlatform | null;
  lectura: LecturaDelEnvio | null;
  /** El día en que salió (vacío si no se sabe cuál); `null` si no ha salido. */
  salida: string | null;
  eventos: readonly EventoDelCalendario[];
  hrefEditor: string;
  onEditar: (cambio: Partial<Omit<MailSend, "send_id" | "kind">>) => void;
  onQuitar: () => void;
};

export function DetalleDeEnvio({ envio, envios, plantilla, plataforma, lectura, salida, eventos, hrefEditor, onEditar, onQuitar }: Props) {
  const navigate = useNavigate();
  const id = useId();
  const titulo = <><Send size={16} aria-hidden /> {envio.label}</>;
  const estado = lectura ? <EstadoChip label={lectura.rotulo} tone={lectura.tono} /> : null;

  if (salida !== null) {
    return (
      <Panel className="rec-envdet" title={titulo} actions={estado} data-qa-geometry-member>
        <dl className="rec-calenv-datos">
          <dt>Salida</dt><dd>{salida ? fechaDia(salida) : "Sin fecha registrada"}</dd>
          <dt>Destinatarios</dt><dd>{aQuienVa(envio, plataforma)}</dd>
          <dt>Asunto</dt><dd>{asuntoDelEnvio(envio, plantilla) || "Sin asunto"}</dd>
        </dl>
      </Panel>
    );
  }

  const avisoDeFecha = avisosDeFechas(envios).find((a) => a.sendId === envio.send_id)?.detalle ?? "";
  const vencida = lectura?.avisos.find((a) => a.clave === "fecha_pasada" || a.clave === "tras_el_cierre")?.texto;
  const porEvitar = envio.date ? motivoParaEvitar(envio.date, eventos) : "";
  const recordatorio = envio.kind === "recordatorio";
  const audiencias = audienciasDeRecordatorio(plataforma);

  return (
    <Panel className="rec-envdet" title={titulo} actions={estado} data-qa-geometry-member>
      <div className="rec-envdet-campos">
        <span className="rec-envdet-campo">
          <span className="rec-mail-campo-rotulo">Fecha prevista</span>
          <CampoFecha value={envio.date ?? ""} onChange={(date) => onEditar({ date })} aria-label={`Fecha prevista de ${envio.label}`} quitable />
          {avisoDeFecha ? <span className="rec-envdet-aviso" role="status">{avisoDeFecha}</span> : null}
          {vencida ? <span className="rec-envdet-aviso" role="status">{vencida}.</span> : null}
          {porEvitar ? <span className="rec-envdet-aviso" role="status">{porEvitar}.</span> : null}
        </span>
        {recordatorio && audiencias.length > 1 ? (
          <span className="rec-envdet-campo">
            <label className="rec-mail-campo-rotulo" htmlFor={`${id}-quien`}>Destinatarios</label>
            <PulsoSelect
              id={`${id}-quien`}
              size="sm"
              value={envio.audience}
              onValueChange={(v) => onEditar({ audience: v as MailSend["audience"] })}
              options={audiencias.map((a) => ({ value: a, label: ROTULO_DE_AUDIENCIA[a] }))}
            />
          </span>
        ) : null}
        <CampoDeTexto label="Nombre" valor={envio.label} maximo={LARGO_ETIQUETA} onCambio={(label) => onEditar({ label })} />
        <CampoDeTexto
          label="Asunto"
          valor={envio.subject ?? ""}
          placeholder={plantilla.subject || "El del correo"}
          maximo={LARGO_ASUNTO}
          onCambio={(subject) => onEditar({ subject })}
        />
        <CampoDeTexto
          label="Texto de vista previa"
          valor={envio.preheader ?? ""}
          placeholder={plantilla.preheader || "El del correo"}
          maximo={140}
          onCambio={(preheader) => onEditar({ preheader })}
        />
        <div className="rec-envdet-pie">
          <PulsoButton variant="secondary" size="sm" onClick={() => navigate(hrefEditor)}>
            <PencilLine size={14} aria-hidden /> {envio.opening?.trim() ? "Editar la apertura" : "Escribir una apertura"}
          </PulsoButton>
          {recordatorio ? (
            <PulsoButton variant="ghost" size="sm" onClick={onQuitar}>
              <Trash2 size={14} aria-hidden /> Quitar
            </PulsoButton>
          ) : null}
        </div>
      </div>
    </Panel>
  );
}

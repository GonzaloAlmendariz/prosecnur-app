// La ficha de una persona de la lista (`?panel=contacto&foco=<fila>`). Sirve para atender a quien escribe que no le llegó
// el correo: si recibe y por qué no, su enlace para copiarlo, si ya respondió y qué pasó con cada envío.
// La dirección lleva la fila de la lista, nunca el correo.

import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { MOTIVOS_NO_CONTACTAR, apiFichaDePersona, type EnvioDeLaPersona, type FichaDePersona, type MotivoNoContactar } from "../../../../api/mailDestinatarios";
import { CargaDeBloque } from "../../../../components/CargaDeBloque";
import { EstadoChip } from "../../../../components/EstadoChip";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { Sideover } from "../../../../components/Sideover";
import { toast } from "../../../../components/toasterStore";
import { fechaConHora, fechaCorta } from "../../../../lib/formatoFecha";
import { copiarTexto } from "../../../../lib/portapapeles";
import { Copy, CircleUserRound } from "../../../../vendor/lucide-react";
import { CAUSA_DEL_RENGLON, ROTULO_DEL_RENGLON } from "../cuentaDeDestinatarios";
import "./fichaDeContacto.css";
import { mensajeDeError } from "../../../../components/errorPresentation";

type Props = {
  campaignId: string;
  /** Fila de la lista; `null` con la ficha cerrada. */
  fila: number | null;
  /** Sube al volver a leer la lista: la ficha se vuelve a leer con ella. */
  refresco: number;
  hrefMonitoreo: string;
  guardando: boolean;
  onMarcar: (correos: readonly string[], motivo: MotivoNoContactar | null) => Promise<void>;
  onCerrar: () => void;
};

const OPCIONES = (Object.keys(MOTIVOS_NO_CONTACTAR) as MotivoNoContactar[]).map((value) => ({ value, label: MOTIVOS_NO_CONTACTAR[value] }));

export function respuestaDeLaFicha(f: Pick<FichaDePersona, "respondio" | "a_medias" | "respondio_en">): string {
  if (f.respondio === null) return "Todavía no se leyó quién respondió";
  if (f.respondio) return f.respondio_en ? `Respondió el ${fechaConHora(f.respondio_en) || f.respondio_en}` : "Respondió";
  return f.a_medias ? "Dejó la encuesta a medias" : "Sin respuesta";
}

const ENTREGA: Record<EnvioDeLaPersona["entrega"], string> = {
  entregado: "Entregado",
  rebote: "Rebotó: la dirección no existe o no acepta correos",
  rebote_temporal: "Rebote temporal: el buzón no aceptó el correo ese día",
};

export function resultadoDelEnvio(e: EnvioDeLaPersona): string {
  if (e.baja) return "Se dio de baja en este correo";
  if (e.entrega !== "entregado") return ENTREGA[e.entrega];
  return e.clic ? "Abrió la encuesta" : e.abrio ? "Abrió el correo" : ENTREGA.entregado;
}

export function FichaDeContacto({ campaignId, fila, refresco, hrefMonitoreo, guardando, onMarcar, onCerrar }: Props) {
  const [ficha, setFicha] = useState<FichaDePersona | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (fila === null) return undefined;
    const corte = new AbortController();
    apiFichaDePersona(campaignId, fila, corte.signal)
      .then((f) => { if (!corte.signal.aborted) { setFicha(f); setError(""); } })
      .catch((e: unknown) => { if (!corte.signal.aborted) setError(mensajeDeError(e, "No se pudo leer la ficha.")); });
    return () => corte.abort();
  }, [campaignId, fila, refresco]);

  const vista = ficha && ficha.fila === fila ? ficha : null;
  return (
    <Sideover
      open={fila !== null}
      onOpenChange={(abierta) => { if (!abierta) onCerrar(); }}
      title={vista?.nombre || vista?.correo || "Ficha de la persona"}
      subtitle={vista?.nombre ? vista.correo : undefined}
      icon={<CircleUserRound size={18} aria-hidden />}
      closeLabel="Cerrar la ficha"
    >
      {vista ? (
        <ContenidoDeLaFicha ficha={vista} hrefMonitoreo={hrefMonitoreo} guardando={guardando} onMarcar={onMarcar} />
      ) : error ? (
        <p className="rec-contactos-error" role="alert">{error}</p>
      ) : (
        <CargaDeBloque label="Leyendo la ficha" />
      )}
    </Sideover>
  );
}

function Dato({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <section className="rec-ficha-seccion">
      <h3>{rotulo}</h3>
      {children}
    </section>
  );
}

export function ContenidoDeLaFicha({ ficha, hrefMonitoreo, guardando, onMarcar }: Pick<Props, "hrefMonitoreo" | "guardando" | "onMarcar"> & { ficha: FichaDePersona }) {
  const [motivo, setMotivo] = useState<MotivoNoContactar | "">("");
  const { renglon, no_contactar: marca, enlace } = ficha;
  const causa = renglon ? CAUSA_DEL_RENGLON[renglon] : undefined;
  const copiar = () => {
    copiarTexto(enlace).then(
      () => toast.exito("Enlace copiado"),
      () => toast.error("No se pudo copiar", { detalle: "Selecciona el enlace y cópialo a mano." }),
    );
  };
  return (
    <div className="rec-ficha">
      <Dato rotulo="Invitación">
        {renglon ? <EstadoChip label={ROTULO_DEL_RENGLON[renglon]} tone={renglon === "reciben" ? "success" : "warn"} /> : null}
        {causa ? <p className="rec-contactos-nota">{causa}</p> : null}
      </Dato>

      <Dato rotulo="Enlace personal">
        {enlace ? (
          <div className="rec-ficha-enlace">
            <code>{enlace}</code>
            <PulsoButton variant="secondary" size="sm" onClick={copiar}><Copy size={14} aria-hidden /> Copiar</PulsoButton>
          </div>
        ) : (
          <p className="rec-contactos-nota">Sin enlace. Se crea con "Generar enlaces".</p>
        )}
      </Dato>

      <Dato rotulo="Respuesta"><p>{respuestaDeLaFicha(ficha)}</p></Dato>

      <Dato rotulo="Envíos">
        {ficha.envios.length ? (
          <ol className="rec-ficha-envios">
            {ficha.envios.map((e) => (
              <li key={`${e.enviado_at}-${e.envio}`} data-tono={e.entrega !== "entregado" || e.baja ? "aviso" : undefined}>
                <span><b>{e.envio}</b> {e.enviado_at ? <small>{fechaConHora(e.enviado_at)}</small> : null}</span>
                <span>{resultadoDelEnvio(e)}</span>
              </li>
            ))}
          </ol>
        ) : null}
        <p className="rec-contactos-nota">
          {ficha.envios_leidos_en ? (
            <>{ficha.envios.length ? "Leídos" : "Sin envíos a esta persona, según lo leído"} de Mailchimp el {fechaConHora(ficha.envios_leidos_en)}.</>
          ) : (
            <>Los envíos de Mailchimp se leen en <Link to={hrefMonitoreo}>Monitoreo › Control › Correo</Link>.</>
          )}
        </p>
      </Dato>

      <Dato rotulo="No contactar">
        {marca ? (
          <div className="rec-ficha-marca">
            <p>{MOTIVOS_NO_CONTACTAR[marca.motivo]}{marca.en ? `, desde el ${fechaCorta(marca.en)}` : ""}</p>
            <PulsoButton variant="secondary" size="sm" disabled={guardando} onClick={() => void onMarcar([ficha.correo], null)}>Volver a contactar</PulsoButton>
          </div>
        ) : (
          <>
            <div className="rec-ficha-marca">
              <PulsoSelect size="sm" ariaLabel="Motivo para no contactar" placeholder="Motivo" value={motivo || undefined} options={OPCIONES} onValueChange={(v) => setMotivo(v as MotivoNoContactar)} />
              <PulsoButton
                variant="secondary"
                size="sm"
                disabled={!motivo || guardando}
                title={motivo ? undefined : "Falta elegir el motivo"}
                onClick={() => { if (motivo) void onMarcar([ficha.correo], motivo).then(() => setMotivo("")); }}
              >
                No contactar
              </PulsoButton>
            </div>
            <p className="rec-contactos-nota">Deja de recibir en todas las campañas de correo del estudio.</p>
          </>
        )}
      </Dato>
    </div>
  );
}

// Paso 9 de Envío por Mailchimp (solo con recordatorios): antes de crear cada recordatorio, lee de la plataforma de
// la encuesta quién ya respondió y le pone en Mailchimp la etiqueta que el recordatorio excluye. Reusa la tarjeta de
// Seguimiento (SincronizarRespuestas) con la conexión y la audiencia que ya eligió el recorrido.

import { useEffect, useState } from "react";

import { apiGuardarConfigSeguimiento } from "../../../../api/mailSeguimiento";
import { apiOpcionesDeSincronizacion, type OpcionesDeSincronizacion } from "../../../../api/mailchimpSync";
import type { EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { LoadingBlock } from "../../../../components/States";
import { fechaConHora } from "../../../../lib/formatoFecha";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { SincronizarRespuestas } from "../SincronizarRespuestas";
import { textoDeError } from "./useAccion";

type Props = { estado: EstadoDeLaRuta; onCambio: () => void };

export function PasoRespuestas({ estado, onCambio }: Props) {
  const [opciones, setOpciones] = useState<OpcionesDeSincronizacion | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let vivo = true;
    apiOpcionesDeSincronizacion(estado.campaign_id)
      .then((o) => { if (vivo) setOpciones(o); })
      .catch((e) => { if (vivo) setError(textoDeError(e, "No se pudieron leer las conexiones.")); });
    return () => { vivo = false; };
  }, [estado.campaign_id]);

  const [archivar, setArchivar] = useState(estado.seguimiento.archivar);
  useEffect(() => { setArchivar(estado.seguimiento.archivar); }, [estado.seguimiento.archivar]);
  const guardarArchivar = (valor: boolean) => {
    setArchivar(valor);
    setError("");
    apiGuardarConfigSeguimiento({ archivar: valor })
      .then(onCambio)
      .catch((e) => { setArchivar(!valor); setError(textoDeError(e, "No se pudo guardar.")); });
  };

  const n = estado.contactos.respondieron;
  return (
    <div className="rec-ruta-bloque">
      <p className="rec-ruta-texto">
        Los recordatorios van solo a quien no respondió. La app lee las respuestas de la encuesta, busca a cada persona
        por su enlace y la marca en Mailchimp con la etiqueta "{estado.seguimiento.tag}", que el recordatorio excluye.
      </p>
      {n != null ? (
        <p className="rec-ruta-texto is-listo">
          {formatoConteo(n)} {n === 1 ? "persona respondió" : "personas respondieron"}
          {estado.seguimiento.ultima_at ? `, actualizado ${fechaConHora(estado.seguimiento.ultima_at)}` : ""}.
        </p>
      ) : null}
      {error ? <p className="rec-ruta-error" role="alert">{error}</p> : null}
      {!opciones && !error ? <LoadingBlock label="Leyendo las conexiones" /> : null}
      {opciones ? (
        <SincronizarRespuestas
          campana={estado.campaign_id}
          incrustado={{ opciones, audiencia: estado.audiencia.list_id, etiqueta: estado.seguimiento.tag, archivar, onArchivar: guardarArchivar }}
          onActualizado={onCambio}
        />
      ) : null}
    </div>
  );
}

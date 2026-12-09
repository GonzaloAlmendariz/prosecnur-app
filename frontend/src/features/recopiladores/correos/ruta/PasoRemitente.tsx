// Paso 3 de Envío por Mailchimp: quién firma el envío y a qué correo se responde. Se guarda en el proyecto (antes
// vivía solo en el equipo de quien creaba el borrador) y se compara con los dominios verificados de la cuenta:
// un correo de respuesta de otro dominio hace que Mailchimp muestre un aviso y baja la entrega.

import { apiGuardarRemitente, type EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { Alert } from "../../../../components/Alert";
import { PulsoButton } from "../../../../components/PulsoButton";
import { Loader2 } from "../../../../vendor/lucide-react";
import { guardarRemitente } from "../mailchimpPorApiModel";
import { CamposDelRemitente, usePie } from "./CamposDelPie";
import { useAccion } from "./useAccion";

type Props = { estado: EstadoDeLaRuta; onCambio: () => void };

export function PasoRemitente({ estado, onCambio }: Props) {
  const pie = usePie(estado.remitente);
  const accion = useAccion();
  const { from_name, reply_to } = pie.valores;
  const remitenteFalta = !from_name.trim() ? "Escribe el nombre del remitente."
    : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reply_to.trim()) ? "Escribe un correo de respuesta válido." : "";
  const sinCambios = from_name.trim() === estado.remitente.from_name && reply_to.trim() === estado.remitente.reply_to;
  const verificados = (estado.dominios ?? []).filter((d) => d.verificado).map((d) => d.dominio);

  const guardar = () => void accion.correr(async () => {
    await apiGuardarRemitente({ from_name: from_name.trim(), reply_to: reply_to.trim() });
    guardarRemitente({ from_name, reply_to });
    onCambio();
  }, "No se pudo guardar el remitente.");

  return (
    <form className="rec-ruta-bloque" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
      <CamposDelRemitente pie={pie} deshabilitado={accion.corriendo} />
      {estado.remitente_verificado === false ? (
        <Alert kind="warn">
          {verificados.length
            ? `Usa un correo de ${verificados.length === 1 ? "este dominio verificado" : "uno de estos dominios verificados"}: ${verificados.join(", ")}.`
            : "La cuenta de Mailchimp no tiene dominios verificados. Quien administra la cuenta lo verifica en Mailchimp, en Website, Domains."}
          {" "}Con otro dominio, Mailchimp cambia el remitente y el correo puede llegar a correo no deseado.
        </Alert>
      ) : null}
      <div className="rec-ruta-acciones">
        <PulsoButton type="submit" variant="primary" size="sm" disabled={accion.corriendo || Boolean(remitenteFalta) || sinCambios}
          title={remitenteFalta || (sinCambios ? "Sin cambios por guardar." : undefined)}>
          {accion.corriendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : null}
          Guardar el remitente
        </PulsoButton>
      </div>
      {accion.error ? <p className="rec-ruta-error" role="alert">{accion.error}</p> : null}
    </form>
  );
}

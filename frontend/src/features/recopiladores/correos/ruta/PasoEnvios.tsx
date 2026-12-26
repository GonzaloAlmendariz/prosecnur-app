// Paso 8 de Envío por Mailchimp: un borrador por envío (la invitación y cada recordatorio), creado en la audiencia
// con la etiqueta del público y el remitente del estudio. La app no envía ni programa (ADR 0110 §2): el borrador se
// abre en Mailchimp, se revisa y ahí se pulsa Send o Schedule. Al volver, el paso lee si quedó programado o enviado.

import type { EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { FilaDeEnvio } from "./FilaDeEnvio";
import { InvitacionDeIngresos } from "./InvitacionDeIngresos";
import { campanaEnviada, cargaVigente, remitenteListo } from "./modeloRuta";

type Props = { estado: EstadoDeLaRuta; onCambio: () => void };

export function PasoEnvios({ estado, onCambio }: Props) {
  const enviada = campanaEnviada(estado);
  const falta = enviada ? "" : !cargaVigente(estado) ? "Sube los contactos a Mailchimp (paso 7)."
    : !remitenteListo(estado) ? "Completa el remitente (paso 3)." : "";
  return (
    <div className="rec-ruta-bloque">
      {enviada ? null : <p className="rec-ruta-texto">
        Cada envío de la campaña, la invitación y cada recordatorio, se crea como borrador en Mailchimp. La app no lo
        envía: ábrelo en Mailchimp, revísalo y pulsa Send, o Schedule para la fecha del envío.
      </p>}
      {falta ? <p className="rec-ruta-nota">{falta}</p> : null}
      <ul className="rec-ruta-envios">
        {estado.envios.map((s) => (
          <FilaDeEnvio key={s.send_id} envio={s} estado={estado} bloqueado={falta} onCambio={onCambio}>
            {s.kind === "invitacion" && estado.ingresos ? (
              <InvitacionDeIngresos ingresos={estado.ingresos} estado={estado} bloqueado={falta} onCambio={onCambio} />
            ) : null}
          </FilaDeEnvio>
        ))}
      </ul>
    </div>
  );
}

// Paso 4 de Envío por Mailchimp: la lista del estudio y las etiquetas con que sube. La lista se importa en
// Personas (editor) y el grupo de control se elige en Origen › Reglas; aquí se ve lo que hay y se abre cada uno.

import type { EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { ArrowRight, ListChecks, Users } from "../../../../vendor/lucide-react";
import { verEnContactos } from "../contactos/store";
import { MotivosFuera } from "../MotivosFuera";
import type { IrA } from "./tipos";

type Props = { estado: EstadoDeLaRuta; irA: IrA };

export function PasoContactos({ estado, irA }: Props) {
  const c = estado.contactos;
  const r = estado.reglas;
  const { cuenta } = estado;
  const filas: [string, string][] = [
    ["Reciben la invitación", `${formatoConteo(cuenta?.reciben ?? c.se_cargan)} de ${formatoConteo(c.importados)} importados`],
    ["Etiqueta del público en Mailchimp", estado.etiqueta_publico ? `"${estado.etiqueta_publico}"` : "Sin etiqueta"],
    ["Grupo de control", r.control_activo ? `${formatoConteo(r.control_personas)} con la etiqueta "${r.control_etiqueta}", no reciben ningún envío` : "Sin grupo de control"],
  ];
  if (r.siempre_personas > 0) filas.push(["Siempre reciben", formatoConteo(r.siempre_personas)]);
  return (
    <div className="rec-ruta-bloque">
      {c.importados > 0 ? (
        <dl className="rec-ruta-datos">
          {filas.map(([k, v]) => (
            <div key={k} className="rec-ruta-dato"><dt>{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
      ) : (
        <p className="rec-ruta-texto">
          Importa el Excel o CSV del cliente: una fila por persona, con su correo y los datos que el correo usa
          (nombre, carrera, sexo). Cada columna que el correo usa sube a Mailchimp como un campo.
        </p>
      )}
      {cuenta ? (
        <MotivosFuera cuenta={cuenta} onVer={(motivo) => { verEnContactos(estado.campaign_id, motivo); irA("preparacion", "contactos"); }} />
      ) : null}
      <p className="rec-ruta-nota">
        La etiqueta del público es el actor de la campaña: todos sus contactos la reciben y cada envío va solo a ella.
      </p>
      <div className="rec-ruta-acciones">
        <PulsoButton variant={c.importados ? "secondary" : "primary"} size="sm" onClick={() => irA("preparacion", "contactos", undefined, { abrirSelectorDeLista: true })}>
          <Users size={14} aria-hidden /> {c.importados ? "Cambiar la lista" : "Importar la lista"}
        </PulsoButton>
        <PulsoButton variant="secondary" size="sm" onClick={() => irA("preparacion", "reglas")}>
          <ListChecks size={14} aria-hidden /> Grupo de control y siempre reciben
        </PulsoButton>
        {c.importados ? (
          <PulsoButton variant="ghost" size="sm" onClick={() => irA("preparacion", "contactos")}>
            Ver los contactos <ArrowRight size={14} aria-hidden />
          </PulsoButton>
        ) : null}
      </div>
    </div>
  );
}

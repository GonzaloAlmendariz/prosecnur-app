// Remitente y datos de contacto que Mailchimp pide al crear una audiencia. La dirección sale en el pie de cada
// correo (la exige la ley antispam que Mailchimp aplica); el remitente y el correo de respuesta van luego en cada
// borrador. Se guardan en el proyecto, no en este equipo.

import { useState } from "react";

import type { Remitente } from "../../../../api/mailchimpRuta";
import { PulsoField, PulsoFieldRow } from "../../../../components/PulsoField";
import { PulsoInput } from "../../../../components/PulsoInput";
import { RemitenteDeOtroEstudio } from "../RemitenteDeOtroEstudio";

const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type Pie = {
  valores: Remitente;
  poner: (k: keyof Remitente, v: string) => void;
  completo: boolean;
  /** Lo primero que falta, en una línea; vacío si está todo. */
  falta: string;
};

/** Lo guardado en el proyecto. */
export function usePie(guardado: Remitente): Pie {
  const [valores, setValores] = useState<Remitente>(guardado);
  const falta = !valores.from_name.trim() ? "Escribe el nombre del remitente."
    : !CORREO.test(valores.reply_to.trim()) ? "Escribe un correo de respuesta válido."
      : !valores.empresa.trim() ? "Escribe la organización."
        : !valores.direccion.trim() ? "Escribe la dirección."
          : !valores.ciudad.trim() ? "Escribe la ciudad."
            : !/^[A-Za-z]{2}$/.test(valores.pais.trim()) ? "El país va como código de dos letras (PE para Perú)." : "";
  return { valores, poner: (k, v) => setValores((x) => ({ ...x, [k]: v })), completo: !falta, falta };
}

export function CamposDelRemitente({ pie, deshabilitado }: { pie: Pie; deshabilitado: boolean }) {
  const v = pie.valores;
  return (
    <>
    {!v.from_name.trim() && !v.reply_to.trim() ? (
      <RemitenteDeOtroEstudio deshabilitado={deshabilitado} onUsar={(r) => { pie.poner("from_name", r.from_name); pie.poner("reply_to", r.reply_to); }} />
    ) : null}
    <PulsoFieldRow className="rec-ruta-rejilla" geometryGroup="material-campo/correo/entrega/mailchimp/remitente">
      <PulsoField label="Remitente" hint="El nombre que ve la persona en su bandeja.">
        <PulsoInput value={v.from_name} maxLength={100} placeholder="Equipo del estudio" autoComplete="organization"
          disabled={deshabilitado} onChange={(e) => pie.poner("from_name", e.target.value)} />
      </PulsoField>
      <PulsoField label="Correo de respuesta" hint="Del dominio verificado en Mailchimp.">
        <PulsoInput value={v.reply_to} type="email" maxLength={200} placeholder="encuestas@tu-dominio.org"
          autoComplete="email" disabled={deshabilitado} onChange={(e) => pie.poner("reply_to", e.target.value)} />
      </PulsoField>
    </PulsoFieldRow>
    </>
  );
}

export function CamposDelPie({ pie, deshabilitado }: { pie: Pie; deshabilitado: boolean }) {
  const v = pie.valores;
  return (
    <>
      <CamposDelRemitente pie={pie} deshabilitado={deshabilitado} />
      <PulsoFieldRow className="rec-ruta-rejilla" geometryGroup="material-campo/correo/entrega/mailchimp/pie">
        <PulsoField label="Organización">
          <PulsoInput value={v.empresa} maxLength={100} placeholder="Nombre de la organización"
            disabled={deshabilitado} onChange={(e) => pie.poner("empresa", e.target.value)} />
        </PulsoField>
        <PulsoField label="Dirección" hint="Va en el pie de cada correo.">
          <PulsoInput value={v.direccion} maxLength={200} placeholder="Calle, número y distrito"
            autoComplete="street-address" disabled={deshabilitado} onChange={(e) => pie.poner("direccion", e.target.value)} />
        </PulsoField>
        <PulsoField label="Ciudad">
          <PulsoInput value={v.ciudad} maxLength={100} placeholder="Lima" disabled={deshabilitado}
            onChange={(e) => pie.poner("ciudad", e.target.value)} />
        </PulsoField>
        <PulsoField label="País" hint="Código de dos letras.">
          <PulsoInput value={v.pais} maxLength={2} placeholder="PE" disabled={deshabilitado}
            onChange={(e) => pie.poner("pais", e.target.value.toUpperCase())} />
        </PulsoField>
      </PulsoFieldRow>
    </>
  );
}

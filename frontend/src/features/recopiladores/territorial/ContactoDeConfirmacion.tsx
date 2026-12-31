// Credenciales y carta: a quién llama o escribe un vecino para comprobar la identidad del encuestador. Tres campos en
// una fila sobre los documentos. El nombre se propone de los supervisores de campo; el teléfono y el correo los
// escribe siempre una persona. Lo que queda vacío sale en blanco, para llenar a mano.

import { useEffect, useState, type FormEvent } from "react";

import { apiContactoTerritorialGuardar, SIN_CONTACTO, type ContactoDeConfirmacion as Contacto } from "../../../api/contactoTerritorial";
import { mensajeDeError } from "../../../components/errorPresentation";
import { EstadoChip } from "../../../components/EstadoChip";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { camposEnBlanco, mismoContacto } from "./modeloContacto";

type Props = {
  campaignId: string;
  /** Lo guardado; `null` mientras se lee. */
  guardado: Contacto | null;
  /** El supervisor de campo que ya figura en las fichas. */
  propuesto: string;
  onGuardado: (contacto: Contacto) => void;
};

export function ContactoDeConfirmacion({ campaignId, guardado, propuesto, onGuardado }: Props) {
  const [borrador, setBorrador] = useState<Contacto>(SIN_CONTACTO);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const hayGuardado = guardado !== null && !mismoContacto(guardado, SIN_CONTACTO);
  const proponer = !hayGuardado && Boolean(propuesto);

  useEffect(() => {
    if (!guardado) return;
    setBorrador(mismoContacto(guardado, SIN_CONTACTO) ? { ...SIN_CONTACTO, nombre: propuesto } : guardado);
  }, [guardado, propuesto]);

  const guardar = (contacto: Contacto) => {
    setOcupado(true);
    setError("");
    apiContactoTerritorialGuardar(campaignId, contacto)
      .then(onGuardado)
      .catch((e: unknown) => setError(mensajeDeError(e, "No se pudo guardar el contacto.")))
      .finally(() => setOcupado(false));
  };
  const enviar = (e: FormEvent) => { e.preventDefault(); guardar(borrador); };
  const campo = (clave: keyof Contacto) => ({
    size: "sm" as const,
    value: borrador[clave],
    disabled: guardado === null || ocupado,
    onChange: (e: { target: { value: string } }) => setBorrador((b) => ({ ...b, [clave]: e.target.value })),
  });
  const enBlanco = guardado ? camposEnBlanco(guardado) : [];
  const vacio = mismoContacto(borrador, SIN_CONTACTO);

  return (
    <form className="rec-terr-contacto" onSubmit={enviar} aria-labelledby="rec-terr-contacto-titulo" noValidate>
      <header>
        <h2 id="rec-terr-contacto-titulo">Contacto de confirmación</h2>
        {guardado ? (
          <EstadoChip
            label={!hayGuardado ? "En blanco" : enBlanco.length ? `Sin ${enBlanco.join(" ni ")}` : "En las cartas y credenciales"}
            tone={!hayGuardado ? "neutral" : enBlanco.length ? "warn" : "success"}
          />
        ) : null}
      </header>
      <div className="rec-terr-contacto-fila">
        <PulsoFieldRow geometryGroup="material-campo/territorial/credenciales/contacto">
          <PulsoField label="Nombre" labelDetail={proponer && borrador.nombre === propuesto ? "propuesto, supervisor de campo" : undefined}>
            <PulsoInput {...campo("nombre")} maxLength={80} autoComplete="off" />
          </PulsoField>
          <PulsoField label="Teléfono">
            <PulsoInput {...campo("telefono")} type="tel" maxLength={24} autoComplete="off" />
          </PulsoField>
          <PulsoField label="Correo">
            <PulsoInput {...campo("correo")} type="email" maxLength={80} autoComplete="off" />
          </PulsoField>
        </PulsoFieldRow>
        <span className="rec-terr-contacto-acciones">
          <PulsoButton type="submit" variant="secondary" size="sm" disabled={guardado === null || ocupado || vacio || mismoContacto(borrador, guardado)}>
            {ocupado ? "Guardando" : "Usar este contacto"}
          </PulsoButton>
          {hayGuardado ? <PulsoButton type="button" variant="ghost" size="sm" disabled={ocupado} onClick={() => guardar(SIN_CONTACTO)}>Dejar en blanco</PulsoButton> : null}
        </span>
      </div>
      {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
    </form>
  );
}

// Entrega al equipo › Sheets propio: el libro construido en un Sheets del estudio, pegando su enlace. Material crea las
// pestañas que faltan; una que ya existe es del equipo y no se toca: la respuesta lo dice. Un enlace que es el Sheets de
// control de Monitoreo se rechaza en el backend (409) con su motivo.

import { useState } from "react";

import { apiMaterialTelefonicaSheets, type BarridoEnSheets as Resultado } from "../../../api/materialTelefonica";
import { mensajeDeError } from "../../../components/errorPresentation";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";

const ACCION = { sembrada: "creada", respetada: "ya existía, sin tocar" } as const;

type Props = {
  campaignId: string;
  sensibles: string[];
  /** La pestaña nueva nace con los casos de la campaña. */
  conCasos?: boolean;
  /** Tras construir, la campaña se relee para que los pasos digan el estado nuevo. */
  onHecho?: () => void;
};

export function BarridoEnSheets({ campaignId, sensibles, conCasos = false, onHecho }: Props) {
  const [enlace, setEnlace] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [hecho, setHecho] = useState<Resultado | null>(null);
  const construir = () => {
    setOcupado(true);
    setError("");
    apiMaterialTelefonicaSheets(campaignId, enlace.trim(), conCasos)
      .then((r) => { setHecho(r); onHecho?.(); })
      .catch((e: unknown) => setError(mensajeDeError(e, "No se pudo construir el barrido en el Sheets.")))
      .finally(() => setOcupado(false));
  };
  return (
    <div className="rec-tel-construir">
      <div className="rec-terr-fila">
        <PulsoInput
          aria-label="Enlace del Sheets del barrido"
          placeholder="Enlace de un Sheets nuevo, solo para el barrido"
          value={enlace}
          onChange={(e) => setEnlace(e.target.value)}
          disabled={ocupado}
          invalid={Boolean(error)}
        />
        <PulsoButton variant="secondary" size="sm" disabled={ocupado || !enlace.trim()} onClick={construir}>
          {ocupado ? "Creando las pestañas" : "Crear las pestañas"}
        </PulsoButton>
      </div>
      {sensibles.length ? <p className="rec-terr-nota">Las columnas sensibles ({sensibles.join(", ")}) no se copian.</p> : null}
      {hecho ? (
        <ul className="rec-tel-lista" role="status">
          {hecho.hojas.map((h) => (
            <li key={h.hoja}>{h.hoja}: {ACCION[h.accion]}{h.accion === "sembrada" && h.filas ? ` (${h.filas.toLocaleString("es-PE")} ${h.filas === 1 ? "fila" : "filas"})` : ""}</li>
          ))}
        </ul>
      ) : null}
      {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
    </div>
  );
}

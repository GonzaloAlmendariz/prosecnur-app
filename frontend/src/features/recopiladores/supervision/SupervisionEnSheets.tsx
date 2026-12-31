// Entrega › la base del lote en su propio Sheets (Gonzalo: «Fórmula en el Sheets»). Nombre y teléfono llegan
// por fórmula desde el barrido; Material no los guarda. Monitoreo lee de aquí las tres columnas fijas.

import { useState } from "react";

import { apiSupervisionSheets, type SupervisionEnSheets as Resultado } from "../../../api/materialSupervision";
import { mensajeDeError } from "../../../components/errorPresentation";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { ExternalLink, FileSpreadsheet } from "../../../vendor/lucide-react";

const ACCION = { sembrada: "creada", respetada: "ya existía, sin tocar" } as const;

export function SupervisionEnSheets({ campaignId, loteId }: { campaignId: string; loteId: string }) {
  const [enlace, setEnlace] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [hecho, setHecho] = useState<Resultado | null>(null);
  const construir = () => {
    setOcupado(true);
    setError("");
    apiSupervisionSheets(campaignId, enlace.trim())
      .then(setHecho)
      .catch((e: unknown) => setError(mensajeDeError(e, "No se pudo construir la supervisión en el Sheets.")))
      .finally(() => setOcupado(false));
  };
  return (
    <section className="rec-sup-salida" data-qa-geometry-member aria-labelledby="rec-sup-salida-sheets">
      <h4 id="rec-sup-salida-sheets"><FileSpreadsheet size={14} aria-hidden /> En su propio Sheets</h4>
      <ol className="rec-sup-pasos">
        <li>Un Sheets aparte del barrido, que ven solo los supervisores.</li>
        <li>{`"Construir" crea la pestaña "Supervisión ${loteId}"; si ya existe, no se toca.`}</li>
        <li>La primera vez, en la pestaña "Acceso al barrido", pulsa "Permitir acceso": nombre y teléfono llegan por fórmula.</li>
      </ol>
      <label className="rec-sup-campo">
        <span>Enlace del Sheets</span>
        <PulsoInput
          size="sm"
          placeholder="https://docs.google.com/spreadsheets/d/1AbC/edit"
          value={enlace}
          onChange={(e) => setEnlace(e.target.value)}
          disabled={ocupado}
          invalid={Boolean(error)}
        />
      </label>
      <p className="rec-terr-nota">Vacío, se usa el último Sheets de supervisión.</p>
      <div className="rec-terr-fila">
        <PulsoButton variant="secondary" size="sm" disabled={ocupado} onClick={construir}>{ocupado ? "Construyendo" : "Construir en el Sheets"}</PulsoButton>
      </div>
      {hecho ? (
        <div className="rec-terr-nota" role="status">
          <ul className="rec-tel-lista">
            {hecho.hojas.map((h) => <li key={h.hoja}>{h.hoja}, {ACCION[h.accion]}{h.accion === "sembrada" && h.filas ? ` (${h.filas.toLocaleString("es-PE")} ${h.filas === 1 ? "fila" : "filas"})` : ""}</li>)}
          </ul>
          <a href={hecho.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} aria-hidden /> Abrir el Sheets</a>
        </div>
      ) : null}
      {error ? <p className="rec-terr-error" role="alert">{error}</p> : null}
    </section>
  );
}

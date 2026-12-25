import { useRef } from "react";
import type { CargaMonitoreoHandoffStatus } from "../../../../api/client";
import { AbrirEnModulo } from "../../../../components/AbrirEnModulo";
import { Alert } from "../../../../components/Alert";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { MarcoDelTraslado } from "./MarcoDelTraslado";
import { trasladoDeUnaFuente, type FilaDelTraslado } from "./trasladoModelo";

const COLUMNAS: readonly PulsoTableColumna<FilaDelTraslado>[] = [
  { id: "respuestas", encabezado: "Respuestas", ancho: 380, celda: (f) => (f.id === "efectivas" ? <strong>{f.respuestas}</strong> : f.respuestas) },
  { id: "cantidad", encabezado: "Cantidad", ancho: 100, tipo: "cifra", celda: (f) => formatoConteo(f.cantidad) },
  { id: "destino", encabezado: "Destino", ancho: 170, celda: (f) => (f.entra ? "Entran a la base" : "Quedan fuera") },
];

/** Traslado de aulas, telefónico y territorial: una base con las respuestas que cuentan en Monitoreo. */
export function TrasladoDeUnaFuente({ estado, fuenteId, ocupado, onFuente, onTraer, onSubirFormulario }: {
  estado: CargaMonitoreoHandoffStatus;
  fuenteId: string | null;
  ocupado: boolean;
  onFuente: (id: string) => void;
  onTraer: () => void;
  onSubirFormulario: (archivo: File) => void;
}) {
  const archivo = useRef<HTMLInputElement>(null);
  const { titulo, entran, total, filas } = trasladoDeUnaFuente(estado, fuenteId);
  const fuentes = estado.sources ?? [];
  const faltaFormulario = !(estado.source.instrument_source === "local" && estado.source.instrument_available);
  const base = estado.existing_base;
  return (
    <MarcoDelTraslado
      corte={estado.corte}
      titulo={titulo}
      entran={entran}
      total={total}
      pie={entran === 0 ? null : (
        <>
          {base.present ? <span>Reemplaza las {formatoConteo(base.n_filas)} filas de la base actual.</span> : null}
          {faltaFormulario ? <span>Falta el formulario (XLSForm) en el proyecto.</span> : null}
        </>
      )}
      acciones={entran === 0 ? null : (
        <>
          <input
            ref={archivo}
            type="file"
            accept=".xlsx,.xls"
            hidden
            onChange={(e) => {
              const elegido = e.target.files?.[0];
              // Vacío para poder subir otra vez el mismo archivo después de corregirlo.
              e.target.value = "";
              if (elegido) onSubirFormulario(elegido);
            }}
          />
          {faltaFormulario ? (
            <PulsoButton variant="primary" disabled={ocupado} onClick={() => archivo.current?.click()}>Subir el formulario</PulsoButton>
          ) : null}
          <PulsoButton variant={faltaFormulario ? "secondary" : "primary"} disabled={ocupado || faltaFormulario} onClick={onTraer}>
            {entran === 1 ? "Traer 1 respuesta" : `Traer ${formatoConteo(entran)} respuestas`}
          </PulsoButton>
        </>
      )}
    >
      {fuentes.length > 1 ? (
        <PulsoSelect
          ariaLabel="Fuente"
          value={fuenteId ?? fuentes[0].source_id}
          onValueChange={onFuente}
          options={fuentes.map((f) => ({ value: f.source_id, label: `${f.label}, ${formatoConteo(f.counts.processable)} efectivas` }))}
        />
      ) : null}
      <PulsoTable columnas={COLUMNAS} filas={filas} idDeFila={(f) => f.id} ariaLabel="Respuestas del corte" />
      {entran === 0 ? (
        <Alert kind="warn" acciones={<AbrirEnModulo modulo="monitoreo" vista="Modelo" ruta="/monitoreo?seccion=modelo" />}>
          {total === 0
            ? "El corte de Monitoreo no tiene respuestas de esta fuente."
            : "Ninguna respuesta del corte cuenta como efectiva. El criterio se define en Monitoreo, Modelo."}
        </Alert>
      ) : null}
    </MarcoDelTraslado>
  );
}

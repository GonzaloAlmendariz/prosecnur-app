/**
 * La lectura de un estudio del histórico, elegido en el selector "Estudio"
 * (ADR 0146, D-5 b). El de referencia viaja completo en el state; el de otro
 * estudio se pide a GET /historico/estudios/<id> al elegirlo.
 */
import { useEffect, useState } from "react";
import type { CalcMuestraReferenciaAsistencia } from "../../../../api/calcMuestra";
import {
  apiCalcMuestraHistoricoDetalle,
  type CalcMuestraHistorico,
} from "../../../../api/calcMuestraHistorico";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { LoadingBlock } from "../../../../components/States";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { PulsoField } from "../../../../components/PulsoField";
import { BookOpen, History } from "../../../../vendor/lucide-react";
import { Panel } from "../../../../components/Panel";
import { HistoricoEstudioPanel } from "../definicion/HistoricoEstudioPanel";
import { RankingDesempenoCard } from "../definicion/RankingDesempenoCard";
import { etiquetaEstudio } from "./historicoModel";
import { CifrasDeLaLectura } from "./CifrasDeLaLectura";

type Detalle = { clave: string; referencia: CalcMuestraReferenciaAsistencia | null; error: string | null };

export function LecturaDelEstudio({
  historico,
  referencia,
  lecturaId,
  onLectura,
  aulaFrame,
}: {
  historico: CalcMuestraHistorico;
  /** Copia completa del estudio de referencia (state.referencia_asistencia). */
  referencia: CalcMuestraReferenciaAsistencia | null;
  lecturaId: string | null;
  onLectura: (id: string) => void;
  aulaFrame: Parameters<typeof RankingDesempenoCard>[0]["aulaFrame"];
}) {
  const elegido =
    historico.estudios.find((e) => e.id === lecturaId) ??
    historico.estudios.find((e) => e.es_referencia) ??
    null;
  const esReferencia = Boolean(elegido?.es_referencia);
  const clave = elegido ? `${elegido.id}:${elegido.agregado_hash}` : "";
  const [detalle, setDetalle] = useState<Detalle | null>(null);
  const elegidoId = elegido?.id ?? null;

  useEffect(() => {
    if (!elegidoId || esReferencia) return;
    let vivo = true;
    setDetalle({ clave, referencia: null, error: null });
    apiCalcMuestraHistoricoDetalle(elegidoId)
      .then((d) => { if (vivo) setDetalle({ clave, referencia: d.referencia_asistencia, error: null }); })
      .catch((e: unknown) => {
        if (vivo) setDetalle({ clave, referencia: null, error: e instanceof Error ? e.message : "No se pudo leer el estudio." });
      });
    return () => { vivo = false; };
  }, [clave, elegidoId, esReferencia]);

  if (!elegido) return null;
  const lectura = esReferencia ? referencia : detalle?.clave === clave ? detalle.referencia : null;
  const error = !esReferencia && detalle?.clave === clave ? detalle.error : null;

  return (
    <Panel
      className="cmv2-histv-panel cmv2-histv-lectura"
      aria-label="Lectura del estudio"
      data-qa-geometry-group="calc-muestra/historico-lectura"
      data-qa-geometry-contract="intrinsic"
      title={
        <span className="cmv2-histv-titulo">
          <BookOpen size={15} aria-hidden="true" />
          Lectura de {etiquetaEstudio(elegido)}
        </span>
      }
      actions={
        <PulsoField label="Estudio" inline>
          <PulsoSelect
            size="sm"
            value={elegido.id}
            onValueChange={onLectura}
            options={historico.estudios.map((e) => ({
              value: e.id,
              label: e.es_referencia ? `${etiquetaEstudio(e)}, referencia` : etiquetaEstudio(e),
              textValue: etiquetaEstudio(e),
            }))}
          />
        </PulsoField>
      }
    >
      {lectura ? (
        <>
          <CifrasDeLaLectura estudio={elegido} historico={historico} />
          <HistoricoEstudioPanel
            key={elegido.id}
            referencia={lectura}
            sinCifrasDeMeta
            rotulo={esReferencia ? "Estudio de referencia" : "Estudio de comparación"}
          />
          <RankingDesempenoCard referencia={lectura} aulaFrame={aulaFrame} />
        </>
      ) : error ? (
        <div data-qa-geometry-member>
          <EstadoVacio
            icono={<History size={16} aria-hidden="true" />}
            titulo="No se pudo leer este estudio"
            descripcion={error}
          />
        </div>
      ) : esReferencia ? (
        <div data-qa-geometry-member>
          <EstadoVacio
            icono={<History size={16} aria-hidden="true" />}
            titulo="La lectura del estudio de referencia no llegó"
            descripcion="El motor no envió su detalle. Vuelve a abrir el proyecto o elige otro estudio."
          />
        </div>
      ) : (
        <div data-qa-geometry-member>
          <LoadingBlock label="Leyendo el estudio" />
        </div>
      )}
    </Panel>
  );
}

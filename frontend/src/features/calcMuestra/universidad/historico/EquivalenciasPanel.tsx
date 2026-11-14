/**
 * "Equivalencias de facultad" (D16, ADR 0146 punto 7): las facultades de cada
 * estudio que no emparejan con el marco vigente se asignan a una del marco
 * (renombre) o varias a la misma (fusión). Cada cambio se guarda al elegir,
 * con POST /historico/equivalencias, que reemplaza las del estudio en bloque.
 *
 * Mismo marco que "Rendimiento por facultad": Panel del kit con PulsoTable.
 */
import type { CalcMuestraHistorico } from "../../../../api/calcMuestraHistorico";
import { Panel } from "../../../../components/Panel";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { ArrowRightLeft } from "../../../../vendor/lucide-react";
import { fmtInt } from "../../sharedCore";
import { avisosEquivalencia, facultadesDelMarco, filasEquivalencias, type FilaEquivalencia } from "./historicoModel";

const SIN_ASIGNAR = "__sin_asignar";

export function EquivalenciasPanel({
  historico,
  ocupado,
  aviso,
  onAsignar,
}: {
  historico: CalcMuestraHistorico;
  ocupado: boolean;
  /** Por qué no se guardó el último cambio (400 o 409), junto a la tabla. */
  aviso: string | null;
  onAsignar: (estudioId: string, origen: string, destino: string | null) => void;
}) {
  const filas = filasEquivalencias(historico);
  const marco = facultadesDelMarco(historico);
  const avisos = avisosEquivalencia(historico);
  if (!filas.length && !avisos.length) return null;

  const opciones = [
    { value: SIN_ASIGNAR, label: "Sin asignar" },
    ...marco.map((f) => ({ value: f, label: f })),
  ];
  const columnas: PulsoTableColumna<FilaEquivalencia>[] = [
    { id: "estudio", encabezado: "Estudio", ancho: 200, celda: (f) => f.estudio, valor: (f) => f.estudio },
    { id: "origen", encabezado: "Facultad del estudio", ancho: 240, celda: (f) => f.origen, valor: (f) => f.origen },
    {
      id: "sin-pareja",
      encabezado: "Aulas sin pareja",
      ancho: 128,
      tipo: "cifra",
      celda: (f) => fmtInt(f.sinPareja),
      valor: (f) => f.sinPareja,
    },
    {
      id: "destino",
      encabezado: "Facultad del marco",
      ancho: 260,
      celda: (f) => (
        <PulsoSelect
          size="sm"
          value={f.destino ?? SIN_ASIGNAR}
          disabled={ocupado}
          ariaLabel={`Facultad del marco para ${f.origen} en ${f.estudio}`}
          options={f.destino && !marco.includes(f.destino) ? [...opciones, { value: f.destino, label: f.destino, disabled: true }] : opciones}
          onValueChange={(v) => {
            const destino = v === SIN_ASIGNAR ? null : v;
            if (destino !== f.destino) onAsignar(f.estudioId, f.origen, destino);
          }}
        />
      ),
    },
  ];

  return (
    <Panel
      className="cmv2-histv-panel"
      title={
        <span className="cmv2-histv-titulo">
          <ArrowRightLeft size={15} aria-hidden="true" />
          Equivalencias de facultad
        </span>
      }
      aria-label="Equivalencias de facultad"
    >
      <div className="cmv2-histv-tabla-wrap" data-qa-geometry-capacity="owned">
        <PulsoTable<FilaEquivalencia>
          columnas={columnas}
          filas={filas}
          idDeFila={(f) => `${f.estudioId}::${f.origen}`}
          ariaLabel="Equivalencias de facultad"
          densidad="compacta"
        />
      </div>
      {aviso ? <p className="cmv2-histv-aviso" role="alert">{aviso}</p> : null}
      {avisos.length > 0 ? (
        <ul className="cmv2-histv-avisos" aria-label="Avisos de las equivalencias">
          {avisos.map((a) => <li key={a.clave}>{a.texto}</li>)}
        </ul>
      ) : null}
    </Panel>
  );
}

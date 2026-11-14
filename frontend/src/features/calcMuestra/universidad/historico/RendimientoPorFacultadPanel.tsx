/**
 * "Rendimiento por facultad": una columna por estudio (por año), la columna
 * "Usa" con el rendimiento que entra al cálculo según el modo y el "Ajuste por
 * facultad" (F) que el sello aplica. Todo lo publica el motor
 * (`historico.efectividad_por_facultad`); aquí no se recalcula nada.
 *
 * Con modo "Elegir por facultad", la columna "Usa" se vuelve un selector por
 * facultad con los estudios que tienen aulas aplicadas de esa facultad.
 */
import type { CalcMuestraHistorico, CalcMuestraHistoricoFacultad } from "../../../../api/calcMuestraHistorico";
import { Panel } from "../../../../components/Panel";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { EstadoChip } from "../../../../components/EstadoChip";
import { BarChartHorizontal } from "../../../../vendor/lucide-react";
import { formatoConteoDe } from "../../../../lib/formatoNumero";
import { enumerar } from "../../../../lib/enumerar";
import { fmtInt } from "../../sharedCore";
import {
  advertenciasVisibles,
  estudioElegido,
  estudiosConFacultad,
  estudiosPorAnio,
  etiquetaColumna,
  pct,
  textoAjuste,
  columnasQueRigen,
} from "./historicoModel";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";

function CeldaEstudio({ f, estudioId, kMinimo }: { f: CalcMuestraHistoricoFacultad; estudioId: string; kMinimo: number }) {
  const c = f.por_estudio.find((x) => x.estudio_id === estudioId);
  if (!c || c.k === 0 || c.tasa == null) {
    return <span className="cmv2-histv-sin">sin aulas</span>;
  }
  const detalle = `${fmtInt(Math.round(c.efectivas))} efectivas de ${fmtInt(Math.round(c.elegibles))} elegibles en ${formatoConteoDe(c.k, "aula")}`;
  return (
    <span
      className="cmv2-histv-celda"
      data-insuficiente={c.insuficiente || undefined}
      title={c.insuficiente ? `${detalle}. Con menos de ${kMinimo} aulas no da ajuste propio.` : detalle}
    >
      {pct(c.tasa)}
      {c.insuficiente ? <small className="cmv2-histv-k"> ({formatoConteoDe(c.k, "aula")})</small> : null}
    </span>
  );
}

export function RendimientoPorFacultadPanel({
  historico,
  ocupado,
  onElegir,
}: {
  historico: CalcMuestraHistorico;
  ocupado: boolean;
  onElegir: (clave: string, estudioId: string) => void;
}) {
  const ef = historico.efectividad_por_facultad;
  const columnas = estudiosPorAnio(historico);
  const porFacultad = historico.efectividad_modo === "por_facultad";
  const avisos = advertenciasVisibles(historico);

  // Con el sello declarado, el histórico no rige: los encabezados lo dicen.
  const rigen = columnasQueRigen(historico);
  const columnasDe = (kMinimo: number): PulsoTableColumna<CalcMuestraHistoricoFacultad>[] => [
    // Primero lo que rige (Usa y el ajuste) y después el detalle por estudio:
    // en un ancho corto lo que se corta es el detalle, no la cifra del cálculo.
    {
      id: "facultad",
      encabezado: "Facultad",
      ancho: 260,
      celda: (f) => (
        <span className="cmv2-histv-facultad">
          <span className="cmv2-histv-nombre" title={f.facultad}>{f.facultad}</span>
          {f.signos_opuestos ? (
            <EstadoChip
              label="Ajuste opuesto"
              tone="warn"
              detail="En un estudio la facultad rindió por encima de lo que predice su tamaño y en otro por debajo: el ajuste depende de qué estudio se use."
            />
          ) : null}
        </span>
      ),
      valor: (f) => f.facultad,
    },
    {
      id: "usa",
      encabezado: rigen.usa,
      ancho: porFacultad ? 170 : 96,
      tipo: "cifra",
      celda: (f) => {
        const opciones = estudiosConFacultad(f);
        const elegido = estudioElegido(historico, f);
        if (porFacultad && opciones.length > 0) {
          return (
            <PulsoSelect
              size="sm"
              value={elegido ?? undefined}
              disabled={ocupado}
              ariaLabel={`Estudio que usa ${f.facultad}`}
              onValueChange={(id) => {
                if (id !== elegido) onElegir(f.clave, id);
              }}
              options={opciones.map((id) => {
                const e = historico.estudios.find((x) => x.id === id);
                const c = f.por_estudio.find((x) => x.estudio_id === id);
                const rotulo = e ? etiquetaColumna(e) : id;
                return { value: id, label: `${rotulo}: ${pct(c?.tasa)}`, textValue: rotulo };
              })}
            />
          );
        }
        return <strong className="cmv2-histv-usa" title={formatoConteoDe(f.usa.k, "aula aplicada", "aulas aplicadas")}>{pct(rigen.usaDe(f))}</strong>;
      },
    },
    {
      id: "ajuste",
      encabezado: rigen.ajuste,
      ancho: 150,
      tipo: "cifra",
      celda: (f) => (
        <span data-aplicado={f.usa.aplicado ? "si" : "no"} className="cmv2-histv-ajuste">
          {textoAjuste(f.usa, kMinimo)}
        </span>
      ),
    },
    ...columnas.map((e): PulsoTableColumna<CalcMuestraHistoricoFacultad> => ({
      id: `estudio-${e.id}`,
      encabezado: etiquetaColumna(e),
      ancho: 96,
      tipo: "cifra",
      celda: (f) => <CeldaEstudio f={f} estudioId={e.id} kMinimo={kMinimo} />,
    })),
  ];

  return (
    <Panel
      className="cmv2-histv-panel"
      title={
        <span className="cmv2-histv-titulo">
          <BarChartHorizontal size={15} aria-hidden="true" />
          Rendimiento por facultad
        </span>
      }
      aria-label="Rendimiento por facultad"
    >
      {!ef ? (
        <p className="cmv2-histv-nota" role="status">
          El motor no publicó el rendimiento por facultad. Vuelve a abrir la pestaña; si sigue igual, reconstruye el marco.
        </p>
      ) : (
        <>
          <div className="cmv2-histv-tabla-wrap" data-qa-geometry-capacity="owned">
            <PulsoTable<CalcMuestraHistoricoFacultad>
              columnas={columnasDe(ef.k_minimo)}
              filas={ef.facultades}
              idDeFila={(f) => f.clave}
              ariaLabel="Rendimiento por facultad"
              densidad="compacta"
              vacio="El marco vigente no tiene facultades que emparejar."
            />
          </div>
          {ef.no_emparejadas.length > 0 ? (
            <p className="cmv2-histv-nota">
              Facultades de los estudios sin pareja en el marco vigente:{" "}
              {enumerar(
                ef.no_emparejadas.map(
                  (f) => `${f.facultad} (${formatoConteoDe(f.por_estudio.reduce((s, c) => s + c.k, 0), "aula")})`,
                ),
              )}
              . No entran en el cálculo.
            </p>
          ) : null}
          {avisos.length > 0 ? (
            <ul className="cmv2-histv-avisos" aria-label="Avisos del rendimiento por facultad">
              {avisos.map((a) => <li key={a.clave}>{a.texto}</li>)}
            </ul>
          ) : null}
        </>
      )}
    </Panel>
  );
}

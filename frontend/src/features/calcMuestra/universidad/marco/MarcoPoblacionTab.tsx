/**
 * Pestaña "Población" de Marco, en el orden de la maqueta (5.13). Un panel
 * "Del universo a la población objetivo" con el flujo de cinco cajas del motor
 * (D19: la maqueta dibuja tres) y, debajo del flujo, las lecturas rápidas; la
 * última caja es la población objetivo, así que no se repite como cifra
 * aparte. Después, elegibles por facultad (con carreras y sexo, que la app
 * conserva) y facultad por ciclo. Los criterios de elegibilidad NO se
 * re-explican aquí: se decidieron en Criterios del estudiante.
 */
import { BarChart3 } from "lucide-react";
import { EmptyState } from "../../../../components/States";
import type {
  CalcMuestraAulasState,
  CalcMuestraComponente,
  CalcMuestraWorkspace,
} from "../../../../api/client";
import { embudoAlumnoDesdeFrame } from "../../dominio";
import { RespaldoMetodologico } from "../../didactica/PasoDidactico";
import { fmtInt } from "../../sharedCore";
import { FlujoVertical, type FlujoEtapa } from "../ui";
import { embudoEtapas } from "./embudoEtapas";
import { pasosFlujoPoblacion, seleccionActiva } from "./flujoPoblacion";
import { AvisoModulo } from "../shared/AvisoModulo";
import {
  MarcoEstructuraControles,
  MarcoPoblacionFacultades,
  MarcoPoblacionInsights,
  MarcoPoblacionSexo,
  marcoPopulationFigures,
} from "./marcoCards";
import "../../didactica/didactica.css";
import "./marco.css";
import "./poblacionLayout.css";
import { Panel } from "../../../../components/Panel";

export function MarcoPoblacionTab({
  workspace,
  totalComp,
  aulasState,
}: {
  workspace: CalcMuestraWorkspace;
  totalComp: CalcMuestraComponente;
  aulasState: CalcMuestraAulasState | null;
}) {
  const frame = aulasState?.frame ?? null;
  const hasMarco = Boolean(frame || (totalComp.marco.estratos ?? []).length);
  const { inputRows, eligibleRows, populationN } =
    marcoPopulationFigures(frame, totalComp, workspace);
  // La merma del flujo se calcula con la misma aritmética visible
  // (universo − elegibles); el excluded_rows del audit vive en la auditoría
  // de exclusiones, no en este flujo.
  const filasExcluidas = inputRows > 0 && eligibleRows > 0 ? Math.max(0, inputRows - eligibleRows) : 0;

  // Preferimos el embudo detallado del backend (universo → pregrado → regular →
  // edad → población objetivo) cuando el frame lo trae; `pasosFlujoPoblacion`
  // completa la población objetivo y descarta los pasos de un marco guardado
  // que se contaron con filtros apagados. Sin embudo, el flujo agregado de tres
  // pasos con la aritmética visible (universo − elegibles − repetidas).
  // Suite activa con la misma regla que el motor: también la activan solo
  // criterios de aula (mínimo de elegibles, rangos de nivel).
  const frameExtra = frame as { criterios_alumno_report?: { activa?: unknown }; criterios_seleccion?: unknown } | null;
  const suiteActiva = frameExtra?.criterios_alumno_report?.activa === true || seleccionActiva(frameExtra?.criterios_seleccion);
  const flujo = pasosFlujoPoblacion(embudoAlumnoDesdeFrame(frame), { suiteActiva, poblacionN: populationN });
  const embudoDetallado = flujo?.pasos ?? null;
  const etapasFallback: FlujoEtapa[] = [
    {
      id: "universo",
      label: "Filas leídas",
      valor: inputRows > 0 ? fmtInt(inputRows) : undefined,
      detalle: "del archivo, antes de depurar",
      estado: inputRows > 0 ? "ready" : "pending",
      merma: filasExcluidas > 0 ? { n: filasExcluidas, label: "filas excluidas" } : undefined,
    },
    {
      id: "elegibles",
      label: "Filas elegibles",
      valor: eligibleRows > 0 ? fmtInt(eligibleRows) : undefined,
      detalle: "filas que cumplen los criterios",
      estado: eligibleRows > 0 ? "ready" : "pending",
      merma: eligibleRows > populationN && populationN > 0
        ? { n: eligibleRows - populationN, label: "filas repetidas" }
        : undefined,
    },
    {
      id: "poblacion",
      label: "Población objetivo",
      valor: populationN > 0 ? fmtInt(populationN) : undefined,
      detalle: "estudiantes únicos",
      estado: populationN > 0 ? "ready" : "pending",
    },
  ];
  const etapas: FlujoEtapa[] =
    embudoDetallado && embudoDetallado.length >= 2
      ? embudoEtapas(embudoDetallado, "estudiantes")
      : etapasFallback;

  return (
    <div
      className="cmv2-marco-stack"
      // Declarada para que el gate visual pueda auditarla: sin esto devolvía
      // «ok=true» sin haber mirado la pestaña.
      data-qa-geometry-group="calc-muestra/marco-poblacion"
      data-qa-geometry-contract="intrinsic"
      // Readiness declarada: la geometría ya estaba, pero el runner cortaba con
      // `sin-marca-de-readiness` y NADIE podía saber si la pestaña terminó de
      // montar. Es `true` al montar porque esta vista no carga nada por su
      // cuenta: recibe sus datos ya resueltos por props, así que pintar ES
      // haber terminado. Una vista con fetch propio tendría que condicionarlo.
      data-audit-ready="true"
    >
      <Panel
        className="cmv2-marco-poblacion-head"
        aria-labelledby="cmv2-marco-poblacion-titulo"
        title={<span id="cmv2-marco-poblacion-titulo">Del universo a la población objetivo</span>}
        data-qa-geometry-member
      >
        {flujo?.marcoViejo ? (
          <AvisoModulo tone="info" title="Reconstruye el marco para ver cuánto recorta cada criterio" compact>
            <p>El marco guardado no trae cuántos estudiantes deja fuera cada criterio.</p>
          </AvisoModulo>
        ) : null}
        <div className="cmv2-marco-flujo-layout">
          <div className="cmv2-marco-flujo-main cmv2-marco-flujo-stagger">
            <FlujoVertical
              geometryGroup="calc-muestra/marco-poblacion-flujo"
              geometryContract="equal"
              etapas={etapas}
              orientacion="adaptive"
              ariaLabel="Del universo a la población objetivo"
            />
          </div>
          {hasMarco && (
            <div className="cmv2-marco-flujo-cifras">
              <MarcoPoblacionInsights frame={frame} totalComp={totalComp} workspace={workspace} />
            </div>
          )}
        </div>
      </Panel>

      {hasMarco ? (
        <>
          <div className="cmv2-dashboard-chart-grid" data-qa-geometry-group="calc-muestra/marco-poblacion-graficos" data-qa-geometry-contract="intrinsic">
            <MarcoPoblacionFacultades frame={frame} totalComp={totalComp} workspace={workspace} />
            <MarcoPoblacionSexo frame={frame} totalComp={totalComp} workspace={workspace} />
          </div>
          <MarcoEstructuraControles frame={frame} totalComp={totalComp} workspace={workspace} />
        </>
      ) : (
        <EmptyState
          icon={<BarChart3 size={20} />}
          title="La población aparece al construir el marco"
          hint="Carga la base y mapea variables en Definición; la calculadora devolverá universo, elegibles, población única y su estructura."
        />
      )}
      <RespaldoMetodologico paso="marco" />
    </div>
  );
}

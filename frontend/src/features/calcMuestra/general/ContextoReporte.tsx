import { Link } from "react-router-dom";

import type { CalcMuestraComponente, CalcMuestraEstudio, CalcMuestraWorkspace } from "../../../api/calcMuestra";
import { Panel } from "../../../components/Panel";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { useSeccion } from "../../../lib/navegacion/useDireccion";
import { BarraTasa } from "../universidad/shared/graficos/PrimitivasGrafico";
import { requisitosReporteAcreditacion, rotuloIrA, type RequisitoReporte } from "./bandaDisenoModelo";
import "./mesa.css";
import { fmtInt } from "../sharedCore";

/**
 * Barridos por grupo › Contexto: lo que el reporte necesita y cuánto de eso ya
 * está, en una tabla Requisito, Estado como la maqueta (4.10). No repite los
 * valores del formulario de al lado: dice qué falta y, cuando se completa en
 * otra sección, enlaza a ella.
 */
export function ContextoReporte({
  estudio,
  workspace,
  componentes,
}: {
  estudio: CalcMuestraEstudio;
  workspace: CalcMuestraWorkspace;
  componentes: readonly CalcMuestraComponente[];
}) {
  const nav = useSeccion("calc-muestra");
  const requisitos = requisitosReporteAcreditacion({
    titulo: estudio.titulo ?? "",
    institucion: estudio.contexto?.cliente ?? "",
    fuente: workspace.fuente_marco ?? "",
    alcance: estudio.contexto?.descripcion_libre ?? "",
    componentes,
  });
  const listos = requisitos.filter((r) => r.listo).length;
  const columnas: PulsoTableColumna<RequisitoReporte>[] = [
    { id: "requisito", encabezado: "Requisito", ancho: 220, celda: (r) => <span className="cmg-requisito-etiqueta">{r.etiqueta}</span> },
    {
      id: "estado",
      encabezado: "Estado",
      ancho: 150,
      celda: (r) => <span className="cmg-estado-chip" data-tono={r.listo ? "ok" : "alerta"}>{estadoDelRequisito(r)}</span>,
    },
    {
      id: "ir",
      encabezado: "Sección",
      ancho: 110,
      celda: (r) => (!r.listo && r.seccion ? (
        <Link className="cmg-requisito-ir" to={nav.hrefDe("seccion", r.seccion)}>{rotuloIrA(r.seccion)}</Link>
      ) : null),
    },
  ];

  return (
    <Panel
      className="cmg-contexto-reporte"
      aria-labelledby="cmg-contexto-reporte-titulo"
      data-qa-geometry-member
      eyebrow="Reporte"
      title={<span id="cmg-contexto-reporte-titulo">Lo que el reporte necesita</span>}
    >
      <BarraTasa
        label="Listo"
        detalle={`${listos} de ${fmtInt(requisitos.length)}`}
        valor={requisitos.length > 0 ? listos / requisitos.length : null}
        tono="meta"
      />
      <div
        className="cmg-requisitos-tabla"
        data-qa-geometry-group="calc-muestra/acreditacion-requisitos-reporte"
        data-qa-geometry-contract="intrinsic"
      >
        <PulsoTable
          columnas={columnas}
          filas={requisitos}
          idDeFila={(r) => r.clave}
          ariaLabel="Requisitos del reporte y su estado"
          densidad="compacta"
        />
      </div>
    </Panel>
  );
}

/** El texto del chip: "Completo", "Falta" o, en los conteos por actor, "Falta, 2 de 4". */
export function estadoDelRequisito(r: Pick<RequisitoReporte, "listo" | "estado">): string {
  if (r.listo) return "Completo";
  return r.estado === "Falta" || r.estado === "Sin actores" ? r.estado : `Falta, ${r.estado}`;
}

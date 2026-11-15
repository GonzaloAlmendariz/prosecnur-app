/**
 * "Con qué insumo empiezas" (oleada 3b, 5.6): panel permanente de Estudio, ya
 * no solo el hero de la primera vez. Elegir declara el modo de fuente; cuando
 * ya hay un archivo cargado, el modo se cambia en Fuentes, donde se ve qué
 * archivo se pierde al cambiarlo.
 */
import { ClipboardList, Database, FileSpreadsheet } from "lucide-react";
import type { CalcMuestraWorkspace, CalcMuestraWorkspaceSourceMode } from "../../../../api/client";
import { EstadoChip } from "../../../../components/EstadoChip";
import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { ensureUniversitySourceBindings } from "../shared/categorias";
import { UNIVERSITY_SOURCE_MODE_OPTIONS } from "../shared/constants";

const INSUMO: Record<CalcMuestraWorkspaceSourceMode, { titulo: string; tags: string[]; Icono: typeof FileSpreadsheet }> = {
  base_madre: {
    titulo: "Base madre de matrícula",
    tags: ["Estudiantes y cursos-horario en un archivo", "Construye el marco"],
    Icono: FileSpreadsheet,
  },
  dos_bases: {
    titulo: "Dos bases: estudiantes y cursos-horario",
    tags: ["Se cruzan por código"],
    Icono: Database,
  },
  seleccion_existente: {
    titulo: "Selección ya hecha",
    tags: ["Solo audita y entrega"],
    Icono: ClipboardList,
  },
};

export function InsumoInicialPanel({
  workspace,
  hayArchivo,
  onWorkspace,
}: {
  workspace: CalcMuestraWorkspace;
  /** Algún binding del marco ya tiene archivo: el modo se cambia en Fuentes. */
  hayArchivo: boolean;
  onWorkspace: (workspace: CalcMuestraWorkspace) => void;
}) {
  const sourceMode = workspace.source_mode ?? "base_madre";

  function elegir(next: CalcMuestraWorkspaceSourceMode) {
    onWorkspace({
      ...workspace,
      source_mode: next,
      source_bindings: ensureUniversitySourceBindings(next, workspace.source_bindings),
    });
  }

  return (
    <Panel
      className="cmv2-insumo"
      aria-labelledby="cmv2-insumo-titulo"
      title={<span id="cmv2-insumo-titulo">Con qué insumo empiezas</span>}
    >
      <div
        role="list"
        className="cmv2-insumo-opciones"
        data-qa-geometry-group="calc-muestra/estudio-insumo"
        data-qa-geometry-contract="equal"
      >
        {UNIVERSITY_SOURCE_MODE_OPTIONS.map((option) => {
          const insumo = INSUMO[option.id];
          const elegido = option.id === sourceMode;
          return (
            <div role="listitem" key={option.id} className="cmv2-insumo-opcion" data-sel={elegido || undefined} data-qa-geometry-member>
              <span className="cmv2-insumo-ic" aria-hidden="true">
                <insumo.Icono size={16} />
              </span>
              <div className="cmv2-insumo-texto">
                <strong>{insumo.titulo}</strong>
                <span className="cmv2-insumo-tags">
                  {insumo.tags.map((tag) => <span key={tag}>{tag}</span>)}
                </span>
              </div>
              {elegido ? (
                <EstadoChip tone="info" label="Elegido" />
              ) : (
                <PulsoButton
                  variant="secondary"
                  size="sm"
                  aria-label={`Elegir ${insumo.titulo}`}
                  disabled={hayArchivo}
                  title={hayArchivo ? "Se cambia en Fuentes" : undefined}
                  onClick={() => elegir(option.id)}
                >
                  Elegir
                </PulsoButton>
              )}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

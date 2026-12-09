// =============================================================================
// choiceFilters/ChoiceFiltersView.tsx — pestaña «Filtros de opciones»
// =============================================================================
// Variante A «Lista y detalle» (E5, 2026-10-20), rediseñada el 2026-11-19 sobre una maqueta aprobada por Gonzalo. A la
// izquierda la lista de filtros en dos grupos; a la derecha el detalle del elegido: de qué depende, sus avisos y la
// zona «Opciones que se muestran», donde se eligen las respuestas y se editan las opciones que quedan. El
// filtro elegido es el `foco` de la dirección y «Nuevo filtro» es el panel `nuevo-filtro`. Toda la lógica vive en
// modelos puros: modeloFiltros (diagnóstico y vista previa), escrituraFiltros y porOpcion (escritura), fraseFiltro
// (la frase del motor). Un clic nunca saca de la pestaña: la única salida es «Editar en Constructor».
//
// Registra `data-audit-ready` cuando el modelo terminó de componerse, para que el QA visual capture estable.
// =============================================================================

import { useMemo, useState } from "react";
import { SlidersHorizontal } from "../../../vendor/lucide-react";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import type { BuilderStructure, CatalogSummary } from "../types";
import { EditorIntencion } from "./EditorIntencion";
import { DetalleFiltro } from "./DetalleFiltro";
import { frasesDeFiltros } from "./fraseFiltro";
import { ListaFiltros } from "./ListaFiltros";
import { analizarTodos } from "./modeloFiltros";
import { preguntasElegibles } from "./candidatasFiltro";
import { BotonNuevoFiltro, NuevoFiltro } from "./NuevoFiltro";
import { usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { PANEL_NUEVO_FILTRO } from "./panelesFiltros";
import { SugerenciasCascada } from "./SugerenciasCascada";
import { aplicarSugerencia, sugerirCascadas } from "./sugerenciasCascadaModelo";
import { CabeceraDePestana, chipConteo } from "../shell/CabeceraDePestana";
import "../kit/riel.css";
import "../styles/xf-choice-filters.css";
import "../styles/xf-filtros-zona.css";
import { EstadoVacio } from "../../../components/EstadoVacio";

const ID_DETALLE = "xf-xcf-detalle";

export type ChoiceFiltersViewProps = {
  open: boolean;
  structure: BuilderStructure | null;
  /** Columnas crudas de la hoja `choices` (incluye las `filter_*`). */
  choicesColumns: string[];
  /** Filas crudas de la hoja `choices`. */
  choicesRows: string[][];
  /** `name` de la pregunta elegida (el `foco` de la dirección); sin elegir, la primera. */
  seleccionada: string | null;
  onSeleccionar: (name: string) => void;
  /** La única salida al Constructor: «Editar en Constructor» del detalle. */
  onEditar?: (rowIndex: number) => void;
  /** «Abrir en Probar»: la prueba del formulario con la pregunta del filtro a la vista. */
  onProbar?: (pregunta: string) => void;
  /** Con el workbook la pestaña crea y edita filtros; sin él solo los explica. */
  workbook?: XlsformEditorWorkbook | null;
  /** Se conserva por compatibilidad: las opciones salen de la hoja choices. */
  catalogs?: CatalogSummary[];
  onWorkbookChange?: (next: XlsformEditorWorkbook) => void;
};

export function ChoiceFiltersView({
  open,
  structure,
  choicesColumns,
  choicesRows,
  seleccionada,
  onSeleccionar,
  onEditar,
  onProbar,
  workbook = null,
  onWorkbookChange,
}: ChoiceFiltersViewProps) {
  const [editando, setEditando] = useState<number | null>(null);
  const panelNuevo = usePanelDireccionable(PANEL_NUEVO_FILTRO);
  const puedeEditar = !!workbook && !!onWorkbookChange;
  // El modelo puede ser caro en formularios grandes: solo se arma con la pestaña abierta.
  const model = useMemo(() => {
    if (!open) return null;
    const choices = { columns: choicesColumns, rows: choicesRows };
    const filtros = analizarTodos({ structure, choices });
    const { porNombre, destinos, candidatasDe, numericasDe } = preguntasElegibles(structure, new Map(filtros.map((f) => [f.pregunta, f.tipo])));
    const sugerencias = sugerirCascadas(structure, choices);
    return { filtros, frases: frasesDeFiltros(structure, choicesColumns, choicesRows), porNombre, destinos, candidatasDe, numericasDe, sugerencias };
  }, [open, structure, choicesColumns, choicesRows]);

  if (!open) return null;

  const ready = model !== null;
  const filtros = model?.filtros ?? [];
  const actual = filtros.find((f) => f.pregunta === seleccionada) ?? filtros[0] ?? null;
  const porRevisar = filtros.filter((f) => f.estado.clase !== "ok").length;
  const focoPerdido = Boolean(seleccionada && actual && actual.pregunta !== seleccionada);
  const escribir = (wb: XlsformEditorWorkbook) => onWorkbookChange?.(wb);

  return (
    <div className="pulso-xcf-overlay is-embebido xcf" role="region" aria-label="Filtros de opciones del formulario" data-audit-ready={ready ? "true" : "false"}>
      <CabeceraDePestana
        pestana="filtros"
        chips={[
          chipConteo("filtros", filtros.length, "pregunta filtrada", "preguntas filtradas", { rank: 1 }),
          ...(porRevisar ? [chipConteo("revisar", porRevisar, "por revisar", "por revisar", { tono: "warn" as const, rank: 1 as const })] : []),
        ]}
        control={puedeEditar && model && workbook ? (
          <NuevoFiltro sinBoton={!actual} preguntas={model.destinos} candidatasDe={model.candidatasDe} numericasDe={model.numericasDe} workbook={workbook} onAbrir={(n) => { setEditando(null); onSeleccionar(n); }}
            onCrear={(wb, n) => { escribir(wb); setEditando(null); onSeleccionar(n); }} />
        ) : undefined}
      />

      <SugerenciasCascada
        sugerencias={model?.sugerencias ?? []}
        onAplicar={puedeEditar && workbook ? (sug) => { escribir(aplicarSugerencia(workbook, sug)); setEditando(null); onSeleccionar(sug.hija); } : null}
      />

      {!actual ? (
        <EstadoVacio
          tamano="normal"
          icono={<SlidersHorizontal size={20} />}
          titulo="Ninguna pregunta filtra sus opciones"
          descripcion={!puedeEditar || model?.sugerencias.length
            ? undefined
            : model?.destinos.length
              ? "Cada filtro muestra solo las opciones que corresponden a una respuesta anterior."
              : "Hace falta una pregunta de selección; se agrega en el Constructor."}
          accion={puedeEditar && model?.destinos.length ? <BotonNuevoFiltro onClick={panelNuevo.abrir} /> : undefined}
        />
      ) : (
        <div className="xcf-gestion" data-qa-geometry-group="xlsform/filtros-gestion" data-qa-geometry-contract="intrinsic">
          <ListaFiltros filtros={filtros} actual={actual.fila} idDetalle={ID_DETALLE}
            onElegir={(n) => { setEditando(null); onSeleccionar(n); }} />
          <DetalleFiltro
            key={actual.fila}
            id={ID_DETALLE}
            a={actual}
            frase={model!.frases.get(actual.fila)}
            workbook={workbook}
            porNombre={model!.porNombre}
            candidatas={model!.candidatasDe(actual.pregunta)}
            onWorkbook={puedeEditar ? escribir : null}
            onEditarFiltro={puedeEditar && editando !== actual.fila ? () => setEditando(actual.fila) : null}
            onEditar={onEditar}
            onProbar={onProbar}
            aviso={focoPerdido ? <p className="xcf-aviso" role="status">No hay un filtro en <code>{seleccionada}</code>. Se muestra el primero de la lista.</p> : null}
            editor={editando === actual.fila && workbook ? (
              <EditorIntencion analisis={actual} workbook={workbook} candidatas={model!.candidatasDe(actual.pregunta)} numericas={model!.numericasDe(actual.pregunta)}
                onCancelar={() => setEditando(null)} onGuardar={(wb) => { escribir(wb); setEditando(null); }} />
            ) : null}
          />
        </div>
      )}
    </div>
  );
}

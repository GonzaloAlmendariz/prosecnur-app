// Filtro "según otra respuesta" en la ficha de una pregunta con opciones (flujos 2026-12-07): se elige de qué pregunta
// dependen sus opciones y queda escrito. El detalle opción por opción sigue en Filtros de opciones.

import { useMemo } from "react";
import { stripMarkdown } from "../../helpers/markdown";
import { SelectorPregunta, type OpcionPregunta } from "../../kit/SelectorPregunta";
import type { BuilderNode, BuilderStructure, XlsformEditorWorkbook } from "../../types";
import { filtrarSegun, fraseResultado, madresPosibles } from "./modeloFiltroFicha";
import { numeroDePregunta } from "./modeloFicha";
import { BotonIr } from "./piezasFicha";

export type FiltroFichaProps = {
  node: BuilderNode;
  structure: BuilderStructure | null;
  libro: XlsformEditorWorkbook | null;
  onEditar: (mutar: (draft: XlsformEditorWorkbook) => void) => void;
  /** Abre Filtros de opciones con esta pregunta: las otras formas de filtrar y la asignación opción por opción. */
  onIrFiltros: () => void;
  /** Lo que pasó al escribir el filtro, para que la fila lo diga aunque esta parte se cierre. */
  onResultado: (texto: string) => void;
};

export function FiltroFicha({ node, structure, libro, onEditar, onIrFiltros, onResultado }: FiltroFichaProps) {
  const lista = node.typeInfo.listName;
  const madres = useMemo(() => madresPosibles(structure, node.rowIndex, lista), [structure, node.rowIndex, lista]);
  const opciones: OpcionPregunta[] = madres.map((n) => ({
    valor: n.name,
    numero: String(numeroDePregunta(structure, n.rowIndex) ?? ""),
    texto: stripMarkdown(n.label || n.name),
    baseType: n.typeInfo.base,
  }));
  const elegir = (madre: string) => {
    if (!libro || !lista) return;
    const r = filtrarSegun(libro, node.rowIndex, lista, madre);
    onEditar((d) => { d.survey = r.libro.survey; d.choices = r.libro.choices; });
    const texto = stripMarkdown(madres.find((m) => m.name === madre)?.label || madre);
    onResultado(fraseResultado(r, texto));
  };
  return (
    <div className="xfh-filtro" data-testid="filtro-ficha">
      {!lista ? (
        <p className="xfh-det__p">Primero elige la lista de opciones de esta pregunta.</p>
      ) : opciones.length ? (
        <div className="xfh-filtro__frase">
          <span className="xfh-det__sub">Sus opciones dependen de la respuesta a</span>
          <SelectorPregunta opciones={opciones} valor="" onCambio={elegir} placeholder="Elegir una pregunta anterior" etiqueta="Pregunta de la que dependen las opciones" />
        </div>
      ) : (
        <p className="xfh-det__p">Antes de esta pregunta no hay otra de selección de la que puedan depender sus opciones.</p>
      )}
      <div className="xfh-det__pie">
        <BotonIr onClick={onIrFiltros}>Otras formas de filtrar</BotonIr>
      </div>
    </div>
  );
}

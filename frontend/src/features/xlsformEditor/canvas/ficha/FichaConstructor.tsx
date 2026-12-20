// Columna derecha del Constructor (rediseño 2026-10-17, propuesta aprobada en dos columnas). Reemplaza al «workspace»
// con sus modos «En foco / Formulario completo» y sus cinco pestañas (C3, C9): una sola ficha según lo elegido en la
// Estructura. Pregunta, nota, cálculo y sección tienen ficha propia; los ajustes del formulario conservan la suya.

import "./ficha.css";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { FolderMinus, Layers3 } from "../../../../vendor/lucide-react";
import { useContextoReglas } from "../../kit";
import { ALCANCE_VACIO } from "../../kit/ContextoReglas";
import type { BuilderDiagnostic, BuilderNode, BuilderSelection, BuilderStructure, CatalogSummary, ChoiceItem, XlsformEditorWorkbook } from "../../types";
import { BotonEliminarFicha } from "./BotonEliminarFicha";
import { FichaAjustes } from "./FichaAjustes";
import { FichaCalculo } from "./FichaCalculo";
import { FichaNota } from "./FichaNota";
import { FichaPregunta } from "./FichaPregunta";
import { FichaSeccion } from "./FichaSeccion";
import { esMetadato } from "../../kit/tiposPregunta";
import { FichaAuditoria } from "../../ocultos/FichaAuditoria";
import { FichaOculto } from "../../ocultos/FichaOculto";
import type { AccionesFicha, DatosFicha } from "./tiposFicha";
import { EstadoVacio } from "../../../../components/EstadoVacio";

export type { AccionesFicha } from "./tiposFicha";

export type FichaConstructorProps = {
  workbook: XlsformEditorWorkbook | null;
  structure: BuilderStructure | null;
  selection: BuilderSelection | null;
  node: BuilderNode | null;
  settingsRecord: Record<string, string> | null;
  choices: ChoiceItem[];
  catalogs: CatalogSummary[];
  usosPorLista: ReadonlyMap<string, number>;
  diagnostics: readonly BuilderDiagnostic[];
  acciones: AccionesFicha;
};

export function FichaConstructor({ workbook, structure, selection, node, settingsRecord, choices, catalogs, usosPorLista, diagnostics, acciones }: FichaConstructorProps) {
  const contexto = useContextoReglas();
  let contenido;
  if (selection?.kind === "settings") {
    contenido = <FichaAjustes values={settingsRecord} onChange={acciones.ajuste} workbook={workbook} onEditar={acciones.editarFormulario} />;
  } else if (node) {
    const datos: DatosFicha = {
      node,
      structure,
      survey: workbook?.survey ?? null,
      choicesHoja: workbook?.choices ?? null,
      scope: contexto?.scope ?? ALCANCE_VACIO,
      requiredRaw: contexto?.requiredRaw(node.rowIndex),
      choices,
      catalogs,
      usosPorLista,
      avisos: diagnostics.filter((d) => d.rowIndex === node.rowIndex),
      acciones,
    };
    contenido =
      node.kind === "section" || node.kind === "repeat" ? <FichaSeccion datos={datos} />
      : node.kind === "note" ? <FichaNota datos={datos} />
      : node.kind === "calculate" ? <FichaCalculo datos={datos} />
      : node.typeInfo.base === "hidden" ? <FichaOculto datos={datos} />
      : esMetadato(node.typeInfo.base) ? <FichaAuditoria datos={datos} />
      : <FichaPregunta datos={datos} />;
  } else if (selection?.kind === "survey") {
    contenido = (
      <EstadoVacio
        tamano="normal"
        icono={<FolderMinus size={18} />}
        titulo="Cierre de sección"
        descripcion="Esta fila marca dónde termina la sección."
        accion={<BotonEliminarFicha className="xfh-boton is-peligro" texto="Eliminar el cierre" onEliminar={acciones.eliminar} />}
      />
    );
  } else {
    contenido = (
      <EstadoVacio tamano="normal" icono={<Layers3 size={18} />} titulo="Elige una pregunta o sección" descripcion="Su ficha aparece aquí." />
    );
  }
  const clave = selection?.kind === "survey" ? `f${selection.rowIndex}` : selection?.kind ?? "nada";
  return (
    <section className="pulso-focus-workspace xfh" aria-label="Ficha del elemento elegido">
      <CuerpoFicha clave={clave}>{contenido}</CuerpoFicha>
    </section>
  );
}

/** Cuerpo con scroll de la ficha. Al elegir otra pieza vuelve arriba: antes abría donde quedó la anterior, ya en
 * Ayuda o Respuesta (E11b). */
function CuerpoFicha({ clave, children }: { clave: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [clave]);
  return (
    <div ref={ref} className="xfh-cuerpo" data-qa-scroll-owner="ficha">
      <div className="xfh-pila" key={clave}>
        {children}
      </div>
    </div>
  );
}

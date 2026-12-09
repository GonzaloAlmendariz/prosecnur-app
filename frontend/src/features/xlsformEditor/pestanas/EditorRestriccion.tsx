// Editor de la regla en la pestaña Restricciones (flujos 2026-12-07, Gonzalo: "los cálculos y las restricciones tienen
// sus pestañas precisamente para que esas sean las suites de construcción"). Una regla se arma de tres formas, a la
// vista en un solo control: con bloques (condiciones, otras respuestas, "se exige solo cuando"), que es la forma
// principal; la regla guiada del tipo de pregunta (un rango, un formato, una fecha hasta hoy, cuántas opciones) como
// atajo; o escrita como expresión XLSForm. Abre con bloques salvo que la regla no se pueda leer como bloques.

import { useEffect, useMemo, useState } from "react";
import type { LogicScope } from "../logic";
import type { BuilderNode, BuilderStructure } from "../types";
import { Segmented, type SegmentedOption } from "../kit";
import { CustomValidationPanel } from "../canvas/constructor/ValidacionPaneles";
import { ReglaGuiada } from "./armador/ReglaGuiada";
import { modosGuiados, seArmaGuiada } from "./armador/reglaGuiadaModelo";
import { EditorRestriccionPiezas, MensajeRestriccion } from "./piezas/EditorPiezas";
import { formularioDe, retomable, useBorradores } from "./piezas/borradores";
import { contextoDesdeFormulario, type CatalogoOpciones } from "./piezas/contextoFormulario";
import { modelo } from "./piezas/modelo";
import { nombresDelFormulario } from "../kit/formulaAlEscribir";

export type FormaRegla = "guiada" | "piezas" | "expresion";

/** La forma en que abre el editor (Gonzalo, 07-12: los bloques son la forma principal): con bloques siempre que la
 * regla se pueda leer como bloques; si no, la guiada cuando la entiende y, al final, la expresión. */
export function formaInicialRegla(base: string, raw: string, legiblePiezas: boolean, borradorPiezas: boolean): FormaRegla {
  if (borradorPiezas || legiblePiezas) return "piezas";
  if (modosGuiados(base).length && seArmaGuiada(base, raw)) return "guiada";
  return "expresion";
}

export function opcionesFormaRegla(base: string): SegmentedOption<FormaRegla>[] {
  return [
    { value: "piezas", label: "Con bloques" },
    ...(modosGuiados(base).length ? [{ value: "guiada" as const, label: "Regla guiada" }] : []),
    { value: "expresion", label: "Expresión XLSForm" },
  ];
}

export type EditorRestriccionProps = {
  node: BuilderNode;
  structure: BuilderStructure | null;
  scope: LogicScope;
  catalogs: CatalogoOpciones;
  raiz?: string | null;
  onCampo: (field: string, value: string) => void;
  onCampos: (updates: Record<string, string>) => void;
  onAbrirCalculo?: (calculo: string) => void;
};

export function EditorRestriccion({ node, structure, scope, catalogs, raiz, onCampo, onCampos, onAbrirCalculo }: EditorRestriccionProps) {
  const base = node.typeInfo.base;
  const raw = node.constraint.trim();
  const legible = useMemo(() => {
    if (!raw) return true;
    return modelo.leerRestriccion(raw, contextoDesdeFormulario(structure, node, catalogs, "restriccion", raiz)) !== null;
  }, [raw, structure, node, catalogs, raiz]);
  // Un borrador de piezas armado sobre otra regla ya no vale: la fila cambió por fuera (deshacer el libro, el
  // Constructor). Se descarta aunque el editor abra en otra forma y el armador por piezas no llegue a montarse.
  const formulario = useMemo(() => formularioDe(structure, raiz), [structure, raiz]);
  useEffect(() => {
    const s = useBorradores.getState();
    const b = s.restricciones[node.name];
    if (b && !retomable(b, raw, formulario)) s.descartar("constraint", node.name);
  }, [node.name, raw, formulario]);
  const [forma, setForma] = useState<FormaRegla>(() => formaInicialRegla(base, raw, legible, (() => { const b = useBorradores.getState().restricciones[node.name]; return !!b && retomable(b, raw, formulario); })()));
  const opciones = opcionesFormaRegla(base);
  const nombres = useMemo(() => nombresDelFormulario(structure), [structure]);
  return (
    <div className="xfp-forma-editor">
      <div className="xfp-forma">
        <span className="xfp-forma__rot">Armado</span>
        <Segmented size="sm" aria-label="Armado de la regla" value={forma} options={opciones} onChange={setForma} />
      </div>
      {forma === "guiada" ? (
        <>
          <ReglaGuiada node={node} scope={scope} onCampos={onCampos} />
          {raw && seArmaGuiada(base, raw) ? <MensajeRestriccion valor={node.constraint_message ?? ""} onCambio={(v) => onCampo("constraint_message", v)} /> : null}
        </>
      ) : forma === "piezas" ? (
        <EditorRestriccionPiezas node={node} structure={structure} catalogs={catalogs} raiz={raiz} formaExterna
          onAbrirCalculo={onAbrirCalculo} onCampo={onCampo} />
      ) : (
        <>
          <CustomValidationPanel node={node} validation={null} onFieldChange={onCampo} onFieldsChange={onCampos} nombres={nombres} />
          <MensajeRestriccion valor={node.constraint_message ?? ""} onCambio={(v) => onCampo("constraint_message", v)} />
        </>
      )}
    </div>
  );
}

// Paneles de «Qué acepta» en Restricciones: fórmula escrita a mano, atajo aplicado y atajos comunes.
// La lectura de la regla vive en la cabecera de la pestaña: aquí no se repite.

import { CheckCircle2, Trash2 } from "lucide-react";
import { useFormulaAlEscribir } from "../../kit/formulaAlEscribir";
import type { BuilderNode } from "../../types";
import { InspectorField } from "../../inspector/InspectorPrimitives";
import { validationPresetsFor, type HumanizedExpression } from "../reglasHumanas";

export function CustomValidationPanel({
  node,
  onFieldChange,
  nombres,
}: {
  node: BuilderNode;
  validation: (HumanizedExpression & { status: string }) | null;
  onFieldChange: (field: string, value: string) => void;
  onFieldsChange: (updates: Record<string, string>) => void;
  /** Códigos del formulario: una referencia `${x}` que no existe no se aplica. */
  nombres?: ReadonlySet<string> | null;
}) {
  // Se guarda al escribir (decisión de Gonzalo, 2026-12-09, igual que Cálculos): tras una pausa, al salir del campo o
  // con Ctrl/⌘+Enter, y solo si la expresión está completa. Escape vuelve a la guardada; Deshacer revierte.
  const formula = useFormulaAlEscribir({ guardada: node.constraint, aplicar: (v) => onFieldChange("constraint", v), nombres });
  const { revision } = formula;

  return (
    // Siempre abierto: sin triángulo que despliega (E20).
    <section className="pulso-focus-custom-validation" aria-label="Escribir la regla a mano">
      <h4 className="pulso-focus-custom-validation-titulo">Escribir la regla a mano</h4>
      <InspectorField label="Expresión XLSForm" hint="Acepta la respuesta cuando da verdadero">
        {(campo) => (
          <>
            <textarea
              id={campo.id}
              aria-describedby={`${campo.hintId ?? ""} ${campo.id}-estado`.trim()}
              aria-invalid={!revision.ok || undefined}
              value={formula.texto}
              onFocus={formula.alEnfocar}
              onBlur={formula.alSalir}
              onChange={(event) => formula.escribir(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) { event.preventDefault(); formula.aplicarAhora(); }
                if (event.key === "Escape" && formula.pendiente) { event.preventDefault(); formula.restaurar(); }
              }}
              placeholder="Ej. . >= 0 and . <= 120"
              rows={3}
              spellCheck={false}
            />
            <p id={`${campo.id}-estado`} className={`pulso-focus-custom-validation-estado${revision.ok ? "" : " is-error"}`} role={revision.ok ? undefined : "alert"}>
              {!revision.ok
                ? <>{revision.causa} Sigue guardada la regla anterior.</>
                : formula.pendiente ? "Se guarda al dejar de escribir." : "Se guarda al escribir."}
            </p>
          </>
        )}
      </InspectorField>
    </section>
  );
}

export function GuidedValidationNotice({ onClear }: { onClear: () => void }) {
  return (
    <div className="pulso-focus-guided-validation">
      <p>Atajo aplicado. Para cambiarlo, quítalo y elige otro.</p>
      <button type="button" className="pulso-logic-builder-clear" onClick={onClear}>
        <Trash2 size={12} /> Quitar
      </button>
    </div>
  );
}

export function ValidationSummary({
  node,
  onFieldChange,
  onFieldsChange,
}: {
  node: BuilderNode;
  onFieldChange: (field: string, value: string) => void;
  onFieldsChange: (updates: Record<string, string>) => void;
}) {
  const presets = validationPresetsFor(node);
  if (!presets.length) return null;

  return (
    <div className="pulso-focus-validation">
      <div className="pulso-focus-validation-presets" aria-label="Validaciones sugeridas">
        <div className="pulso-focus-validation-presets-head">
          <span className="pulso-section-eyebrow">Reglas frecuentes</span>
        </div>
        <div className="pulso-focus-validation-preset-grid">
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="pulso-focus-validation-preset"
              onClick={() => {
                if (preset.message) {
                  onFieldsChange({ constraint: preset.expression, constraint_message: preset.message });
                  return;
                }
                onFieldChange("constraint", preset.expression);
              }}
            >
              <span className="pulso-focus-validation-preset-icon">
                <CheckCircle2 size={12} />
              </span>
              <span className="pulso-focus-validation-preset-copy">
                <strong>{preset.label}</strong>
                <small>{preset.hint}</small>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

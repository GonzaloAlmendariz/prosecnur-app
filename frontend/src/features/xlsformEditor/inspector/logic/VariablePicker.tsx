// =============================================================================
// inspector/logic/VariablePicker.tsx — combobox de variable referenciable
// =============================================================================
// Picker visual para elegir una variable como left-operand (o como rhs ref)
// de una condición. Cabe en una sola línea — usa popover con búsqueda igual
// al `TypePicker` del Inspector.
//
// Reglas:
//   - La variable seleccionada se muestra con icono del tipo + nombre
//     técnico + label (acortado).
//   - El popover lista las variables del scope filtradas por query.
//   - Si la variable referenciada existe en el scope → muestra su tipo
//     visual. Si no existe (ej. importada de un xlsx con refs huérfanas)
//     → estado warn con tooltip "no encontrada".
// =============================================================================

import { paraBuscar } from "../../../../lib/busqueda";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, AlertTriangle } from "lucide-react";
import { iconForType } from "../../helpers/icons";
import { paletteForType, paletteSoftForType } from "../../helpers/paletteForType";
import { typeLabel } from "../../parsing/parseType";
import type { LogicVariable } from "../../logic";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { textoPreguntaPlano } from "../../helpers/markdownPregunta";

export type VariablePickerProps = {
  /** Variables disponibles para elegir. */
  variables: LogicVariable[];
  /** Nombre de la variable actualmente seleccionada (puede no existir
   *  en `variables` si fue importada y la pregunta se borró). */
  selected: string;
  onChange: (next: string) => void;
  /** Texto del placeholder cuando no hay selección. */
  placeholder?: string;
  /** Si true, deshabilita la apertura del popover (modo read-only). */
  disabled?: boolean;
};

export function VariablePicker({
  variables,
  selected,
  onChange,
  placeholder = "Elige una pregunta",
  disabled,
}: VariablePickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (event: MouseEvent) => {
      if (!containerRef.current) return;
      if (!containerRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const t = setTimeout(() => {
      document.addEventListener("mousedown", onMouseDown);
      document.addEventListener("keydown", onKey);
    }, 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // El texto de la pregunta se lee como en el resto del editor: `${nombre_m}` sale como "[Primer nombre del miembro]".
  const rotulo = useMemo(() => {
    const etiquetas = new Map(variables.map((v) => [v.name, v.label]));
    const lector = { etiquetaDe: (n: string) => etiquetas.get(n) };
    return (v: LogicVariable) => (v.label ? textoPreguntaPlano(v.label, lector) : "");
  }, [variables]);

  const selectedVar = useMemo(
    () => variables.find((v) => v.name === selected) ?? null,
    [variables, selected],
  );
  const isOrphan = !!selected && !selectedVar;

  const normalizedQuery = paraBuscar(query);
  const filtered = useMemo(() => {
    if (!normalizedQuery) return variables;
    return variables.filter(
      (v) =>
        paraBuscar(v.name).includes(normalizedQuery) ||
        paraBuscar(v.label).includes(normalizedQuery),
    );
  }, [variables, normalizedQuery]);

  const accent = selectedVar
    ? paletteForType(selectedVar.baseType)
    : "var(--pulso-text-soft)";
  const accentSoft = selectedVar
    ? paletteSoftForType(selectedVar.baseType)
    : "var(--pulso-surface-2)";
  const Icon = selectedVar ? iconForType(selectedVar.baseType) : null;

  return (
    <div
      ref={containerRef}
      className="pulso-logic-varpicker"
      style={{ position: "relative" }}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={`pulso-logic-varpicker-trigger ${
          isOrphan ? "is-orphan" : selectedVar ? "is-selected" : "is-empty"
        }`}
        style={{
          ["--var-accent" as string]: accent,
          ["--var-accent-soft" as string]: accentSoft,
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={selectedVar ? `${rotulo(selectedVar) || selected} (${selected})` : undefined}
      >
        {isOrphan ? (
          <span className="pulso-logic-varpicker-icon" style={{ color: "var(--pulso-warn-fg)" }}>
            <AlertTriangle size={13} />
          </span>
        ) : Icon ? (
          <span
            className="pulso-logic-varpicker-icon"
            style={{ color: accent, background: accentSoft }}
          >
            <Icon size={13} />
          </span>
        ) : null}
        <span className="pulso-logic-varpicker-text">
          {selected ? (
            <>
              <strong>
                {(selectedVar && rotulo(selectedVar)) || (isOrphan ? "Pregunta no encontrada" : typeLabel(selectedVar?.baseType ?? "text"))}
              </strong>
              {/* El código solo cuando la pregunta ya no existe (es lo único que queda de ella); si existe, en el title. */}
              {isOrphan || !selectedVar?.label ? <code>${selected}</code> : null}
            </>
          ) : (
            <span style={{ color: "var(--pulso-text-soft)" }}>{placeholder}</span>
          )}
        </span>
        <ChevronDown size={12} style={{ color: "var(--pulso-text-soft)", flexShrink: 0 }} />
      </button>

      {open && (
        <div className="pulso-logic-varpicker-pop" role="listbox">
          <div className="pulso-logic-varpicker-search">
            <Search size={13} style={{ color: "var(--pulso-text-soft)" }} />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar pregunta…"
              spellCheck={false}
            />
          </div>
          {variables.length === 0 ? (
            <EstadoVacio icono={<Search size={14} />} titulo="Aún no hay preguntas previas disponibles para esta condición" />
          ) : filtered.length === 0 ? (
            <EstadoVacio icono={<Search size={14} />} titulo={`Ninguna pregunta coincide con "${query}"`} />
          ) : (
            <ul className="pulso-logic-varpicker-list">
              {filtered.map((variable) => {
                const VIcon = iconForType(variable.baseType);
                const vAccent = paletteForType(variable.baseType);
                const vAccentSoft = paletteSoftForType(variable.baseType);
                const isCurrent = variable.name === selected;
                return (
                  <li key={variable.name}>
                    <button
                      type="button"
                      className={`pulso-logic-varpicker-item ${
                        isCurrent ? "is-active" : ""
                      }`}
                      onClick={() => {
                        onChange(variable.name);
                        setOpen(false);
                        setQuery("");
                      }}
                      role="option"
                      aria-selected={isCurrent}
                    >
                      <span
                        className="pulso-logic-varpicker-icon"
                        style={{ color: vAccent, background: vAccentSoft }}
                      >
                        <VIcon size={13} />
                      </span>
                      <span className="pulso-logic-varpicker-itemtext">
                        <em>
                          {rotulo(variable) || typeLabel(variable.baseType)}
                        </em>
                        <code>${variable.name}</code> ({typeLabel(variable.baseType)})
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

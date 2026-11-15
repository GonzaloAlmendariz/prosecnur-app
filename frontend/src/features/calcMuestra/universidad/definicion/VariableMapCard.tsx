/**
 * Tarjeta de UNA variable en el mapeo manual (§3.3.2). Dos tratamientos según
 * el tipo de la columna: CATEGÓRICA (muestra las categorías reales del marco con
 * su conteo) vs NUMÉRICA (muestra el resumen conteo/rango/media). Los
 * identificadores llevan su propio afijo y no se resumen. El estado de
 * confirmación (§3.3.1) es explícito: una sugerencia queda "por confirmar" hasta
 * que el usuario la confirma; recién ahí cuenta como lista.
 */
import { CheckCircle2, CircleHelp, Hash, KeyRound, Sparkles, Tags, X } from "../../../../vendor/lucide-react";
import { Popover } from "../../../../components/Popover";
import type { CalcMuestraWorkspaceVariableMapping } from "../../../../api/client";
import { fmtInt } from "../../sharedCore";
import type { UniversityObservedCategory } from "../shared/categorias";
import { FILAS_DE_CATEGORIAS, cifrasDeTarjeta, type ResumenDeVariable } from "./variablesPerfil";
import {
  UNIVERSITY_VALUE_TYPE_LABEL,
  type UniversityNumericSummary,
  type UniversityVariableValueType,
} from "./variableRoles";

export type VariableMapCardState = "confirmada" | "por-confirmar" | "falta" | "opcional";

const TYPE_ICON: Record<UniversityVariableValueType, typeof Tags> = {
  categorica: Tags,
  numerica: Hash,
  identificador: KeyRound,
};

function fmtMean(value: number) {
  return Number.isInteger(value) ? fmtInt(value) : value.toFixed(1);
}

export function VariableMapCard({
  unidadMarco = null,
  columnaDeIdentificador = null,
  motorResuelto = "",
  perfil = null,
  leyendo = false,
  errorLectura = null,
  huerfana = false,
  base,
  valueType,
  columns,
  columnGroups,
  sheetNote,
  suggested,
  confirmedColumn,
  selectValue,
  motivoExtra,
  categories,
  numeric,
  hasFrame,
  flash,
  onSelect,
  onConfirm,
  onClear,
}: {
  /** Columna que el MOTOR resolvió para este rol en el marco vigente
   *  (frame.mapeo_resuelto). Información, no asignación (§3.3.1): se muestra
   *  solo cuando el usuario no confirmó, con confirmación a un click. */
  motorResuelto?: string;
  /** `unit_label` con que el marco publica las categorías del rol. */
  unidadMarco?: string | null;
  /** Rótulo del identificador que usa la misma columna confirmada. */
  columnaDeIdentificador?: string | null;
  /** Resumen de la columna leído del archivo (el mismo perfil del Explorador);
   *  cubre los roles cuyas categorías o rango el marco no publica. */
  perfil?: ResumenDeVariable | null;
  /** El perfil del archivo todavía se está leyendo. */
  leyendo?: boolean;
  /** Causa por la que no se pudo leer el perfil del archivo. */
  errorLectura?: string | null;
  /** La columna confirmada no está en ninguna hoja donde vive el rol. */
  huerfana?: boolean;
  base: CalcMuestraWorkspaceVariableMapping;
  valueType: UniversityVariableValueType;
  columns: string[];
  /** Opciones agrupadas por hoja (solo roles dual-hoja como condicion_curso). */
  columnGroups?: Array<{ label: string; columns: string[] }>;
  /** Subtítulo bajo el select (p.ej. aviso de que la variable vive en dos hojas). */
  sheetNote?: string;
  suggested: string;
  confirmedColumn: string;
  selectValue: string;
  motivoExtra?: string;
  categories: UniversityObservedCategory[];
  numeric: UniversityNumericSummary;
  hasFrame: boolean;
  flash: boolean;
  onSelect: (value: string) => void;
  onConfirm: () => void;
  onClear: () => void;
}) {
  const required = Boolean(base.required);
  const persistedConfirmed = confirmedColumn !== "";
  const dirty = selectValue !== confirmedColumn;
  // Una confirmada cuya columna ya no está en el archivo no se pinta como
  // Confirmada: es el aviso de arriba dicho en la propia tarjeta.
  const ausente = huerfana && persistedConfirmed && !dirty;
  const state: VariableMapCardState = selectValue === "" || ausente
    ? (required || ausente ? "falta" : "opcional")
    : persistedConfirmed && !dirty
      ? "confirmada"
      : "por-confirmar";
  // QA final, 2: una sola función decide de dónde salen las cifras y qué
  // cuentan; la tarjeta solo las pinta con su base.
  const cifras = cifrasDeTarjeta({ role: base.role, valueType, categories, unidadMarco, perfil, numeric });
  const { chips, mas: masChips } = cifras;
  const resumenNumerico = cifras.numerica;
  const avisoIdentificador = columnaDeIdentificador && confirmedColumn && !dirty
    ? `Es la misma columna que ${columnaDeIdentificador}${suggested && suggested !== confirmedColumn ? `; la sugerida es ${suggested}` : ""}.`
    : null;
  // Lo que no llegó de la lectura del archivo se dice con su causa; nunca cae
  // en "sin categorías" o "sin valores", que afirmarían algo de la columna.
  const notaDeLectura = errorLectura
    ? `No se pudo leer la columna: ${errorLectura}`
    : perfil?.estado === "sin-columna" || perfil?.estado === "sin-hoja"
      ? "La columna no vino en la lectura de la base."
      : perfil?.estado === "sin-archivo"
        ? "Ninguna hoja declarada trae esta columna."
        : null;
  const suggestionPending = state === "por-confirmar" && !persistedConfirmed && selectValue === suggested && Boolean(suggested);
  const TypeIcon = TYPE_ICON[valueType];
  const otherColumns = columns.filter((column) => column !== suggested);

  return (
    <article
      className="cmv2-defi-var-card"
      data-state={state}
      data-type={valueType}
      data-flash={flash || undefined}
      data-qa-geometry-member
    >
      <div className="cmv2-defi-var-card-head">
        <span className="cmv2-defi-var-title">
          <span className="cmv2-defi-var-type-ic" aria-hidden="true">
            <TypeIcon size={13} />
          </span>
          {/* "curso-horario" no se parte en el guion: a 13 px la tarjeta dejaba
              "Matriculados del curso-" en una línea y "horario" en otra. */}
          <strong>{base.label.replace(/-/g, "\u2011")}</strong>
        </span>
        <span className="cmv2-defi-var-card-meta">
          <span className="cmv2-defi-chip" data-tone={required ? "req" : undefined}>
            {required ? "Requerida" : "Opcional"}
          </span>
          <Popover
            openOn="hover"
            ariaLabel={`Por qué la calculadora necesita ${base.label}`}
            trigger={
              <button type="button" className="cmv2-defi-why" aria-label={`Por qué la calculadora necesita ${base.label}`}>
                <CircleHelp size={14} />
              </button>
            }
          >
            <div className="cmv2-defi-why-pop">
              <strong>¿Por qué la calculadora lo necesita?</strong>
              <p>{base.description}</p>
              {motivoExtra && <p>{motivoExtra}</p>}
            </div>
          </Popover>
        </span>
      </div>

      <span className="cmv2-defi-var-type-tag" data-type={valueType}>
        {UNIVERSITY_VALUE_TYPE_LABEL[valueType]}
      </span>

      <select
        className="cmv2-defi-var-select"
        value={selectValue}
        aria-label={`Columna del Excel para ${base.label}`}
        onChange={(event) => onSelect(event.currentTarget.value)}
      >
        <option value="">Sin asignar</option>
        {Boolean(suggested) && (
          <optgroup label="Sugerencia">
            <option value={suggested}>{suggested}</option>
          </optgroup>
        )}
        {columnGroups
          ? columnGroups.map((grupo) => (
              <optgroup key={grupo.label} label={grupo.label}>
                {grupo.columns
                  .filter((column) => column !== suggested)
                  .map((column) => (
                    <option key={`${base.role}-${grupo.label}-${column}`} value={column}>{column}</option>
                  ))}
              </optgroup>
            ))
          : (
              <optgroup label="Todas las columnas">
                {otherColumns.map((column) => (
                  <option key={`${base.role}-${column}`} value={column}>{column}</option>
                ))}
              </optgroup>
            )}
      </select>
      {sheetNote && <p className="cmv2-defi-var-sheet-note">{sheetNote}</p>}
      {avisoIdentificador && <p className="cmv2-defi-var-aviso" role="note">{avisoIdentificador}</p>}

      <div className="cmv2-defi-var-confirm" data-state={state}>
        {ausente ? (
          <>
            <span className="cmv2-defi-var-pending is-required">No está en el archivo</span>
            <button type="button" className="cmv2-defi-var-clear" onClick={onClear}>
              <X size={12} />
              Quitar
            </button>
          </>
        ) : state === "confirmada" ? (
          <>
            <span className="cmv2-defi-var-confirmed">
              <CheckCircle2 size={14} />
              Confirmada
            </span>
            <button type="button" className="cmv2-defi-var-clear" onClick={onClear}>
              <X size={12} />
              Quitar
            </button>
          </>
        ) : state === "por-confirmar" ? (
          <>
            <button type="button" className="cmv2-defi-var-confirm-btn" onClick={onConfirm}>
              <CheckCircle2 size={14} />
              {persistedConfirmed ? "Confirmar cambio" : "Confirmar"}
            </button>
            {suggestionPending && (
              <span className="cmv2-defi-var-suggestion">
                <Sparkles size={12} />
                Sugerida
              </span>
            )}
          </>
        ) : motorResuelto ? (
          <span className="cmv2-defi-var-motor">
            <span className="cmv2-defi-var-motor-copy">
              El motor está usando <b>{motorResuelto}</b>
            </span>
            <button
              type="button"
              className="cmv2-defi-var-confirm-btn"
              title={`Confirmar ${motorResuelto} como ${base.label} en el estudio`}
              onClick={() => {
                onSelect(motorResuelto);
                onConfirm();
              }}
            >
              <CheckCircle2 size={14} />
              Confirmarla
            </button>
          </span>
        ) : (
          <span className={`cmv2-defi-var-pending ${required ? "is-required" : ""}`}>
            {required ? "Falta asignar esta columna" : "Sin asignar (opcional)"}
          </span>
        )}
      </div>

      {/*
        * Sin `data-qa-geometry-content`. El atributo declara "esto es el
        * contenido del miembro" y el gate visual mide contra ÉL: marcado sólo
        * aquí, los otros cuatro hijos de la tarjeta —cabecera, tipo, selector y
        * confirmación— pasaban a contar como espacio vacío. Medido: el gate
        * reportaba 21,14 px muertos por tarjeta en las 21 de la pestaña; el
        * sobrante real es 1,04. `detail` se marcó por su cardinalidad, pero el
        * atributo gobierna las dos cosas y aquí empeoraba la medición.
        */}
      <div className="cmv2-defi-var-detail" data-type={valueType}>
        {cifras.base && !ausente && (chips.length > 0 || resumenNumerico) ? (
          <p className="cmv2-defi-var-base">
            {cifras.base}
            {cifras.multivalor ? <span>Un estudiante puede tener más de un valor.</span> : null}
          </p>
        ) : null}
        {valueType === "categorica" && (
          chips.length > 0 && !ausente ? (
            <>
              {/* Datos aulas 2026-11-15, ítem 2: filas de alto fijo, hasta
                  FILAS_DE_CATEGORIAS, y el resto en "+N". Las píldoras que
                  envolvían estiraban la fila entera de la grilla. */}
              <ul
                className="cmv2-defi-var-cats"
                aria-label={`Categorías observadas de ${base.label}`}
                data-qa-geometry-group={`calc-variable-categorias-${base.role}`}
                data-qa-geometry-contract="equal"
              >
                {chips.map((item) => (
                  <li key={item.clave} className="cmv2-defi-var-cat" title={item.titulo} data-qa-geometry-member>
                    <b>{item.rotulo}</b>
                    {item.n > 0 && <em>{fmtInt(item.n)}</em>}
                  </li>
                ))}
              </ul>
              {masChips > 0 && <p className="cmv2-defi-var-mas">+{fmtInt(masChips)} más</p>}
            </>
          ) : leyendo && selectValue && !ausente ? (
            <>
              {/* Mientras se lee, el esqueleto de la tarjeta llena: la tarjeta
                  no colapsa a una línea y no salta cuando llegan las cifras. */}
              <p className="cmv2-defi-var-detail-note" role="status">Leyendo la columna.</p>
              <div
                className="cmv2-defi-var-cats"
                data-esqueleto="true"
                aria-hidden="true"
                data-qa-geometry-group={`calc-variable-categorias-${base.role}`}
                data-qa-geometry-contract="equal"
              >
                {Array.from({ length: FILAS_DE_CATEGORIAS }, (_, i) => (
                  <span key={i} className="cmv2-defi-var-cat-hueco" data-qa-geometry-member />
                ))}
              </div>
            </>
          ) : (
            <p className="cmv2-defi-var-detail-note">
              {ausente
                ? "Elige la columna que corresponde."
                : !selectValue
                  ? "Asigna una columna para leer sus categorías."
                  : notaDeLectura
                      ? notaDeLectura
                      : !hasFrame
                      ? "Construye el marco para ver las categorías de esta columna."
                      : "Sin categorías detectadas en esta columna."}
            </p>
          )
        )}

        {valueType === "numerica" && (
          resumenNumerico && !ausente ? (
            <>
              <div
                className="cmv2-defi-var-numeric"
                aria-label={`Resumen numérico de ${base.label}`}
                data-qa-geometry-group={`calc-variable-rango-${base.role}`}
                data-qa-geometry-contract="equal"
              >
                <span data-qa-geometry-member><small>Valores</small><b>{fmtInt(resumenNumerico.count)}</b></span>
                <span data-qa-geometry-member><small>Mín.</small><b>{fmtInt(resumenNumerico.min)}</b></span>
                <span data-qa-geometry-member><small>Máx.</small><b>{fmtInt(resumenNumerico.max)}</b></span>
                <span data-qa-geometry-member><small>Media</small><b>{fmtMean(resumenNumerico.mean)}</b></span>
              </div>
              {cifras.fueraDeRango ? <p className="cmv2-defi-var-aviso" role="note">{cifras.fueraDeRango}</p> : null}
            </>
          ) : leyendo && selectValue && !ausente ? (
            <>
              <p className="cmv2-defi-var-detail-note" role="status">Leyendo la columna.</p>
              <div
                className="cmv2-defi-var-numeric"
                data-esqueleto="true"
                aria-hidden="true"
                data-qa-geometry-group={`calc-variable-rango-${base.role}`}
                data-qa-geometry-contract="equal"
              >
                {Array.from({ length: 4 }, (_, i) => (
                  <span key={i} className="cmv2-defi-var-num-hueco" data-qa-geometry-member />
                ))}
              </div>
            </>
          ) : (
            <p className="cmv2-defi-var-detail-note">
              {ausente
                ? "Elige la columna que corresponde."
                : !selectValue
                  ? "Asigna una columna para ver su rango."
                  : notaDeLectura
                      ? notaDeLectura
                      : !hasFrame
                      ? "Construye el marco para ver el rango de esta variable numérica."
                      : "Sin valores numéricos legibles en esta columna."}
            </p>
          )
        )}

        {valueType === "identificador" && (
          <p className="cmv2-defi-var-detail-note is-identifier">
            Identificador: se usa fila por fila (no se resume por categorías).
          </p>
        )}
      </div>
    </article>
  );
}

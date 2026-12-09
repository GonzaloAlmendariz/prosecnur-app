// =============================================================================
// InstrumentRevisionBindingNotice — el enlace de la base con su revisión
// =============================================================================
// Al cerrar la carga, el backend compara el hash canónico del XLSForm cargado
// contra las revisiones publicadas en el Editor y liga la base con la que
// coincida. De ese enlace dependen las decisiones que Validación y Analítica
// heredan del instrumento sellado.
//
// Sin esta superficie el resultado era invisible: el usuario publicaba en el
// Editor, cargaba un archivo distinto en Procesamiento y nunca se enteraba de
// que su revisión no estaba surtiendo efecto. Solo hablamos cuando hay algo
// que decir — si no hay revisiones publicadas en el proyecto, callamos.
// =============================================================================

import { ShieldCheck, TriangleAlert } from "../../vendor/lucide-react";
import type { EstudioBase } from "../../api/estudio";
import type { SessionState } from "../../api/core";

export type VigenciaDeRevision = { revisionNo: number; ultimaNo: number };

/**
 * La revisión que usa la base y la última de su formulario, o `null`. El
 * backend manda `null` o `{}` cuando la base no está ligada a un formulario.
 */
export function vigenciaDeRevision(valor: SessionState["instrument_revision_vigencia"]): VigenciaDeRevision | null {
  if (!valor || typeof valor !== "object") return null;
  const revisionNo = Number(valor.revision_no);
  const ultimaNo = Number(valor.ultima_no);
  if (!Number.isInteger(revisionNo) || !Number.isInteger(ultimaNo) || revisionNo < 1 || ultimaNo < 1) return null;
  return { revisionNo, ultimaNo };
}

/** Cómo se trae a la base el formulario vigente del editor, sin exportarlo ni volver a subirlo. */
const COMO_USAR_EL_DEL_EDITOR = "En la tarjeta del formulario, reemplázalo con \"Usar el formulario del editor\".";

export type InstrumentRevisionBindingNoticeProps = {
  /**
   * Estado del enlace. Se acepta suelto porque la única fuente disponible en
   * un estudio de una sola base es `session/state`: la página solo consulta
   * `/api/estudio` en modo multibase, que es justo donde esto no hace falta.
   */
  binding?: string | null;
  /** Alternativa cuando sí hay una base del estudio a mano (multibase). */
  base?: EstudioBase | null;
  /** Revisión de la base y última del formulario (recorrido entre módulos, 2026-12-09). */
  vigencia?: VigenciaDeRevision | null;
};

export function InstrumentRevisionBindingNotice({
  binding: bindingProp,
  base,
  vigencia = null,
}: InstrumentRevisionBindingNoticeProps) {
  const binding = bindingProp ?? base?.instrument_revision_binding ?? null;

  // `none_published` es el estado normal de un proyecto que no usa el Editor:
  // no hay nada que explicar y un aviso sería ruido.
  if (!binding || binding === "none_published") return null;

  // Publicar otra revisión en Formularios no cambia la base: lo decía solo el editor y Carga seguía en verde.
  if (binding === "matched" && vigencia && vigencia.revisionNo < vigencia.ultimaNo) {
    return (
      <div className="pulso-instrument-binding is-warn" role="note">
        <TriangleAlert size={13} aria-hidden="true" />
        <span>
          Esta base usa la revisión {vigencia.revisionNo} del formulario y en Formularios ya está publicada la
          revisión {vigencia.ultimaNo}. Validación y Analítica siguen con la {vigencia.revisionNo}. {COMO_USAR_EL_DEL_EDITOR}
        </span>
      </div>
    );
  }

  if (binding === "matched") {
    return (
      <div className="pulso-instrument-binding is-ok" role="note">
        <ShieldCheck size={13} aria-hidden="true" />
        <span>
          Este formulario corresponde a {vigencia ? `la revisión ${vigencia.revisionNo}, la última publicada` : "una revisión publicada"} en
          el Editor. Validación y Analítica aplicarán sus decisiones.
        </span>
      </div>
    );
  }

  const detalle = binding === "unreadable"
    ? "No pudimos leer este archivo como XLSForm para compararlo con las revisiones publicadas."
    : `El archivo cargado no coincide con ninguna revisión publicada en el Editor, así que sus decisiones no se aplicarán a esta base. ${COMO_USAR_EL_DEL_EDITOR} También sirve exportar el instrumento desde el Editor y cargarlo aquí, o publicar una revisión del formulario que estás usando.`;

  return (
    <div className="pulso-instrument-binding is-warn" role="note">
      <TriangleAlert size={13} aria-hidden="true" />
      <span>{detalle}</span>
    </div>
  );
}

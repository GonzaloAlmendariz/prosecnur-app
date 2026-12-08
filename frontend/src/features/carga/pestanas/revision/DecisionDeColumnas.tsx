import { Check, Loader2 } from "../../../../vendor/lucide-react";
import type { ColumnaADeclarar } from "../../../../api/baseVariables";
import type { CargaReviewPropia } from "../../../../api/client";
import { PanelDeMesa } from "../../../../components/procesamiento/PanelDeMesa";
import { PieConEfecto } from "../../../../components/procesamiento/PieConEfecto";
import { PulsoButton, PulsoButtonEnlace } from "../../../../components/PulsoButton";
import { hrefVariablesBase } from "../../direccionesDeCarga";
import { columnasAIncorporar } from "./comprobacionesModel";

/**
 * La decisión sobre las columnas fuera del formulario (prototipo
 * "carga-revision", columna derecha). Un solo criterio, la declaración (ADR
 * 0106; decisión de Gonzalo del 2026-12-08): "Incorporar" declara las marcadas
 * con la propuesta de Variables y el mismo `POST /api/carga/base-variables/declarar`
 * que usa Carga › Variables. Editar etiquetas o quitar una incorporada se hace
 * en Variables, con la base revisada en la dirección.
 *
 * El prototipo ofrece una tercera salida, "Marcar como dato personal": el motor
 * todavía no la guarda (pedido M-C8), así que no se ofrece.
 */
export function DecisionDeColumnas({
  extras,
  marcadas,
  base,
  puedeDeclarar,
  guardando,
  error,
  ocupado,
  onIncorporar,
}: {
  extras: readonly CargaReviewPropia[];
  marcadas: readonly string[];
  /** Base revisada; `null` en una sesión sin estudio, donde no hay dónde declarar. */
  base: string | null;
  puedeDeclarar: boolean;
  guardando: boolean;
  error: string;
  ocupado: boolean;
  onIncorporar: (columnas: ColumnaADeclarar[]) => void;
}) {
  const entran = columnasAIncorporar(extras, marcadas);
  const incorporadas = extras.filter((e) => e.declarada).map((e) => e.name);
  const declarable = puedeDeclarar && Boolean(base);
  const pie = (
    <PieConEfecto
      className="pulso-revision-pie"
      cifra={entran.length}
      efecto={entran.length === 1
        ? "columna entra al formulario de esta base como pregunta."
        : "columnas entran al formulario de esta base como preguntas."}
    >
      <PulsoButton
        variant="primary"
        size="lg"
        onClick={() => onIncorporar(entran)}
        disabled={guardando || ocupado || !declarable || entran.length === 0}
        title={!declarable
          ? "Esta base no está en el estudio: sus columnas no se pueden incorporar"
          : entran.length === 0 ? "Marca las columnas que quieres incorporar" : undefined}
      >
        {guardando ? <Loader2 size={15} className="pulso-spin" aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
        Incorporar
      </PulsoButton>
    </PieConEfecto>
  );
  return (
    <PanelDeMesa zona="decision" titulo="Decisión" pie={pie} etiquetaCuerpo="Decisión sobre las columnas">
      <div className="pulso-revision-decision-cuerpo" data-qa-geometry-group="carga/revision-decision" data-qa-geometry-contract="intrinsic" data-huecos-del-motor='"Marcar como dato personal" (M-C8)'>
        <section className="pulso-revision-bloque" aria-labelledby="pulso-revision-entran">
          <h4 id="pulso-revision-entran">Por incorporar</h4>
          {entran.length > 0 ? (
            <ul className="pulso-revision-nombres">{entran.map((c) => <li key={c.name}><code>{c.name}</code></li>)}</ul>
          ) : <p className="pulso-revision-nada">Ninguna marcada</p>}
        </section>
        <section className="pulso-revision-bloque" aria-labelledby="pulso-revision-incorporadas">
          <h4 id="pulso-revision-incorporadas">Incorporadas</h4>
          {incorporadas.length > 0 ? (
            <ul className="pulso-revision-nombres">{incorporadas.map((n) => <li key={n}><code>{n}</code></li>)}</ul>
          ) : <p className="pulso-revision-nada">Ninguna</p>}
        </section>
        {declarable && base ? (
          <PulsoButtonEnlace variant="secondary" size="sm" nav href={hrefVariablesBase(base)}>
            Editar en Variables
          </PulsoButtonEnlace>
        ) : null}
        {error ? <p className="pulso-revision-error" role="alert">{error}</p> : null}
      </div>
    </PanelDeMesa>
  );
}

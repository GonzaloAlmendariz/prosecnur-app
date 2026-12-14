import { Check } from "../../../../vendor/lucide-react";
import { Switch } from "../../../../components/Switch";

/**
 * **A qué facultad cuenta cada encuesta, y si quien no declaró sexo cubre
 * cuota.** Las dos opciones del ADR 0163, que hasta ahora sólo se podían poner
 * por API.
 *
 * Viven en el panel de cómo se mide el estudio porque cambian lo mismo que el
 * eje: de dónde sale el valor de cada respuesta y cuánto falta. Reusan la
 * geometría de ese panel (`aulas-como-mide-*`) para leerse como la misma clase
 * de decisión.
 *
 * - **La facultad declarada se ofrece apagada, con la razón, si el estudio no
 *   declara la pregunta.** Sin `faculty_var` no hay de dónde leerla y el motor
 *   se queda con la del aula; ofrecerla a ciegas parecería activa y no haría
 *   nada. La pregunta se declara en "Encuesta efectiva".
 * - **El interruptor dice lo que está encendido ahora**, no un formulario por
 *   enviar: por eso un `Switch` y no una casilla.
 */
export type CuentaPorDeclaracion = {
  /** `aula` (la del plan, el default) o `declarada`. */
  facultadAtribucion?: string;
  /** Si quien no declaró sexo descuenta de lo que falta. `true` es lo de siempre. */
  sinSexoCubre?: boolean;
};

export function AulasCuentaPorDeclaracion({
  facultadAtribucion, sinSexoCubre, facultadDeclarable, guardando = false, onGuardar = null,
}: CuentaPorDeclaracion & {
  /** El estudio declara la pregunta de facultad del estudiante. */
  facultadDeclarable: boolean;
  guardando?: boolean;
  /** `null` = sólo lectura. */
  onGuardar?: ((cambio: CuentaPorDeclaracion) => void) | null;
}) {
  const declarada = facultadAtribucion === "declarada";
  const cubre = sinSexoCubre !== false;
  const veto = !facultadDeclarable && !declarada;

  return (
    <>
      <div className="aulas-como-mide-campo" data-qa-geometry-group="aulas-como-mide-campo-4" data-qa-geometry-contract="intrinsic">
        <span className="aulas-como-mide-rotulo">Facultad de cada encuesta</span>
        <div className="aulas-como-mide-chips">
          <button
            type="button"
            className="aulas-sexo-chip aulas-como-mide-chip"
            aria-pressed={!declarada}
            disabled={!onGuardar || guardando || !declarada}
            onClick={() => onGuardar?.({ facultadAtribucion: "aula" })}
            title="La facultad del curso-horario donde se aplicó"
          >
            {!declarada ? <Check size={13} aria-hidden="true" /> : null}
            La del curso-horario
          </button>
          <button
            type="button"
            className="aulas-sexo-chip aulas-como-mide-chip"
            aria-pressed={declarada}
            disabled={!onGuardar || guardando || declarada || veto}
            onClick={() => onGuardar?.({ facultadAtribucion: "declarada" })}
            title={veto
              ? "El estudio no declara la pregunta de facultad del estudiante"
              : "La facultad que el estudiante declara, con la del curso-horario de respaldo"}
          >
            {declarada ? <Check size={13} aria-hidden="true" /> : null}
            La que declara el estudiante
            {veto ? <em>(sin pregunta)</em> : null}
          </button>
        </div>
        {veto ? (
          <p className="aulas-como-mide-nota">
            Declara la pregunta de facultad en "Encuesta efectiva" y quedará disponible.
          </p>
        ) : declarada ? (
          <p className="aulas-como-mide-nota">
            Sin respuesta reconocible, cuenta la del curso-horario.
          </p>
        ) : null}
      </div>

      <div className="aulas-como-mide-campo" data-qa-geometry-group="aulas-como-mide-campo-5" data-qa-geometry-contract="intrinsic">
        <span className="aulas-como-mide-rotulo" id="aulas-cuenta-sin-sexo">Encuestas sin sexo declarado</span>
        <div className="aulas-como-mide-fecha">
          <Switch
            checked={cubre}
            id="aulas-cuenta-sin-sexo-interruptor"
            ariaLabel="Las encuestas sin sexo declarado cubren la cuota de su facultad"
            disabled={!onGuardar || guardando}
            onToggle={() => onGuardar?.({ sinSexoCubre: !cubre })}
          />
          <label htmlFor="aulas-cuenta-sin-sexo-interruptor">Cubren la cuota de su facultad</label>
        </div>
        <p className="aulas-como-mide-nota">
          {cubre
            ? "Lo que falte en cualquier cuota de sexo se descuenta con ellas."
            : "La cuota de cada sexo solo la cubre quien lo declaró."}
        </p>
      </div>
    </>
  );
}

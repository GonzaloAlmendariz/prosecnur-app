import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { fechaCorta } from "../../pestanas/cabeceraDeValidacion";

/** Lo que se explora: una de las dos bases o lo que cambió entre ellas. */
export type VistaDeLaBase = "raw" | "final" | "diferencias";

const OPCIONES: readonly { valor: VistaDeLaBase; etiqueta: string }[] = [
  { valor: "raw", etiqueta: "Recibida" },
  { valor: "final", etiqueta: "Limpia" },
  { valor: "diferencias", etiqueta: "Diferencias" },
];

/**
 * Versión de la base que se explora, en la cabecera de la pestaña (prototipo,
 * D-F9): la recibida, la limpia o las diferencias entre las dos. "Limpia" y
 * "Diferencias" quedan deshabilitadas hasta que se cierre la base; cerrada, su
 * título dice cuándo.
 */
export default function FuenteToggle({
  vista,
  onChange,
  finalizedAt,
}: {
  vista: VistaDeLaBase;
  onChange: (v: VistaDeLaBase) => void;
  /** Cuándo se cerró la base; `null` si no está cerrada. */
  finalizedAt: string | null;
}) {
  const cerrada = !!finalizedAt;
  const cerradaEl = fechaCorta(finalizedAt);
  return (
    <GlidingRadioGroup
      value={vista}
      options={OPCIONES}
      getOptionValue={(o) => o.valor}
      onValueChange={(v) => {
        if (v !== "raw" && !cerrada) return;
        onChange(v);
      }}
      className="vx-seg"
      aria-label="Versión de la base"
      getOptionProps={(o) => ({
        disabled: o.valor !== "raw" && !cerrada,
        title:
          o.valor === "raw"
            ? "Respuestas tal como llegaron, antes de la limpieza y la codificación"
            : cerrada && o.valor === "diferencias"
              ? "Valores que cambió la limpieza, con su motivo"
            : cerrada
              ? cerradaEl ? `Base cerrada el ${cerradaEl}, con las decisiones de Hallazgos` : "Base cerrada, con las decisiones de Hallazgos"
              : "Disponible al cerrar la base",
      })}
    >
      {(o) => <span>{o.etiqueta}</span>}
    </GlidingRadioGroup>
  );
}

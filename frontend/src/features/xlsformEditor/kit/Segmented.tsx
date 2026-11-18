import { GlidingTabList } from "../../../components/GlidingTabList";
import "./kit.css";

// Control segmentado (Siempre | Con condición, Lista | Mapa, Todas | Sección | Pregunta).
// Es un radiogroup: una opción activa, con flechas, Inicio y Fin, y el fondo de la activa se desliza
// de una opción a otra (GlidingTabList).

export type SegmentedOption<T extends string> = { value: T; label: string; count?: number | string };

export type SegmentedProps<T extends string> = {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  "aria-label": string;
  size?: "sm" | "md";
};

export function Segmented<T extends string>({ value, options, onChange, size = "md", ...rest }: SegmentedProps<T>) {
  return (
    <GlidingTabList
      role="radiogroup"
      mode="tabs"
      aria-label={rest["aria-label"]}
      className={`xfk-seg xfk-seg--${size}`}
      activeKey={value}
      onRovingKeyChange={(clave) => {
        const destino = options.find((opt) => opt.value === clave);
        if (destino && destino.value !== value) onChange(destino.value);
      }}
    >
      {options.map((opt) => {
        const on = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            data-gliding-key={opt.value}
            role="radio"
            aria-checked={on}
            className={on ? "xfk-seg__opt is-on" : "xfk-seg__opt"}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
            {opt.count != null ? <span className="xfk-seg__count">{opt.count}</span> : null}
          </button>
        );
      })}
    </GlidingTabList>
  );
}

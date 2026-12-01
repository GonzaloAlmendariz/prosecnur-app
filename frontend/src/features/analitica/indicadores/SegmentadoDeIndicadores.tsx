// El segmentado del prototipo (`seg` y `pp-seg--vista`): fondo hundido y la
// opción elegida en relieve, con ícono si lo trae. El grupo es el del kit
// (`GlidingRadioGroup`): una sola parada de tabulador y las flechas eligen.

import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import type { LucideIcon } from "../../../vendor/lucide-react";

export type OpcionSegmentada<T extends string> = { valor: T; rotulo: string; icono?: LucideIcon };

export function SegmentadoDeIndicadores<T extends string>({ etiqueta, valor, opciones, onCambio, className }: {
  etiqueta: string;
  valor: T;
  opciones: readonly OpcionSegmentada<T>[];
  onCambio: (valor: T) => void;
  className?: string;
}) {
  return (
    <GlidingRadioGroup<OpcionSegmentada<T>, string>
      className={["ind-segmentado", className].filter(Boolean).join(" ")}
      aria-label={etiqueta}
      value={valor}
      options={opciones}
      getOptionValue={(o) => o.valor}
      onValueChange={(elegido) => {
        const opcion = opciones.find((o) => o.valor === elegido);
        if (opcion) onCambio(opcion.valor);
      }}
      getOptionProps={(_o, { checked }) => ({ className: checked ? "is-on" : undefined })}
    >
      {(o) => {
        const Icono = o.icono;
        return (
          <>
            {Icono ? <Icono size={14} aria-hidden="true" /> : null}
            <span className="ind-segmentado-rotulo">{o.rotulo}</span>
          </>
        );
      }}
    </GlidingRadioGroup>
  );
}

import { GlidingRadioGroup } from "../../../../components/GlidingRadioGroup";
import { formatoConteo } from "../../../../lib/formatoNumero";
import type { Franja } from "../rellamadas/momentoDeRellamada";

type Opcion = { id: Franja | "todas"; etiqueta: string; casos: number };

/** La cola entera o los casos que piden una llamada, por la franja que les toca. Sin rellamadas pedidas no aparece. */
export function AgendaDeCola({ franjas, total, elegida, onElegir }: {
  franjas: ReadonlyArray<{ id: Franja; etiqueta: string; casos: number }>;
  total: number;
  elegida: Franja | null;
  onElegir: (franja: Franja | null) => void;
}) {
  if (!franjas.length) return null;
  const opciones: Opcion[] = [{ id: "todas", etiqueta: "Toda la cola", casos: total }, ...franjas];
  return (
    <div className="mon-cola-agenda">
      <GlidingRadioGroup
        value={elegida ?? "todas"}
        options={opciones}
        getOptionValue={(opcion) => opcion.id}
        onValueChange={(id) => onElegir(id === "todas" ? null : id)}
        className="pulso-segmentado is-compacto"
        aria-label="Momento de la rellamada"
      >
        {(opcion) => <span>{opcion.etiqueta} <b>{formatoConteo(opcion.casos)}</b></span>}
      </GlidingRadioGroup>
    </div>
  );
}

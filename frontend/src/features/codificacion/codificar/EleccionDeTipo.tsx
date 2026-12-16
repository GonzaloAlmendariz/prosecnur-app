// "Única" o "Múltiple" en la cabecera de una abierta: si cada respuesta lleva un código o puede llevar varios.
//
// Hasta ahora una abierta salía múltiple solo si alguien importaba la matriz Excel con dos códigos por persona;
// en la mesa no había cómo pedirlo. Con "Múltiple" la mesa suma el código en vez de moverlo (como en el "Otro"
// de una múltiple) y la pregunta sale como selección múltiple: `<texto>_recod` con una columna 0/1 por código en
// la base, el SAV y el libro de códigos. La elección se guarda en el motor (POST /api/codificacion/varios-codigos).

import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";

export type EleccionDeTipo = {
  variosCodigos: boolean;
  /** Mientras se guarda la elección. */
  ocupada: boolean;
  /** Por qué no se guardó la última elección; vacío si se guardó. */
  error: string;
  /** Por qué no se puede volver a única (respuestas con dos códigos); `null` si se puede. */
  unicaBloqueada: string | null;
  onElegir: (multiple: boolean) => void;
};

type Opcion = { multiple: boolean; rotulo: string; ayuda: string };

const OPCIONES: readonly Opcion[] = [
  { multiple: false, rotulo: "Única", ayuda: "Un código por respuesta: sale como opción única" },
  { multiple: true, rotulo: "Múltiple", ayuda: "Varios códigos por respuesta: sale como selección múltiple, con una columna 0/1 por código" },
];

export function EleccionDeTipoSegmentado({ eleccion }: { eleccion: EleccionDeTipo }) {
  const { variosCodigos, ocupada, unicaBloqueada, onElegir } = eleccion;
  return (
    <GlidingRadioGroup
      value={variosCodigos}
      options={OPCIONES}
      getOptionValue={(o) => o.multiple}
      getOptionKey={(o) => (o.multiple ? "multiple" : "unica")}
      onValueChange={onElegir}
      className="pulso-segmentado is-compacto pulso-cc-eleccion-tipo"
      aria-label="Códigos por respuesta"
      aria-busy={ocupada || undefined}
      data-qa-geometry-member=""
      getOptionProps={(o) => {
        const bloqueada = !o.multiple && variosCodigos && !!unicaBloqueada;
        return {
          disabled: ocupada || bloqueada,
          title: bloqueada && unicaBloqueada ? unicaBloqueada : o.ayuda,
        };
      }}
    >
      {(o) => o.rotulo}
    </GlidingRadioGroup>
  );
}

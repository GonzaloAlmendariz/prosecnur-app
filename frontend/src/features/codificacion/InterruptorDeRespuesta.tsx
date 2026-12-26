type Props = {
  /** `"mixed"` es el de la cabecera cuando solo hay algunas respuestas elegidas. */
  elegida: boolean | "mixed";
  nombre: string;
  onAlternar: () => void;
  tabIndex?: number;
  title?: string;
};

/**
 * El interruptor que elige una respuesta o todas las que están a la vista. El clic se queda en él: la fila que lo
 * contiene tiene su propio clic.
 */
export function InterruptorDeRespuesta({ elegida, nombre, onAlternar, tabIndex, title }: Props) {
  return (
    <button
      type="button"
      role="switch"
      className="pulso-switch pulso-switch--sm pulso-cod-interruptor"
      aria-checked={elegida}
      aria-label={nombre}
      title={title}
      tabIndex={tabIndex}
      onClick={(evento) => {
        evento.stopPropagation();
        onAlternar();
      }}
    >
      <span className="pulso-switch-thumb" aria-hidden="true" />
    </button>
  );
}

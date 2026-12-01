import { RecorridoCarga, SegmentosRecorrido } from "../carga/RecorridoCarga";

/**
 * El escaparate del lobby (ADR 0154, regla 5): el recorrido de los siete módulos con las escenas, el orden y el
 * tramo aprobados el 6 de noviembre. Es el mismo componente que la pantalla de carga; sólo cambia de lado y la barra
 * de módulos sube a la cabecera. Las dos piezas montan juntas, así que sus relojes arrancan alineados.
 */
export function EscaparateLobby() {
  return (
    <div className="lobby-escaparate" aria-hidden="true">
      <RecorridoCarga transcurridoMs={0} />
      <div className="lobby-segmentos">
        <SegmentosRecorrido transcurridoMs={0} />
      </div>
    </div>
  );
}

// La réplica de la miniatura tomada en la tira, para el `DragOverlay`: la misma caja 16:9, la misma imagen o respaldo y el
// mismo número, sin ser un botón (el original queda en su sitio como hueco atenuado).

import type { Slide } from "../../../api/graficos";
import { ContenidoMiniatura } from "./miniaturas/ContenidoMiniatura";
import type { VistaMiniatura } from "./miniaturas/vistaMiniatura";
import type { LaminaEnEstructura } from "./modeloEstructura";

type Props = { lamina: LaminaEnEstructura; vista: VistaMiniatura; src: string | null; slide: Slide | undefined; activa: boolean };

export function FantasmaMiniatura({ lamina, vista, src, slide, activa }: Props) {
  return (
    <div className={`pulso-f6-miniatura-fantasma is-${vista}${activa ? " is-activa" : ""}`}>
      <ContenidoMiniatura vista={vista} src={src} slide={slide} lamina={lamina} />
      <span className="pulso-f6-miniatura-num" aria-hidden="true">{lamina.posicion}</span>
    </div>
  );
}

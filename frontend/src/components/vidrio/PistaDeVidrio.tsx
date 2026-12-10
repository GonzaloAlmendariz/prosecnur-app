import { GlassLayer } from "../../vendor/liquid-glass/glass-layer";

/**
 * Capa de vidrio de una barra propia (la pista de secciones del módulo). Va como primer hijo de un host
 * marcado con `data-glass-host`; no se hincha bajo el puntero, como el carril de las pestañas de la
 * librería. Hasta que dibuja, la barra conserva su aspecto actual.
 */
export function PistaDeVidrio() {
  return <GlassLayer material="clear" swell={false} />;
}

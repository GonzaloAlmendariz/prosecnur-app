/**
 * Logos de la identidad para la imagen de la página en la app. La imagen pinta los logos arriba, como la cabecera del
 * tablero (`ExportarImagen.ts`, `Encabezado.logos`); el visor los toma de su cabecera, que ya los muestra. La Vista
 * previa de la app no los pinta en su cabecera, así que se cargan aquí al montar las acciones: al hacer clic ya están
 * listos. Uno que no cargó queda fuera de la imagen (`ExportarImagen` solo pinta los que puede).
 */

import { useMemo } from "react";
import type { Logo } from "../modelo/tipos";

/** Un elemento de imagen por logo, en el orden de la identidad, con la dirección de su archivo. */
export function imagenesDeLogos(logos: readonly Logo[], url: (id: string) => string, crear: () => HTMLImageElement = () => new Image()): HTMLImageElement[] {
  return logos.map((l) => {
    const img = crear();
    img.decoding = "async";
    img.alt = l.alt;
    img.src = url(l.id);
    return img;
  });
}

/** Los logos de la identidad, cargados una vez por lista de logos. */
export function useLogosDeLaImagen(logos: readonly Logo[], url: (id: string) => string): readonly HTMLImageElement[] {
  const clave = JSON.stringify(logos.map((l) => [l.id, l.alt]));
  return useMemo(() => imagenesDeLogos((JSON.parse(clave) as [string, string][]).map(([id, alt]) => ({ id, alt })), url), [clave, url]);
}

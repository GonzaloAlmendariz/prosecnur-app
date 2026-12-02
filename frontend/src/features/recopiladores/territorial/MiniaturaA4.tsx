// Una hoja en miniatura (Revisión territorial, prototipo v42): la maqueta se dibuja a su ancho de pantalla y se
// reduce al ancho de la tarjeta con `zoom`, así la miniatura es la misma pieza que se ve en Material y no un dibujo
// aparte. El marco tiene la proporción del papel (A4 vertical o apaisado) y recorta lo que no cabe.
//
// Contrato de Superficie: el marco es el miembro del grupo `equal` que declara la rejilla que lo contiene; su alto
// sale del ancho de la columna y de la proporción del papel, nunca del contenido (C2).

import type { ReactNode } from "react";

import { useAnchoDe } from "./useAnchoDe";

type Props = {
  children: ReactNode;
  /** Ancho en px al que se dibuja la maqueta antes de reducirla. */
  lienzo?: number;
  apaisada?: boolean;
};

export function MiniaturaA4({ children, lienzo = 640, apaisada = false }: Props) {
  const [ancho, medir] = useAnchoDe();
  // Hasta la primera medida, una escala que cabe en la columna más angosta de la rejilla.
  const zoom = ancho ? ancho / lienzo : 0.25;
  const alto = Math.round(apaisada ? (lienzo * 210) / 297 : (lienzo * 297) / 210);
  return (
    <span ref={medir} className="rec-terr-miniatura" data-apaisada={apaisada || undefined}>
      {/* Exenta del barrido de colecciones: es la maqueta reducida, decorativa (aria-hidden); a tamaño real se audita
          en su pestaña de Material. */}
      <span className="rec-terr-miniatura-lienzo" style={{ width: lienzo, height: alto, zoom }} aria-hidden data-qa-geometry-exento>
        {children}
      </span>
    </span>
  );
}

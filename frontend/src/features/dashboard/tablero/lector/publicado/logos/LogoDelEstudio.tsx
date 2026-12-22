// Un logo del estudio en el tablero y en sus láminas. Es la misma imagen de siempre; si lleva el emblema de PULSO o de la
// PUCP, guarda además su versión para fondo oscuro, que `logoDelEstudio.css` muestra donde el logo va en blanco.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { logoEnNegativo } from "./emblemaEnNegativo";
import "./logoDelEstudio.css";

export function LogoDelEstudio({ src, alt }: { src?: string; alt: string }) {
  const ref = useRef<HTMLImageElement>(null);
  const [negativo, setNegativo] = useState<{ src?: string; uri: string } | null>(null);

  useEffect(() => {
    const img = ref.current;
    if (!img) return;
    let vigente = true;
    const medir = () => {
      void logoEnNegativo(img).then((uri) => {
        if (vigente && uri) setNegativo({ src, uri });
      });
    };
    if (img.complete && img.naturalWidth) medir();
    else img.addEventListener("load", medir, { once: true });
    return () => {
      vigente = false;
      img.removeEventListener("load", medir);
    };
  }, [src]);

  const uri = negativo?.src === src ? negativo?.uri : undefined;
  return (
    <img
      ref={ref}
      src={src}
      alt={alt}
      data-negativo={uri ? "" : undefined}
      style={uri ? ({ "--logo-negativo": `url("${uri}")` } as CSSProperties) : undefined}
    />
  );
}

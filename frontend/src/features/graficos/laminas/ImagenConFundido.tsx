// Imagen del visor o de una miniatura que se repinta con fundido cruzado (fundidoCruzado.ts). La capa anterior va
// detrás (`data-capa="anterior"`, debajo de la actual sin mover el DOM) y se desmonta al terminar el fundido de la nueva,
// así que nunca hay más de dos imágenes vivas ni una se queda retenida. Solo opacity.

import { useCallback, useLayoutEffect, useRef, useState, type AnimationEvent } from "react";
import { movimientoReducido } from "../arrastre/movimientoArrastre";
import { cambiarImagen, capasIniciales, fundidoTerminado, imagenCargada, imagenFallida, type Capas } from "./fundidoCruzado";

type Props = {
  src: string;
  /** Qué se está dibujando (la lámina y su parte): si cambia, la imagen nueva no funde con la anterior. */
  clave: string;
  alt: string;
  className?: string;
};

export function ImagenConFundido({ src, clave, alt, className }: Props) {
  const [capas, setCapas] = useState<Capas>(() => capasIniciales(src, clave));
  // La capa anterior conserva la clase con que se veía (una miniatura atenuada mientras se actualizaba sigue atenuada).
  const [claseAnterior, setClaseAnterior] = useState<string | undefined>(undefined);
  const claseVista = useRef(className);
  let vigentes = capas;
  const siguientes = cambiarImagen(capas, src, clave);
  if (siguientes !== capas) {
    vigentes = siguientes;
    setCapas(siguientes);
    if (siguientes.anterior && siguientes.anterior !== capas.anterior) setClaseAnterior(claseVista.current);
  }
  useLayoutEffect(() => { claseVista.current = className; });

  const imagen = useRef<HTMLImageElement | null>(null);
  const alCargar = useCallback((cargada: string) => setCapas((c) => imagenCargada(c, cargada, movimientoReducido())), []);
  const alFallar = useCallback((fallida: string) => setCapas((c) => imagenFallida(c, fallida)), []);
  const alTerminar = useCallback((e: AnimationEvent<HTMLImageElement>) => {
    if (e.target === e.currentTarget) setCapas(fundidoTerminado);
  }, []);

  // Sin animación computada (hoja sin cargar) no hay fin de fundido que esperar: la anterior se libera ya.
  useLayoutEffect(() => {
    if (vigentes.fase !== "entra" || !vigentes.anterior || !imagen.current) return;
    const nombre = getComputedStyle(imagen.current).animationName;
    if (!nombre || nombre === "none") setCapas(fundidoTerminado);
  }, [vigentes.fase, vigentes.anterior]);

  const { actual, anterior, fase } = vigentes;
  return (
    <>
      <img
        key={actual}
        ref={imagen}
        src={actual}
        alt={alt}
        draggable={false}
        className={className}
        data-capa={fase === "lista" ? undefined : fase}
        onLoad={() => alCargar(actual)}
        onError={() => alFallar(actual)}
        onAnimationEnd={fase === "entra" ? alTerminar : undefined}
      />
      {anterior && <img key={anterior} src={anterior} alt="" aria-hidden="true" draggable={false} className={claseAnterior} data-capa="anterior" />}
    </>
  );
}

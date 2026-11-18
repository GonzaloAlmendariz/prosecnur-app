import { useLayoutEffect, useState, type RefObject } from "react";
import { disponerRejilla, type DisposicionRejilla } from "./disposicionRejilla";

type Medida = { ancho: number; altoVentana: number };

function anchoUtil(elemento: HTMLElement): number {
  const estilo = window.getComputedStyle(elemento);
  const relleno = (Number.parseFloat(estilo.paddingLeft) || 0) + (Number.parseFloat(estilo.paddingRight) || 0);
  // `clientWidth` ya descuenta la barra de scroll cuando ocupa sitio (Windows).
  return Math.max(0, elemento.clientWidth - relleno);
}

/**
 * Mide el ancho útil del contenedor de la rejilla y el alto de la ventana, y devuelve el reparto de las
 * tarjetas. La primera medida se toma antes de pintar, así el Home no aparece con otro reparto un cuadro.
 */
export function useDisposicionRejilla(
  contenedor: RefObject<HTMLElement | null>,
  tarjetas: number,
): DisposicionRejilla {
  const [medida, setMedida] = useState<Medida>({ ancho: 0, altoVentana: 0 });

  useLayoutEffect(() => {
    const elemento = contenedor.current;
    if (!elemento || typeof window === "undefined") return undefined;
    const medir = () => {
      const siguiente = { ancho: anchoUtil(elemento), altoVentana: window.innerHeight };
      setMedida((previa) => (
        Math.abs(previa.ancho - siguiente.ancho) < 1 && previa.altoVentana === siguiente.altoVentana
          ? previa
          : siguiente
      ));
    };
    medir();
    const observador = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(medir);
    observador?.observe(elemento);
    window.addEventListener("resize", medir);
    return () => {
      observador?.disconnect();
      window.removeEventListener("resize", medir);
    };
    // El contenedor cambia de nodo al pasar del esqueleto a las tarjetas.
  }, [contenedor, tarjetas]);

  return disponerRejilla({ tarjetas, ...medida });
}

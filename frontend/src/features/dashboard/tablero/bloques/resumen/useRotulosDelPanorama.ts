/**
 * Dónde va el rótulo de cada punto de una franja del panorama (`ubicarRotulo`), con lo que mide el dibujo: el ancho y el
 * alto de la franja, el diámetro del punto y, en la letra del rótulo, el ancho de cada pregunta y de su cifra. Se mide por
 * layout (`clientWidth`, `offsetWidth`) y no con `getBoundingClientRect`, para que una lámina escalada no cambie la medida;
 * el rótulo está oculto hasta que se señala el punto, así que su letra se lee de su estilo y los textos se miden con el
 * medidor del reparto. Sin geometría (DOM de pruebas) devuelve `null` y el rótulo queda con su lado de partida.
 */

import { useLayoutEffect, useMemo, useState, type RefObject } from "react";
import { useMedidor } from "../comparado/reparto/medida";
import { rotuloDelPunto, ubicarRotulo, type UbicacionDelRotulo } from "./indicadores";

type MedidaDeLaFranja = {
  ancho: number;
  alto: number;
  punto: number;
  letra: number;
  familia: string;
  pesoPregunta: number;
  pesoCifra: number;
  relleno: number;
  altoRotulo: number;
};

const px = (v: string): number => Number.parseFloat(v) || 0;

function leer(franja: HTMLElement): MedidaDeLaFranja | null {
  const punto = franja.querySelector<HTMLElement>(".tb-panorama-punto");
  const rotulo = franja.querySelector<HTMLElement>(".tb-panorama-punto-rot");
  if (!punto || !rotulo || !franja.clientWidth || typeof getComputedStyle === "undefined") return null;
  const estilo = getComputedStyle(rotulo);
  const letra = px(estilo.fontSize);
  if (!letra) return null;
  const pregunta = rotulo.querySelector<HTMLElement>(".tb-panorama-punto-preg");
  const cifra = rotulo.querySelector<HTMLElement>(".tb-panorama-punto-cifra");
  // El alto de línea llega en px si el rótulo se pintó; oculto puede llegar como número o "normal".
  const linea = estilo.lineHeight.endsWith("px") ? px(estilo.lineHeight) : (Number.parseFloat(estilo.lineHeight) || 1.3) * letra;
  return {
    ancho: franja.clientWidth,
    alto: franja.clientHeight,
    punto: punto.offsetWidth,
    letra,
    familia: estilo.fontFamily || "system-ui, sans-serif",
    pesoPregunta: Number.parseInt(pregunta ? getComputedStyle(pregunta).fontWeight : estilo.fontWeight, 10) || 600,
    pesoCifra: Number.parseInt(cifra ? getComputedStyle(cifra).fontWeight : estilo.fontWeight, 10) || 700,
    relleno: px(estilo.paddingLeft) + px(estilo.paddingRight),
    altoRotulo: linea + px(estilo.paddingTop) + px(estilo.paddingBottom),
  };
}

const iguales = (a: MedidaDeLaFranja | null, b: MedidaDeLaFranja | null) =>
  a === b ||
  (!!a && !!b && Math.abs(a.ancho - b.ancho) < 0.5 && Math.abs(a.alto - b.alto) < 0.5 && a.punto === b.punto && a.letra === b.letra && a.familia === b.familia && a.relleno === b.relleno && a.altoRotulo === b.altoRotulo);

export type PuntoConRotulo = { clave: string; etiqueta: string; valor: number; dy: number };

/** La ubicación del rótulo de cada punto, por su clave; `null` mientras no hay medida. */
export function useRotulosDelPanorama(franja: RefObject<HTMLElement | null>, puntos: readonly PuntoConRotulo[], mediana: number | null): Map<string, UbicacionDelRotulo> | null {
  const [medida, setMedida] = useState<MedidaDeLaFranja | null>(null);
  useLayoutEffect(() => {
    const el = franja.current;
    if (!el) return undefined;
    const tomar = () => {
      const nueva = leer(el);
      setMedida((m) => (iguales(m, nueva) ? m : nueva));
    };
    tomar();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(tomar);
    ro.observe(el);
    return () => ro.disconnect();
  }, [franja, puntos.length]);
  const medir = useMedidor(medida?.familia ?? "system-ui, sans-serif");
  return useMemo(() => {
    if (!medida) return null;
    const posiciones = puntos.map((p) => ({ valor: p.valor, dy: p.dy }));
    return new Map(
      puntos.map((p, i) => {
        const rot = rotuloDelPunto(p.etiqueta, p.valor, mediana);
        // Un px de holgura por lado: el lienzo redondea distinto que el texto pintado.
        const u = ubicarRotulo(i, posiciones, mediana, {
          ancho: medida.ancho,
          alto: medida.alto,
          punto: medida.punto,
          pregunta: Math.ceil(medir(rot.pregunta, medida.pesoPregunta, medida.letra)) + 2,
          cifra: Math.ceil(medir(`: ${rot.cifra}`, medida.pesoCifra, medida.letra)) + 2,
          relleno: medida.relleno,
          altoRotulo: medida.altoRotulo,
        });
        return [p.clave, u] as const;
      }),
    );
  }, [medida, medir, puntos, mediana]);
}

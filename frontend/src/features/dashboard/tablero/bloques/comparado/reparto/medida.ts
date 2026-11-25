/**
 * Medidas del reparto: el ancho y la letra de la caja de los puntos o de la lista, el ancho de un texto en su letra y
 * dónde quedan las filas. Se mide por layout (`clientWidth`, `offsetTop`), no con `getBoundingClientRect`, para que una
 * lámina escalada o en vuelo no cambie la medida. Sin geometría (DOM de pruebas) todo vale 0 y el dibujo queda en su
 * forma de partida.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";

export type MedidaDeLaCaja = { ancho: number; letra: number; familia: string };

const SIN_MEDIDA: MedidaDeLaCaja = { ancho: 0, letra: 0, familia: "system-ui, sans-serif" };

/** Ancho y letra de la caja; se vuelven a medir cuando la caja cambia de ancho. */
export function useMedidaDeLaCaja(caja: RefObject<HTMLElement | null>): MedidaDeLaCaja {
  const [medida, setMedida] = useState<MedidaDeLaCaja>(SIN_MEDIDA);
  useLayoutEffect(() => {
    const el = caja.current;
    if (!el || typeof getComputedStyle === "undefined") return undefined;
    const leer = () => {
      const estilo = getComputedStyle(el);
      const nueva = { ancho: el.clientWidth, letra: Number.parseFloat(estilo.fontSize) || 0, familia: estilo.fontFamily || SIN_MEDIDA.familia };
      setMedida((m) => (Math.abs(m.ancho - nueva.ancho) < 0.5 && m.letra === nueva.letra && m.familia === nueva.familia ? m : nueva));
    };
    leer();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(leer);
    ro.observe(el);
    return () => ro.disconnect();
  }, [caja]);
  return medida;
}

export type Medidor = (texto: string, peso: number, tamano: number) => number;

/**
 * Cuántas veces terminó de cargar una letra del documento. Una medida tomada antes mide con la letra de respaldo, que
 * es más angosta: quien mide textos la lleva en sus dependencias para volver a medir con la letra ya puesta.
 */
export function useLetrasCargadas(): number {
  const [veces, setVeces] = useState(0);
  useEffect(() => {
    const letras = typeof document !== "undefined" ? document.fonts : undefined;
    if (!letras) return;
    let vivo = true;
    const otra = () => {
      if (vivo) setVeces((v) => v + 1);
    };
    // Si al montar todavía hay letras en camino, se vuelve a medir cuando lleguen.
    if (letras.status !== "loaded") void letras.ready.then(otra);
    letras.addEventListener?.("loadingdone", otra);
    return () => {
      vivo = false;
      letras.removeEventListener?.("loadingdone", otra);
    };
  }, []);
  return veces;
}

/**
 * Mide textos con un lienzo en la familia de la caja; sin lienzo, una estimación por letras. Las medidas se guardan, y
 * se descartan cuando termina de cargar una letra: guardadas de antes, dejaban la columna de los rótulos más angosta
 * que su texto y una palabra partida por dentro ("Bastant" y "e", barrido del 2026-11-25).
 */
export function useMedidor(familia: string): Medidor {
  const lienzo = useRef<CanvasRenderingContext2D | null | undefined>(undefined);
  const letras = useLetrasCargadas();
  return useMemo(() => {
    const cache = new Map<string, number>();
    return (texto: string, peso: number, tamano: number) => {
      const clave = `${peso}|${tamano}|${texto}`;
      const ya = cache.get(clave);
      if (ya !== undefined) return ya;
      if (lienzo.current === undefined) {
        try {
          lienzo.current = typeof document !== "undefined" ? (document.createElement("canvas").getContext("2d") ?? null) : null;
        } catch {
          // Un DOM de pruebas sin lienzo: se estima por letras.
          lienzo.current = null;
        }
      }
      const ctx = lienzo.current;
      let ancho = texto.length * tamano * 0.56;
      if (ctx) {
        // El lienzo no conoce las familias del sistema de Safari y Chrome por su alias: van como `system-ui`.
        ctx.font = `${peso} ${tamano}px ${familia.replace(/-apple-system|BlinkMacSystemFont/g, "system-ui")}`;
        // Las cifras van en números tabulares; el lienzo no los aplica, así que se toma el ancho del cero por dígito.
        const digitos = (texto.match(/\d/g) ?? []).length;
        const resto = texto.replace(/\d/g, "");
        ancho = ctx.measureText(resto).width + digitos * ctx.measureText("0").width;
      }
      cache.set(clave, ancho);
      return ancho;
    };
    // `letras` no se lee: cambia para que el medidor y su memoria se rehagan con la letra ya cargada.
  }, [familia, letras]);
}

export type MedidaDeFilas = { arriba: number; alto: number; centros: number[]; paso: number };

const igualesFilas = (a: MedidaDeFilas | null, b: MedidaDeFilas | null): boolean =>
  a === b || (!!a && !!b && Math.abs(a.arriba - b.arriba) < 0.5 && Math.abs(a.alto - b.alto) < 0.5 && a.centros.length === b.centros.length && a.centros.every((c, i) => Math.abs(c - b.centros[i]) < 0.5));

/** Dónde quedan las filas (`selector`, hijos directos de la caja): arriba, alto, centro de cada una y su paso. */
export function useFilas(caja: RefObject<HTMLElement | null>, selector: string): MedidaDeFilas | null {
  const [filas, setFilas] = useState<MedidaDeFilas | null>(null);
  useLayoutEffect(() => {
    const el = caja.current;
    if (!el) return;
    const hijos = [...el.querySelectorAll<HTMLElement>(`:scope > ${selector}`)];
    if (!hijos.length || !hijos[0].offsetHeight) {
      if (filas !== null) setFilas(null);
      return;
    }
    const primera = hijos[0];
    const ultima = hijos[hijos.length - 1];
    const nueva: MedidaDeFilas = {
      arriba: primera.offsetTop,
      alto: ultima.offsetTop + ultima.offsetHeight - primera.offsetTop,
      centros: hijos.map((h) => h.offsetTop + h.offsetHeight / 2),
      paso: primera.offsetHeight,
    };
    if (!igualesFilas(filas, nueva)) setFilas(nueva);
  });
  return filas;
}

/** La fila cuyo centro queda más cerca de `y`. */
export function filaMasCercana(centros: readonly number[], y: number): number {
  let mejor = -1;
  let distancia = Infinity;
  centros.forEach((c, i) => {
    const d = Math.abs(c - y);
    if (d < distancia) {
      distancia = d;
      mejor = i;
    }
  });
  return mejor;
}

/**
 * Una cifra partida en su separador decimal, para alinear la columna por el punto: "67.8 %" da "67" y ".8 %"; sin
 * decimal, todo va antes del separador.
 */
export function partirEnElDecimal(texto: string): [antes: string, despues: string] {
  const m = /^(.*?\d)(\.\d.*)$/.exec(texto);
  return m ? [m[1], m[2]] : [texto, ""];
}

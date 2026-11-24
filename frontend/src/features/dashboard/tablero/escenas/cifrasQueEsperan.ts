/**
 * Mismo encuadre con otro estado (otro filtro): la barra va del valor anterior al nuevo en su propia transición
 * (`bloques/animacion/animacion.css`, `--motion-dur-slow`), y la cifra escrita al lado cuenta del valor anterior al nuevo
 * en el mismo tiempo, como las cifras que cuentan de los bloques del tablero (`useCifraQueCuenta`, con su misma curva,
 * `valorEnElTiempo`). Así nunca se ve una etiqueta nueva junto a una barra vieja, y la cifra no desaparece mientras la
 * barra viaja (revisión del 2026-11-23: antes se ocultaba y reaparecía al final).
 *
 * El texto lo escribe React; aquí solo se recorren los valores intermedios en el mismo nodo de texto y se termina
 * siempre en el texto exacto que puso React. Si React escribe otro valor a mitad de camino, la cuenta sigue desde el
 * valor que se ve hacia el nuevo. Solo mira cambios de texto en su sitio (la misma cifra con otro valor): un bloque que
 * entra o se vuelve a dibujar entero no cuenta. Con el movimiento reducido no hace nada.
 *
 * Ninguna cifra se calcula: los valores intermedios son movimiento entre dos cifras publicadas por el motor.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, type RefObject } from "react";
import { deberiaContar, duracionDeToken, valorEnElTiempo } from "../modelo/movimiento";

/** Cifras escritas junto a una marca que se anima. */
export const CIFRAS_QUE_ESPERAN = ".tb-barra-valor, .tb-agrupada-fila small, .tb-dona-ley b, .tb-tramo-cifra, .tb-escala-total, .tb-calor-celda";

/** Lo que tarda la barra en llegar (`--motion-dur-slow`): la cifra cuenta en ese mismo tiempo. */
export const DURACION_DE_LA_CUENTA_MS = 420;

/** La primera cifra de un texto ("31.2 %", "1,283 casos"), con sus decimales y si separa miles. */
export function cifraDelTexto(texto: string): { valor: number; inicio: number; fin: number; decimales: number; miles: boolean } | null {
  const m = /-?\d[\d,]*(?:\.\d+)?/.exec(texto);
  if (!m) return null;
  const crudo = m[0];
  const valor = Number(crudo.replace(/,/g, ""));
  if (!Number.isFinite(valor)) return null;
  const punto = crudo.indexOf(".");
  return { valor, inicio: m.index, fin: m.index + crudo.length, decimales: punto < 0 ? 0 : crudo.length - punto - 1, miles: crudo.includes(",") };
}

/** El texto nuevo con su cifra cambiada por `valor`, escrita con los mismos decimales y separador de miles. */
export function textoConCifra(texto: string, valor: number): string {
  const c = cifraDelTexto(texto);
  if (!c) return texto;
  const fijo = valor.toFixed(c.decimales);
  const [entera, dec] = fijo.split(".");
  const conMiles = c.miles ? entera.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : entera;
  return `${texto.slice(0, c.inicio)}${dec !== undefined ? `${conMiles}.${dec}` : conMiles}${texto.slice(c.fin)}`;
}

/** Cambios de texto de una cifra en su sitio: el nodo de texto, lo que decía y lo que dice ahora. */
export type CambioDeCifra = { nodo: Text; antes: string; ahora: string };

/** Cuenta en curso por nodo: el cuadro pedido y el valor que se ve. */
const enCurso = new WeakMap<Text, { cuadro: number; mostrado: number }>();
/**
 * Escrituras de la propia cuenta que el observador todavía no vio, por nodo. Lo demás lo escribió React, aunque el texto sea
 * el mismo que la cuenta acababa de poner: comparar textos dejaba la cuenta anterior corriendo hacia una cifra vieja.
 */
const propias = new WeakMap<Text, number>();

const escribir = (nodo: Text, texto: string) => {
  if (nodo.data === texto) return;
  propias.set(nodo, (propias.get(nodo) ?? 0) + 1);
  nodo.data = texto;
};

/** Las cifras que React escribió en su sitio (con lo que decían antes): los cambios que sobran a los de la propia cuenta. */
export function cifrasQueCambiaron(mutaciones: readonly MutationRecord[]): CambioDeCifra[] {
  const porNodo = new Map<Text, { veces: number; antes: string }>();
  for (const m of mutaciones) {
    if (m.type !== "characterData" || !(m.target instanceof Text) || !m.target.parentElement?.closest(CIFRAS_QUE_ESPERAN)) continue;
    const previo = porNodo.get(m.target);
    porNodo.set(m.target, { veces: (previo?.veces ?? 0) + 1, antes: previo?.antes ?? m.oldValue ?? "" });
  }
  return [...porNodo].flatMap(([nodo, { veces, antes }]) => {
    const suyas = propias.get(nodo) ?? 0;
    propias.delete(nodo);
    return veces > suyas ? [{ nodo, antes, ahora: nodo.data }] : [];
  });
}

/** La cifra cuenta del valor que se ve al nuevo, en el nodo de texto, y termina en el texto exacto de React. */
export function contarHastaElNuevo(c: CambioDeCifra, duracion = DURACION_DE_LA_CUENTA_MS): void {
  const previa = enCurso.get(c.nodo);
  if (previa) cancelAnimationFrame(previa.cuadro);
  const desde = previa ? previa.mostrado : cifraDelTexto(c.antes)?.valor ?? null;
  const hasta = cifraDelTexto(c.ahora)?.valor ?? null;
  if (desde === null || hasta === null || !deberiaContar(desde, hasta, false) || typeof requestAnimationFrame !== "function") {
    enCurso.delete(c.nodo);
    return;
  }
  const final = c.ahora;
  const inicio = typeof performance !== "undefined" ? performance.now() : Date.now();
  const estado = { cuadro: 0, mostrado: desde };
  enCurso.set(c.nodo, estado);
  escribir(c.nodo, textoConCifra(final, desde));
  const paso = (ahora: number) => {
    const t = Math.min(1, (ahora - inicio) / duracion);
    estado.mostrado = valorEnElTiempo(desde, hasta, t);
    escribir(c.nodo, t >= 1 ? final : textoConCifra(final, estado.mostrado));
    if (t < 1) estado.cuadro = requestAnimationFrame(paso);
    else enCurso.delete(c.nodo);
  };
  estado.cuadro = requestAnimationFrame(paso);
}

export function useCifrasQueEsperan(raiz: RefObject<HTMLElement | null>, activo: boolean): void {
  useEffect(() => {
    const el = raiz.current;
    if (!el || !activo || typeof MutationObserver === "undefined") return undefined;
    const duracion = duracionDeToken("--motion-dur-slow", DURACION_DE_LA_CUENTA_MS);
    const obs = new MutationObserver((ms) => {
      for (const c of cifrasQueCambiaron(ms)) contarHastaElNuevo(c, duracion);
    });
    obs.observe(el, { subtree: true, characterData: true, characterDataOldValue: true });
    return () => obs.disconnect();
  }, [raiz, activo]);
}

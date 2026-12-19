/**
 * Un gráfico en foco llena su zona (diseño, sección 3; guía del prototipo, `componerFoco`): con la letra mayor con la que
 * entra, su alto es el natural más un aire por fila y las filas se reparten ese alto por igual. El grueso de la barra crece
 * con el paso de fila. La letra la elige el mismo ajuste de las escenas (`ajuste.ts`).
 *
 * Solo mide y escribe en el lugar del gráfico: su alto, el paso de fila de las barras (`--esc-paso`) y que es un ajuste de foco
 * (`data-ajuste="foco"`, que lee `foco.css`). Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { rotulosEnteros } from "../bloques/cortePorPalabra";
import { ajustarBloque, sinRepetirMovimientos } from "./ajuste";
import { altoDeLaPareja, altoEnFoco, pasoDeFila } from "./disposicion";

/** Letra de cuerpo de un bloque, en píxeles antes de su escala. */
const LETRA_DEL_BLOQUE = 13;

/** Filas que se reparten el alto, según lo que dibuja el bloque. */
export const FILAS_DE_FOCO = ".tb-barras > .tb-barra, .tb-escala > li, .tb-cruce > li, .tb-agrupadas > li, .tb-orden > .tb-orden-fila";

/** Dibujos que crecen con su caja: se ajustan con la caja entera y no por su alto natural. */
const DIBUJOS = new Set(["dona", "mapa_cobertura", "mapa_resultado", "radar", "lineas", "dispersion"]);
const CON_PLANO = new Set(["lineas", "dispersion"]);
/** Con menos ancho de cuerpo el mapa pone su lista debajo y las líneas dejan de nombrar todos sus grupos (`bloques.css`). */
const ANCHO_DEL_DIBUJO: Readonly<Record<string, number>> = { mapa_cobertura: 660, mapa_resultado: 660, lineas: 650 };

/** La letra mayor con que un dibujo entra en su caja entera, o `null` si ni con la menor. */
function ajustarDibujo(slot: HTMLElement, lugar: HTMLElement, articulo: HTMLElement): number | null {
  const ancho = ANCHO_DEL_DIBUJO[lugar.dataset.tipo ?? ""];
  // Los puntos de un plano son capas de su mismo ancho desplazadas (`bloques.css`): su ancho no es un desborde.
  const esPlano = CON_PLANO.has(lugar.dataset.tipo ?? "");
  const minimo = Number(slot.dataset.zoomMin) || 1;
  const max = Math.max(minimo, Math.min(Number(slot.dataset.zoomMax) || 1, ancho ? slot.clientWidth / ancho : Infinity));
  const cuerpo = articulo.querySelector<HTMLElement>(".tb-bloque-cuerpo");
  slot.dataset.ajuste = "foco";
  slot.removeAttribute("data-compacto");
  for (let z = max; z >= minimo - 1e-6; z = Math.round((z - 0.05) * 100) / 100) {
    lugar.style.setProperty("--lam-zoom", String(Math.round(z * 100) / 100));
    slot.style.setProperty("--foco-letra", (z * LETRA_DEL_BLOQUE).toFixed(1));
    const listas = [...articulo.querySelectorAll<HTMLElement>(".tb-dona-ley, .tb-radar-valores, .tb-mapa-numeros, .tb-lineas-x > span > *")];
    const alto = (el: HTMLElement) => el.scrollHeight > el.clientHeight + 2;
    const desborda = (el: HTMLElement) => alto(el) || el.scrollWidth > el.clientWidth + 2;
    if ((!cuerpo || !(esPlano ? alto(cuerpo) : desborda(cuerpo))) && !listas.some(desborda) && articulo.getBoundingClientRect().height <= lugar.getBoundingClientRect().height + 1) return z;
  }
  return null;
}

/** Lo que quedó de un gráfico ajustado: la escala de su letra, su alto, sus filas y si llena su caja sin entrar entero. */
type Ajustado = { zoom: number; alto: number; filas: number; lleno: boolean };

/** El alto del enunciado sobre el dibujo, en unidades de lámina. */
const altoDeLaCabeza = (slot: HTMLElement): number => slot.querySelector<HTMLElement>(":scope > .tb-esc-bloque-cab")?.offsetHeight ?? 0;

/** El alto de un gráfico ya ajustado y el grueso de sus barras. */
function ponerAlto(slot: HTMLElement, alto: number, filas: number, letra: number): void {
  slot.style.height = `${Math.round(alto)}px`;
  const lugar = slot.querySelector<HTMLElement>(".tb-lam-bloque");
  const k = slot.getBoundingClientRect().height / (slot.offsetHeight || 1) || 1;
  const cabecera = lugar && altoDeLaCabeza(slot) ? (lugar.getBoundingClientRect().top - slot.getBoundingClientRect().top) / k : 0;
  if (filas) slot.style.setProperty("--esc-paso", `${pasoDeFila(alto - cabecera, filas, letra)}em`);
  else slot.style.removeProperty("--esc-paso");
}

/** Ajusta un gráfico en foco a su lugar, con un alto mínimo para su enunciado (`cabeza`, en unidades de lámina). */
export function ajustarEnFoco(slot: HTMLElement, conTarjeta: boolean, cabeza = 0): Ajustado | null {
  const tope = Number(slot.dataset.alto) || slot.offsetHeight;
  slot.style.height = `${tope}px`;
  slot.style.removeProperty("--esc-paso");
  if (cabeza > 0) slot.style.setProperty("--foco-cab", `${cabeza}px`);
  else slot.style.removeProperty("--foco-cab");
  // El enunciado va a 0.8 de la letra del gráfico: se mide con la mayor y después toma la que quedó.
  slot.style.setProperty("--foco-letra", String((Number(slot.dataset.zoomMax) || 1) * LETRA_DEL_BLOQUE));
  rotulosEnteros(slot);
  const dibujo = slot.querySelector<HTMLElement>(".tb-lam-bloque");
  const marcoDelDibujo = dibujo?.querySelector<HTMLElement>(".tb-bloque");
  if (dibujo && marcoDelDibujo && DIBUJOS.has(dibujo.dataset.tipo ?? "") && slot.dataset.formaComparada === undefined) {
    const z = sinRepetirMovimientos(slot, () => ajustarDibujo(slot, dibujo, marcoDelDibujo));
    if (z !== null) return { zoom: z, alto: tope, filas: 0, lleno: false };
  }
  const r = ajustarBloque(slot);
  if (!r) return null;
  const letra = r.zoom * LETRA_DEL_BLOQUE;
  slot.style.setProperty("--foco-letra", letra.toFixed(1));
  // Ni con la letra menor entra: se queda con la caja entera y dice cuántas filas faltan.
  if (r.lleno) return { zoom: r.zoom, alto: tope, filas: 0, lleno: true };
  const lugar = slot.querySelector<HTMLElement>(".tb-lam-bloque");
  const articulo = lugar?.querySelector<HTMLElement>(".tb-bloque");
  if (!lugar || !articulo) return { zoom: r.zoom, alto: tope, filas: 0, lleno: true };
  // El alto natural se mide con el paso de partida: el foco pone después el suyo.
  slot.style.removeProperty("--esc-paso");
  const k = slot.getBoundingClientRect().height / (slot.offsetHeight || 1) || 1;
  const cab = slot.querySelector<HTMLElement>(":scope > .tb-esc-bloque-cab");
  const cabecera = cab ? lugar.getBoundingClientRect().top - slot.getBoundingClientRect().top : 0;
  const natural = (articulo.getBoundingClientRect().height + cabecera) / k;
  const filas = slot.querySelectorAll(FILAS_DE_FOCO).length;
  // El tope es el alto de su lugar: sin repisa la zona llega hasta el pie (`zonaDeFoco`) y el gráfico no se queda en 448.
  const alto = altoEnFoco({ tipo: lugar.dataset.tipo ?? "", comparado: slot.dataset.formaComparada !== undefined, filas, natural, letra, conTarjeta, tope });
  slot.dataset.ajuste = "foco";
  ponerAlto(slot, alto, filas, letra);
  // Las barras apiladas crecen si hay sitio; si con ellas la leyenda no entra, quedan de su alto natural.
  slot.removeAttribute("data-foco-justo");
  const cuerpo = articulo.querySelector<HTMLElement>(".tb-bloque-cuerpo");
  if (cuerpo && cuerpo.scrollHeight > cuerpo.clientHeight + 2) slot.setAttribute("data-foco-justo", "");
  return { zoom: r.zoom, alto, filas, lleno: false };
}

/**
 * Ajusta todos los gráficos en foco de una escena. Dos a la vista llevan la misma letra, sus enunciados miden lo mismo (las
 * filas empiezan a la misma altura) y terminan a la misma altura.
 */
export function ajustarEscenaEnFoco(raiz: HTMLElement): void {
  const conTarjeta = raiz.querySelector(".tb-esc-lateral") !== null;
  const slots = [...raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-zoom-max]")];
  // Lo mismo que ya se ajustó en este mismo cuadro no se vuelve a ajustar: al comparar, el cambio de escena y el dibujo que
  // le sigue en la misma tarea (la capa que sale) pedían dos ajustes enteros seguidos, con decenas de layouts, antes del
  // primer cuadro del movimiento (QA del 2026-11-25). En el cuadro siguiente se vuelve a ajustar como siempre: el gráfico
  // comparado termina de acomodarse después y el ajuste tiene que seguirlo.
  const cuadro = cuadroActual();
  const firma = firmaDelFoco(slots, conTarjeta);
  const visto = yaAjustadas.get(raiz);
  if (cuadro !== null && visto?.cuadro === cuadro && visto.firma === firma) return;
  ajustarLasDelFoco(slots, conTarjeta);
  yaAjustadas.set(raiz, { firma: firmaDelFoco(slots, conTarjeta), cuadro });
}

/** La última firma ajustada de cada escena y el cuadro en que se ajustó. */
const yaAjustadas = new WeakMap<HTMLElement, { firma: string; cuadro: number | null }>();

/** La hora del cuadro en curso: la misma para todo lo que corre antes de pintarlo. Sin línea de tiempo (pruebas), `null`. */
const cuadroActual = (): number | null => {
  const t = typeof document !== "undefined" ? document.timeline?.currentTime : null;
  return typeof t === "number" ? t : null;
};

/**
 * Lo que decide el ajuste de los gráficos en foco: cada lugar (sus atributos y su estilo, con lo que el ajuste les dejó, y
 * su ancho) y lo que su dibujo tiene (su escala, su tipo, cuántas piezas y qué texto). No cuenta el estilo en línea de las
 * piezas de adentro: lo cambian los movimientos en curso (las marcas que viajan al comparar) y con él cada cuadro pedía el
 * ajuste entero otra vez.
 */
export function firmaDelFoco(slots: readonly HTMLElement[], conTarjeta: boolean): string {
  return JSON.stringify([
    conTarjeta,
    slots.map((s) => {
      const d = s.querySelector<HTMLElement>(".tb-lam-bloque");
      // Los atributos y el estilo del lugar y de su dibujo llevan lo que el ajuste dejó: un lugar recién montado (la escena
      // comparada que vuelve) no los tiene y se ajusta aunque su texto sea el de antes.
      const attrs = [...s.attributes].map((x) => `${x.name}=${x.value}`).join("|");
      return [attrs, d?.getAttribute("style") ?? "", s.offsetWidth, d?.dataset.tipo ?? "", d?.getElementsByTagName("*").length ?? 0, d?.textContent ?? ""];
    }),
  ]);
}

function ajustarLasDelFoco(slots: HTMLElement[], conTarjeta: boolean): void {
  const ajustados = slots.map((s) => ajustarEnFoco(s, conTarjeta));
  const puestos = ajustados.filter((a): a is Ajustado => a !== null);
  if (puestos.length < 2) return;
  const menor = Math.min(...puestos.map((a) => a.zoom));
  const conLetraComun = (s: HTMLElement, i: number, cabeza: number): void => {
    const suyo = s.dataset.zoomMax;
    s.dataset.zoomMax = String(menor);
    ajustados[i] = ajustarEnFoco(s, conTarjeta, cabeza);
    s.dataset.zoomMax = suyo;
  };
  slots.forEach((s, i) => {
    const a = ajustados[i];
    if (a && a.zoom > menor) conLetraComun(s, i, 0);
  });
  const cabezas = slots.map(altoDeLaCabeza);
  const mayor = Math.max(...cabezas);
  slots.forEach((s, i) => {
    if (cabezas[i] > 0 && cabezas[i] < mayor) conLetraComun(s, i, mayor);
  });
  const finales = ajustados.filter((a): a is Ajustado => a !== null);
  const alto = altoDeLaPareja(finales.map((a) => a.alto), finales.map((a) => a.filas));
  if (alto === null) return;
  slots.forEach((s, i) => {
    const a = ajustados[i];
    if (a && !a.lleno && Math.abs(a.alto - alto) > 0.5) ponerAlto(s, alto, a.filas, a.zoom * LETRA_DEL_BLOQUE);
  });
}

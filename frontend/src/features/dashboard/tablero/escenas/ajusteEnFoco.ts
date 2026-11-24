/**
 * Un gráfico en foco llena su zona (diseño, sección 3; guía del prototipo, `componerFoco`): con la letra mayor con la que
 * entra, su alto es el natural más un aire por fila y las filas se reparten ese alto por igual. El grueso de la barra crece
 * con el paso de fila. La letra la elige el mismo ajuste de las escenas (`ajuste.ts`).
 *
 * Solo mide y escribe en el lugar del gráfico: su alto, el grueso de la barra (`--foco-pista`) y que es un ajuste de foco
 * (`data-ajuste="foco"`, que lee `foco.css`). Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { rotulosEnteros } from "../bloques/cortePorPalabra";
import { ajustarBloque, sinRepetirMovimientos } from "./ajuste";
import { altoEnFoco, gruesoDeBarra } from "./disposicion";

/** Letra de cuerpo de un bloque, en píxeles antes de su escala. */
const LETRA_DEL_BLOQUE = 13;

/** Filas que se reparten el alto, según lo que dibuja el bloque. */
export const FILAS_DE_FOCO = ".tb-barras > .tb-barra, .tb-escala > li, .tb-cruce > li, .tb-agrupadas > li";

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

/** Ajusta un gráfico en foco a su lugar. `tope` es el alto de su lugar; devuelve la escala de su letra. */
export function ajustarEnFoco(slot: HTMLElement, conTarjeta: boolean): number | null {
  const tope = Number(slot.dataset.alto) || slot.offsetHeight;
  slot.style.height = `${tope}px`;
  slot.style.removeProperty("--foco-pista");
  // El enunciado va a 0.8 de la letra del gráfico: se mide con la mayor y después toma la que quedó.
  slot.style.setProperty("--foco-letra", String((Number(slot.dataset.zoomMax) || 1) * LETRA_DEL_BLOQUE));
  rotulosEnteros(slot);
  const dibujo = slot.querySelector<HTMLElement>(".tb-lam-bloque");
  const marcoDelDibujo = dibujo?.querySelector<HTMLElement>(".tb-bloque");
  if (dibujo && marcoDelDibujo && DIBUJOS.has(dibujo.dataset.tipo ?? "") && slot.dataset.formaComparada === undefined) {
    const z = sinRepetirMovimientos(slot, () => ajustarDibujo(slot, dibujo, marcoDelDibujo));
    if (z !== null) return z;
  }
  const r = ajustarBloque(slot);
  if (!r) return null;
  const letra = r.zoom * LETRA_DEL_BLOQUE;
  slot.style.setProperty("--foco-letra", letra.toFixed(1));
  // Ni con la letra menor entra: se queda con la caja entera y dice cuántas filas faltan.
  if (r.lleno) return r.zoom;
  const lugar = slot.querySelector<HTMLElement>(".tb-lam-bloque");
  const articulo = lugar?.querySelector<HTMLElement>(".tb-bloque");
  if (!lugar || !articulo) return r.zoom;
  slot.style.removeProperty("--esc-aire");
  const k = slot.getBoundingClientRect().height / (slot.offsetHeight || 1) || 1;
  const cab = slot.querySelector<HTMLElement>(":scope > .tb-esc-bloque-cab");
  const cabecera = cab ? lugar.getBoundingClientRect().top - slot.getBoundingClientRect().top : 0;
  const natural = (articulo.getBoundingClientRect().height + cabecera) / k;
  const filas = slot.querySelectorAll(FILAS_DE_FOCO).length;
  const alto = altoEnFoco({ tipo: lugar.dataset.tipo ?? "", comparado: slot.dataset.formaComparada !== undefined, filas, natural, letra, conTarjeta });
  slot.dataset.ajuste = "foco";
  slot.style.height = `${Math.round(alto)}px`;
  if (filas) slot.style.setProperty("--foco-pista", String(gruesoDeBarra(alto - cabecera, filas, letra)));
  // Las barras apiladas crecen si hay sitio; si con ellas la leyenda no entra, quedan de su alto natural.
  slot.removeAttribute("data-foco-justo");
  const cuerpo = articulo.querySelector<HTMLElement>(".tb-bloque-cuerpo");
  if (cuerpo && cuerpo.scrollHeight > cuerpo.clientHeight + 2) slot.setAttribute("data-foco-justo", "");
  return r.zoom;
}

/** Ajusta todos los gráficos en foco de una escena; dos a la vista llevan la misma letra. */
export function ajustarEscenaEnFoco(raiz: HTMLElement): void {
  const conTarjeta = raiz.querySelector(".tb-esc-lateral") !== null;
  const slots = [...raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-zoom-max]")];
  const letras = slots.map((s) => ajustarEnFoco(s, conTarjeta));
  const puestas = letras.filter((z): z is number => z !== null);
  if (puestas.length < 2) return;
  const menor = Math.min(...puestas);
  slots.forEach((s, i) => {
    const z = letras[i];
    if (z === null || z <= menor) return;
    const suyo = s.dataset.zoomMax;
    s.dataset.zoomMax = String(menor);
    ajustarEnFoco(s, conTarjeta);
    s.dataset.zoomMax = suyo;
  });
}

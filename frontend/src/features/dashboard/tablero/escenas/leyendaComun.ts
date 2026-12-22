/**
 * Una sola leyenda para los gráficos de una escena que usan la misma lista de respuestas: con dos escalas lado a lado,
 * la leyenda se repetía sobre cada una y, a media escena, sus nombres quedaban cortados. Si todos los gráficos a la
 * vista llevan la misma leyenda (mismos nombres y colores, en el mismo orden), la suya se oculta y la común va una vez
 * sobre todos ellos. Su renglón lo reserva la escena por el tipo de sus gráficos (`EscenaDibujada`), no
 * por sus cifras: las cajas no cambian al llegar los datos (C2).
 *
 * Mide el dibujo ya pintado, como el resto del ajuste. Superficie publicada: sin store ni `src/lib`.
 */

/** Alto del renglón que ocupa sobre los gráficos, en unidades de la escena. */
export const ALTO_DE_LA_LEYENDA = 34;

const LEYENDA = ".tb-bloque-cuerpo > .tb-escala-ley:not([hidden])";

/** Nombres y colores de una leyenda, para saber si dos dicen lo mismo. */
function firmaDeLeyenda(ley: Element): string {
  return [...ley.children].map((li) => `${(li.textContent ?? "").trim()}|${li.getAttribute("style") ?? ""}`).join("||");
}

/** Pone o quita la leyenda común de la escena. Va antes de ajustar los gráficos: sin la suya, cada uno gana ese alto. */
export function ponerLeyendaComun(raiz: HTMLElement): void {
  const lugar = raiz.querySelector<HTMLElement>(":scope > .tb-esc-leyenda");
  // Sin su renglón (en foco, con la tarjeta de diferencias, en la vista de la página) cada gráfico conserva la suya.
  if (!lugar) {
    raiz.removeAttribute("data-leyenda-comun");
    return;
  }
  const graficos = [...raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque.is-grafico")];
  const leyendas = graficos.map((g) => g.querySelector(LEYENDA));
  const primera = leyendas[0];
  const comun = graficos.length > 1 && !!primera && leyendas.every((l) => l !== null && firmaDeLeyenda(l) === firmaDeLeyenda(primera));
  const quitar = () => {
    raiz.removeAttribute("data-leyenda-comun");
    if (lugar.firstChild) lugar.replaceChildren();
  };
  if (!comun || !primera) {
    quitar();
    return;
  }
  const copia = primera.cloneNode(true) as HTMLElement;
  for (const a of ["data-larga", "data-oculta", "data-midiendo", "aria-label"]) copia.removeAttribute(a);
  lugar.replaceChildren(copia);
  // Va en un solo renglón: con muchas respuestas o nombres largos no entra, y cada gráfico conserva la suya, que sí se parte.
  if (copia.scrollWidth > lugar.clientWidth + 1) {
    quitar();
    return;
  }
  raiz.setAttribute("data-leyenda-comun", "");
}

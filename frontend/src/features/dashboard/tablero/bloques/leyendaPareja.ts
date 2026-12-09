/**
 * Leyendas de los bloques en fila, centradas y parejas (ítem 16 del checklist del 2026-11-26, reglas de Gonzalo):
 *
 * - En una fila si caben. Si no, se reparten de forma pareja entre las filas, con la más larga arriba: 5 opciones van
 *   3 y 2, 7 van 4 y 3, 6 van 3 y 3. No se deja que el salto natural de la fila deje una sola colgando.
 * - Si necesitaría más filas de las que el bloque admite (3; 2 bajo una dona) o si algún rótulo no cabe entero en el
 *   ancho, la leyenda no se muestra. La información sigue en los rótulos del gráfico, en la cifra al pasar el puntero y
 *   en el texto accesible. Oculta no deja hueco: sale del flujo.
 *
 * El reparto se calcula con aritmética sobre anchos medidos una sola vez (una escritura, una lectura de todos, una
 * escritura): sin bucles de lecturas y escrituras alternadas. El ancho que se fija a la lista hace que el salto natural
 * caiga donde pide el reparto; se comprueba simulando ese salto antes de aceptarlo.
 */

/** Cuántas opciones van en cada fila, de arriba abajo, y el ancho que se le pone a la lista (`null`: sin tope). */
export type RepartoDeLeyenda = { filas: number[]; ancho: number | null };

/** Filas que deja un salto natural con un ancho tope: cuántas opciones caben en cada una, de izquierda a derecha. */
export function saltoNatural(anchos: readonly number[], tope: number, hueco: number): number[] {
  const filas: number[] = [];
  let usado = -1;
  for (const a of anchos) {
    if (usado >= 0 && usado + hueco + a <= tope + 0.5) {
      usado += hueco + a;
      filas[filas.length - 1] += 1;
    } else {
      filas.push(1);
      usado = a;
    }
  }
  return filas;
}

/** Reparto parejo de `n` opciones en `r` filas, con las más largas arriba: 5 en 2 da [3, 2]. */
export function filasParejas(n: number, r: number): number[] {
  const base = Math.floor(n / r);
  const extra = n % r;
  return Array.from({ length: r }, (_, i) => base + (i < extra ? 1 : 0));
}

/**
 * Reparto de una leyenda: `null` si no cabe con elegancia (más filas que `maxFilas` o un rótulo más ancho que la línea).
 */
export function repartoDeLeyenda(anchos: readonly number[], disponible: number, hueco: number, maxFilas = 3): RepartoDeLeyenda | null {
  const n = anchos.length;
  if (!n || disponible <= 0) return { filas: n ? [n] : [], ancho: null };
  if (anchos.some((a) => a > disponible + 0.5)) return null;
  const linea = anchos.reduce((s, a) => s + a, 0) + hueco * (n - 1);
  if (linea <= disponible + 0.5) return { filas: [n], ancho: null };
  for (let r = 2; r <= Math.min(maxFilas, n); r += 1) {
    const objetivo = filasParejas(n, r);
    let desde = 0;
    let tope = 0;
    for (const k of objetivo) {
      const fila = anchos.slice(desde, desde + k);
      tope = Math.max(tope, fila.reduce((s, a) => s + a, 0) + hueco * (k - 1));
      desde += k;
    }
    if (tope > disponible + 0.5) continue;
    if (saltoNatural(anchos, tope, hueco).join(",") === objetivo.join(",")) return { filas: objetivo, ancho: Math.ceil(tope) };
  }
  return null;
}

/**
 * Escala con la que se ve una caja: la del lienzo de Diseño (`transform: scale`) o 1. Se mide en la lista entera, donde el
 * redondeo de `offsetWidth` pesa poco; una razón a menos de 1 % de 1 es ese redondeo y no una escala.
 */
export function escalaVista(el: HTMLElement): number {
  const maqueta = el.offsetWidth;
  const visto = el.getBoundingClientRect().width;
  if (!maqueta || !visto) return 1;
  const escala = visto / maqueta;
  return Math.abs(escala - 1) < 0.01 ? 1 : escala;
}

/** Leyendas que se reparten: las de la escala (y de los tipos que la usan) y la de la dona cuando va debajo. */
const LEYENDAS = ".tb-escala-ley, .tb-dona-ley";

/**
 * Reparte las leyendas en fila de un bloque. Las que van en columna (la de la dona a la derecha) no se tocan.
 */
export function repartirLeyendas(raiz: HTMLElement): void {
  const leyendas = [...raiz.querySelectorAll<HTMLElement>(LEYENDAS)].filter((l) => !l.hidden);
  if (!leyendas.length) return;
  // Lectura previa: cuáles van en fila (la de la dona a la derecha va en columna).
  const enFila = leyendas.map((l) => getComputedStyle(l).flexDirection !== "column");
  // Escritura: todas en una línea, sin tope ni recorte, para leer el ancho natural de cada opción.
  for (const l of leyendas) l.dataset.midiendo = "";
  // Lectura de todo.
  const medidas = leyendas.map((l, i) => {
    const estilo = getComputedStyle(l);
    const escala = escalaVista(l);
    const padre = l.parentElement;
    const ep = padre ? getComputedStyle(padre) : null;
    const disponible = padre && ep ? padre.clientWidth - (Number.parseFloat(ep.paddingLeft) || 0) - (Number.parseFloat(ep.paddingRight) || 0) : 0;
    return {
      enFila: enFila[i],
      hueco: Number.parseFloat(estilo.columnGap) || 0,
      disponible,
      // Ancho con decimales: `offsetWidth` redondea, y una fila de 160.16 + 14 + 97.97 px medida como 272 no cabía en el
      // tope de 272 px y saltaba a una tercera línea (leyenda de Líneas en el visor a 1024). El rectángulo viene a la
      // escala del lienzo (`transform: scale`): se pasa a píxeles de maqueta, los del hueco, el disponible y el tope.
      anchos: [...l.children].map((li) => (li instanceof HTMLElement ? li.getBoundingClientRect().width / escala : 0)),
      bajoDona: l.classList.contains("tb-dona-ley"),
    };
  });
  // Escritura del resultado.
  leyendas.forEach((l, i) => {
    delete l.dataset.midiendo;
    const m = medidas[i];
    if (!m.enFila || m.disponible <= 0) {
      delete l.dataset.oculta;
      l.style.removeProperty("max-width");
      return;
    }
    const reparto = repartoDeLeyenda(m.anchos, m.disponible, m.hueco, m.bajoDona ? 2 : 3);
    if (!reparto) {
      l.dataset.oculta = "si";
      l.style.removeProperty("max-width");
      return;
    }
    delete l.dataset.oculta;
    if (reparto.ancho === null) l.style.removeProperty("max-width");
    else l.style.maxWidth = `${reparto.ancho}px`;
  });
}

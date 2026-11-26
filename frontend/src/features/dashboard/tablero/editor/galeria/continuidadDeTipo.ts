/**
 * Cambio de tipo con continuidad (auditoría del editor, propuesta P5; prototipo aprobado, `galeria.js`, `morfar`): al
 * elegir otro tipo para el mismo bloque, cada marca del dibujo viaja a su sitio en el dibujo nuevo (la barra de una
 * respuesta se curva hasta ser su arco de la dona). Es el mismo gesto que ya hacen las escenas al comparar, con las
 * mismas piezas: se leen las marcas con `escenas/lecturaDelDibujo`, se emparejan por el código de su respuesta
 * (`emparejoPorCodigo`) y se transforman con la metamorfosis de `escenas/transformacion` (`metamorfosis`: un arco se
 * recoge y pasa a ser su barra; la respuesta que solo está en un dibujo sale o entra en su sitio). Es la misma
 * metamorfosis con que un límite cambia el tipo al achicar (`useRedimensionar`).
 *
 * El tiempo es el de Diseño, `DURACION_EN_DISENO_MS` (decisión del 2026-11-26): quien arma cambia de tipo, de pregunta y
 * de "Comparar por" muchas veces seguidas y no espera a ver el viaje. Presentar, el recorrido y el lector publicado
 * siguen con el ritmo del recorrido (`escenas/movimientoDelRecorrido.ts`, 520 ms); aquí no se lee.
 *
 * - Solo se transforma cuando la pregunta es la misma antes y después: si el cambio trae otra pregunta (completar un
 *   tipo con otras variables), el dibujo nuevo entra con un fundido corto.
 * - Si los dos dibujos no tienen ninguna respuesta en común, cada una con su código (una cifra, una tabla, un mapa),
 *   tampoco hay transformación: fundido corto.
 * - Con movimiento reducido no se mueve nada: el bloque cambia y ya.
 * - El cambio del documento es uno solo y ocurre al empezar; la transformación solo se dibuja encima. Si algo falta
 *   (el bloque no está en el lienzo, el dibujo nuevo tarda), el bloque queda como lo dejó el cambio.
 *
 * `escenas/transformarEntreEscenas.ts` no se usa tal cual: pide los dos dibujos a la vez, cada uno en su lugar de
 * una escena (`.tb-lam-bloque`), y en el lienzo el bloque es un solo nodo que React vuelve a pintar.
 */

import { useTableroStore } from "../../estado/useTableroStore";
import { marcasDe } from "../../escenas/lecturaDelDibujo";
import { estadoEn, type Marca, type Transicion } from "../../escenas/partir";
import { desplazada, emparejoPorCodigo, metamorfosis, TEXTOS_EN_LA_METAMORFOSIS } from "../../escenas/transformacion";
import { pintar } from "../../escenas/usePartida";

/** Cuánto dura en Diseño el paso de un dibujo al siguiente: al cambiar de tipo, de pregunta o de "Comparar por". */
export const DURACION_EN_DISENO_MS = 200;
/** Lo más que se espera a que React pinte el tipo nuevo antes de dejarlo entrar con el fundido. */
export const ESPERA_DEL_DIBUJO_MS = 360;
/** Lo más que un dibujo ya pintado espera a tener sus marcas medidas: unos cuadros, con el dibujo a la vista. */
export const ESPERA_DE_LAS_MARCAS_MS = 80;
/** El fundido corto con que entra un dibujo que no se puede transformar. */
export const FUNDIDO_MS = DURACION_EN_DISENO_MS;
/** Opacidad de la que parte el fundido: el dibujo nuevo nunca deja de verse. */
export const OPACIDAD_AL_ENTRAR = 0.2;

const SVG = "http://www.w3.org/2000/svg";

const celdaDe = (bloqueId: string): HTMLElement | null =>
  typeof document === "undefined" ? null : document.querySelector<HTMLElement>(`.tablero-celda[data-bloque="${CSS.escape(bloqueId)}"]`);
const contenidoDe = (celda: HTMLElement): HTMLElement | null => celda.querySelector<HTMLElement>(":scope > .tablero-celda-contenido");
const tipoDibujado = (contenido: HTMLElement): string | null => contenido.querySelector<HTMLElement>(".tb-bloque")?.dataset.tipo ?? null;

/** ¿Se puede animar aquí? No con movimiento reducido ni donde no hay cuadros de animación. */
export function conMovimiento(): boolean {
  if (typeof window === "undefined" || typeof requestAnimationFrame === "undefined") return false;
  return !(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
}

/** La pregunta del bloque en el documento: sus variables, en orden. `null` sin bloque o sin consulta. */
function preguntaDe(bloqueId: string): string | null {
  const doc = useTableroStore.getState().documento;
  const b = doc?.paginas.flatMap((p) => p.bloques).find((x) => x.id === bloqueId);
  return b?.consulta ? b.consulta.variables.join("|") : null;
}

/**
 * Cómo entra el dibujo nuevo: la metamorfosis si la pregunta es la misma y los dos dibujos comparten alguna respuesta
 * por su código; si no, el fundido corto. Pura: la prueba `continuidadDeTipo.test.ts`.
 */
export function formaDeLaContinuidad(
  preguntas: { antes: string | null; despues: string | null },
  A: readonly Marca[],
  B: readonly Marca[],
  dur = DURACION_EN_DISENO_MS,
): { forma: "metamorfosis"; T: Transicion } | { forma: "fundido" } {
  if (preguntas.antes !== preguntas.despues || !emparejoPorCodigo(A, B)) return { forma: "fundido" };
  const T = metamorfosis(A, B, dur);
  return T ? { forma: "metamorfosis", T } : { forma: "fundido" };
}

function fundir(contenido: HTMLElement): void {
  if (typeof contenido.animate !== "function") return;
  contenido.animate([{ opacity: OPACIDAD_AL_ENTRAR }, { opacity: 1 }], { duration: FUNDIDO_MS, easing: "ease-out" });
}

/**
 * Aplica `cambiar` (el cambio de tipo del bloque en el documento) y dibuja la continuidad entre el dibujo que había
 * y el que queda. `cambiar` se llama siempre, una sola vez y de inmediato.
 */
export function cambiarConContinuidad(bloqueId: string, cambiar: () => void): void {
  const celda = conMovimiento() ? celdaDe(bloqueId) : null;
  const contenido = celda ? contenidoDe(celda) : null;
  if (!celda || !contenido) {
    cambiar();
    return;
  }
  const tipoAntes = tipoDibujado(contenido);
  const antes = celda.getBoundingClientRect();
  const A = marcasDe(celda, contenido).map((x) => x.m);
  const preguntaAntes = preguntaDe(bloqueId);
  cambiar();
  const preguntaDespues = preguntaDe(bloqueId);

  const desde = performance.now();
  /** Cuándo se vio por primera vez el tipo nuevo pintado. */
  let pintado = 0;
  const esperar = () => {
    const nueva = celdaDe(bloqueId);
    const dibujo = nueva ? contenidoDe(nueva) : null;
    if (!nueva || !dibujo) return;
    const paso = performance.now() - desde;
    // Hasta que React pinta el tipo nuevo, el dibujo sigue siendo el anterior.
    if (tipoDibujado(dibujo) === tipoAntes && paso < ESPERA_DEL_DIBUJO_MS) {
      requestAnimationFrame(esperar);
      return;
    }
    if (!pintado) pintado = performance.now();
    // Las primeras pinturas del dibujo nuevo (barras que crecen desde el eje) terminan antes de leerlo.
    if (typeof dibujo.getAnimations === "function") for (const a of dibujo.getAnimations({ subtree: true })) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
    const nuevas = marcasDe(nueva, dibujo);
    const B = nuevas.map((x) => x.m);
    if (!B.length && A.length && performance.now() - pintado < ESPERA_DE_LAS_MARCAS_MS) {
      requestAnimationFrame(esperar);
      return;
    }
    transformar(nueva, dibujo, antes, A, nuevas, { antes: preguntaAntes, despues: preguntaDespues });
  };
  requestAnimationFrame(esperar);
}

// --- Al llegar las cifras de otra pregunta ------------------------------------------------------------------------

/**
 * Las marcas del dibujo que se ve en la celda del bloque, en píxeles de la celda: de ellas parte la metamorfosis cuando
 * llegan las cifras de otra pregunta. `null` si no hay celda o no se puede animar.
 */
export function marcasDeLaCelda(celda: HTMLElement | null): Marca[] | null {
  const contenido = celda && conMovimiento() ? contenidoDe(celda) : null;
  return celda && contenido ? marcasDe(celda, contenido).map((x) => x.m) : null;
}

/**
 * Cambio de pregunta en Diseño (QA de la metamorfosis, D2): mientras llegan las cifras de la pregunta nueva la celda sigue
 * con el dibujo anterior (`BloqueEditable`); al llegar, el dibujo anterior (`A`, leído mientras esperaba) se transforma en
 * el nuevo, también si un límite lo dibuja con otro tipo (una dona de 6 opciones pasa a barras). Se empareja por el código
 * de cada respuesta; sin ninguna en común, el dibujo nuevo entra con el fundido corto. Lo llama la celda antes de pintar,
 * con el dibujo nuevo ya puesto: lo oculta solo hasta el cuadro siguiente, así nunca se ve un cuadro del dibujo nuevo
 * entero antes de la capa. Si a ese cuadro aún no tiene marcas medidas (una tabla, una cifra), espera a la vista, tenue,
 * y no más de `ESPERA_DE_LAS_MARCAS_MS`.
 */
export function transformarAlLlegar(celda: HTMLElement, A: readonly Marca[]): void {
  const contenido = contenidoDe(celda);
  if (!contenido) return;
  const mostrar = (): void => {
    contenido.style.removeProperty("opacity");
  };
  if (!conMovimiento() || !A.length) {
    mostrar();
    return;
  }
  contenido.style.opacity = "0";
  const desde = performance.now();
  const esperar = () => {
    if (!celda.isConnected) return;
    if (typeof contenido.getAnimations === "function") for (const a of contenido.getAnimations({ subtree: true })) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
    const nuevas = marcasDe(celda, contenido);
    if (!nuevas.length && performance.now() - desde < ESPERA_DE_LAS_MARCAS_MS) {
      contenido.style.opacity = String(OPACIDAD_AL_ENTRAR);
      requestAnimationFrame(esperar);
      return;
    }
    // La celda no se movió en la página mientras esperaba: el dibujo anterior parte de la caja de ahora.
    transformar(celda, contenido, celda.getBoundingClientRect(), A, nuevas, { antes: null, despues: null });
    mostrar();
  };
  // En el cuadro siguiente el dibujo nuevo ya midió sus rótulos y está en su caja.
  requestAnimationFrame(esperar);
}

function transformar(
  celda: HTMLElement,
  dibujo: HTMLElement,
  antes: DOMRect,
  A: readonly Marca[],
  nuevas: readonly { m: Marca; el: Element | null }[],
  preguntas: { antes: string | null; despues: string | null },
): void {
  const ahora = celda.getBoundingClientRect();
  // Las marcas se leen en píxeles de la celda sin la escala del lienzo; la capa se dibuja en esas mismas unidades.
  const k = celda.offsetWidth > 0 ? ahora.width / celda.offsetWidth || 1 : 1;
  const dx = (antes.left - ahora.left) / k;
  const dy = (antes.top - ahora.top) / k;
  const forma = formaDeLaContinuidad(preguntas, A.map((m) => desplazada(m, dx, dy)), nuevas.map((x) => x.m));
  if (forma.forma === "fundido") {
    fundir(dibujo);
    return;
  }
  const T = forma.T;

  const capa = document.createElementNS(SVG, "svg");
  capa.setAttribute("aria-hidden", "true");
  capa.setAttribute("width", String(celda.offsetWidth));
  capa.setAttribute("height", String(celda.offsetHeight));
  capa.setAttribute("viewBox", `0 0 ${celda.offsetWidth} ${celda.offsetHeight}`);
  capa.setAttribute("class", "tablero-gal-continuidad");
  Object.assign(capa.style, { position: "fixed", left: `${ahora.left}px`, top: `${ahora.top}px`, transform: k === 1 ? "" : `scale(${k})`, transformOrigin: "0 0", overflow: "visible", pointerEvents: "none", zIndex: "5" });
  const nodos = T.pistas.map(() => capa.appendChild(document.createElementNS(SVG, "path")));
  document.body.appendChild(capa);

  const ocultas = nuevas.map((x) => x.el).filter((el): el is HTMLElement | SVGElement => el instanceof HTMLElement || el instanceof SVGElement);
  for (const el of ocultas) el.style.visibility = "hidden";
  // Lo demás del dibujo nuevo (rótulos, cifras, leyenda) entra mientras las marcas viajan y llega entero cuando ellas
  // bajan a su fila (`TEXTOS_EN_LA_METAMORFOSIS.hasta`). En 200 ms no espera apagado como en un recorrido: sube desde
  // el primer cuadro, así el bloque nunca queda sin nombres a mitad del gesto.
  const entrada = typeof dibujo.animate === "function"
    ? dibujo.animate(
      [{ opacity: OPACIDAD_AL_ENTRAR, offset: 0 }, { opacity: 1, offset: TEXTOS_EN_LA_METAMORFOSIS.hasta }, { opacity: 1, offset: 1 }],
      { duration: T.dur, easing: "linear" },
    )
    : null;

  let cuadro = 0;
  const terminar = () => {
    cancelAnimationFrame(cuadro);
    capa.remove();
    for (const el of ocultas) el.style.visibility = "";
    window.removeEventListener("resize", terminar);
    document.removeEventListener("scroll", terminar, true);
  };
  // Si la página se mueve o cambia de tamaño a mitad del viaje, se corta: el dibujo nuevo ya está en su sitio.
  window.addEventListener("resize", terminar);
  document.addEventListener("scroll", terminar, true);
  void entrada?.finished.catch(() => undefined);

  const inicio = performance.now();
  const pintarCuadro = () => {
    const t = performance.now() - inicio;
    if (t >= T.dur || !celda.isConnected) return terminar();
    T.pistas.forEach((p, i) => {
      const m = estadoEn(p, t);
      const nodo = nodos[i];
      if (!m || m.op <= 0.004) nodo.setAttribute("display", "none");
      else {
        nodo.removeAttribute("display");
        pintar(nodo, m);
      }
    });
    cuadro = requestAnimationFrame(pintarCuadro);
  };
  pintarCuadro();
}

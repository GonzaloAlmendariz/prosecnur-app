// Las tarjetas de código se deslizan cuando la lista cambia de orden o pierde una (C7 y C8 del pedido del 19/11):
//  - al subir o bajar un código, las dos tarjetas se cruzan hacia su sitio nuevo;
//  - al quitar uno, una copia inerte de su tarjeta se funde en su celda y las de después se corren a cerrar el hueco.
// Solo transform y opacity (Web Animations; ninguna transición de layout). Con movimiento reducido, salta.
//
// Las posiciones de antes se fotografían en el gesto que provoca el cambio (pointerdown o tecla dentro de la lista),
// no en cada render: así cuestan una medida por gesto y no se quedan viejas si una tarjeta crece al abrir sus
// respuestas. Un cambio que no viene de un gesto en la lista (deshacer con el teclado) no se anima.
//
// dnd-kit y la Web Animations API piden la duración y la curva en JS: van literales con el token del que salen.
//   --motion-dur-fast   160 ms   la copia del código quitado se funde
//   --motion-dur-base   220 ms   las tarjetas se deslizan
//   --motion-ease-out            cerrar el hueco (algo que sale)
//   --motion-ease-in-out         cruzarse (algo que ya estaba en pantalla y cambia de lugar)

import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";

export const DURACION_FUNDIDO_MS = 160;
export const DURACION_DESLIZAR_MS = 220;
export const CURVA_CERRAR = "cubic-bezier(0.23, 1, 0.32, 1)";
export const CURVA_CRUZAR = "cubic-bezier(0.77, 0, 0.175, 1)";
/** Una foto más vieja que esto no es de este cambio: el gesto no cambió nada y el cambio vino de otro lado. */
export const VIGENCIA_DE_LA_FOTO_MS = 1500;
/** El atributo con el id del código en cada celda de la lista. */
export const ATRIBUTO_DEL_CODIGO = "data-codigo-id";

export type Caja = { x: number; y: number; ancho: number; alto: number };
type Foto = { cuando: number; cajas: Map<string, Caja>; nodos: Map<string, HTMLElement> };

export type PlanDeDeslizamiento = {
  quitados: string[];
  desplazamientos: { id: string; dx: number; dy: number }[];
  curva: string;
};

/**
 * Qué se mueve entre dos fotos de la lista. `null` si no hay nada que animar: si apareció un código (lo anima el
 * gesto de recién agregado) o si no cambió nada. Menos de medio píxel no se anima.
 */
export function planDeDeslizamiento(antes: ReadonlyMap<string, Caja>, despues: ReadonlyMap<string, Caja>): PlanDeDeslizamiento | null {
  if ([...despues.keys()].some((id) => !antes.has(id))) return null;
  const quitados = [...antes.keys()].filter((id) => !despues.has(id));
  const desplazamientos: PlanDeDeslizamiento["desplazamientos"] = [];
  for (const [id, fin] of despues) {
    const inicio = antes.get(id)!;
    const dx = inicio.x - fin.x;
    const dy = inicio.y - fin.y;
    if (Math.hypot(dx, dy) >= 0.5) desplazamientos.push({ id, dx, dy });
  }
  if (!quitados.length && !desplazamientos.length) return null;
  return { quitados, desplazamientos, curva: quitados.length ? CURVA_CERRAR : CURVA_CRUZAR };
}

export function movimientoReducido(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

function celdas(lista: HTMLElement): Map<string, HTMLElement> {
  const m = new Map<string, HTMLElement>();
  lista.querySelectorAll<HTMLElement>(`:scope > [${ATRIBUTO_DEL_CODIGO}]`).forEach((el) => {
    const id = el.getAttribute(ATRIBUTO_DEL_CODIGO);
    if (id) m.set(id, el);
  });
  return m;
}

/** Cajas relativas a la lista: no cambian si la página o el panel se desplazan entre la foto y el cambio. */
export function medir(lista: HTMLElement, nodos: Map<string, HTMLElement>): Map<string, Caja> {
  const base = lista.getBoundingClientRect();
  const m = new Map<string, Caja>();
  nodos.forEach((el, id) => {
    const r = el.getBoundingClientRect();
    m.set(id, { x: r.left - base.left, y: r.top - base.top, ancho: r.width, alto: r.height });
  });
  return m;
}

/**
 * La copia inerte del código quitado: se funde en su celda de antes, por debajo de las tarjetas que se deslizan.
 * `contenedor` debe tener `position: relative`; `atributo` es el que identifica la celda y no se copia.
 */
export function fundirCopia(contenedor: HTMLElement, nodo: HTMLElement, caja: Caja, atributo: string = ATRIBUTO_DEL_CODIGO): void {
  const copia = nodo.cloneNode(true) as HTMLElement;
  copia.removeAttribute(atributo);
  copia.removeAttribute("data-qa-geometry-member");
  copia.removeAttribute("data-recien-agregado");
  copia.setAttribute("aria-hidden", "true");
  copia.setAttribute("inert", "");
  copia.setAttribute("data-codigo-saliendo", "");
  Object.assign(copia.style, {
    position: "absolute",
    left: `${caja.x}px`,
    top: `${caja.y}px`,
    width: `${caja.ancho}px`,
    height: `${caja.alto}px`,
    pointerEvents: "none",
  });
  contenedor.insertBefore(copia, contenedor.firstChild);
  if (typeof copia.animate !== "function") {
    copia.remove();
    return;
  }
  const animacion = copia.animate(
    [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.96)" }],
    { duration: DURACION_FUNDIDO_MS, easing: CURVA_CERRAR, fill: "forwards" },
  );
  animacion.onfinish = () => copia.remove();
  animacion.oncancel = () => copia.remove();
}

/**
 * Devuelve `fotografiar`, que se llama en la captura de pointerdown y keydown de la lista. La lista debe tener
 * `position: relative` y cada celda de código el atributo `data-codigo-id`.
 */
export function useDeslizarTarjetas(lista: RefObject<HTMLElement | null>, ids: readonly string[]): () => void {
  const foto = useRef<Foto | null>(null);
  const firma = ids.join("\u0001");
  const firmaPrevia = useRef(firma);

  const fotografiar = useCallback(() => {
    const el = lista.current;
    if (!el || movimientoReducido()) return;
    const nodos = celdas(el);
    foto.current = { cuando: Date.now(), cajas: medir(el, nodos), nodos };
  }, [lista]);

  useLayoutEffect(() => {
    if (firmaPrevia.current === firma) return;
    firmaPrevia.current = firma;
    const antes = foto.current;
    foto.current = null;
    const el = lista.current;
    if (!antes || !el || Date.now() - antes.cuando > VIGENCIA_DE_LA_FOTO_MS || movimientoReducido()) return;
    const nodos = celdas(el);
    const plan = planDeDeslizamiento(antes.cajas, medir(el, nodos));
    if (!plan) return;
    for (const id of plan.quitados) {
      const nodo = antes.nodos.get(id);
      const caja = antes.cajas.get(id);
      if (nodo && caja) fundirCopia(el, nodo, caja);
    }
    for (const { id, dx, dy } of plan.desplazamientos) {
      const nodo = nodos.get(id);
      if (!nodo || typeof nodo.animate !== "function") continue;
      nodo.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }], {
        duration: DURACION_DESLIZAR_MS,
        easing: plan.curva,
      });
    }
  }, [firma, lista]);

  return fotografiar;
}

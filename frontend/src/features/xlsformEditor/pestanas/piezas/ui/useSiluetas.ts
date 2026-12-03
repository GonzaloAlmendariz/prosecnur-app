// Dibuja la silueta SVG de cada elemento con `data-silueta` dentro de un contenedor y la vuelve a dibujar cuando su
// caja cambia de tamaño (port de `dibujar`/`dibujarTodo` del prototipo). Se ejecuta después de cada render.
import { useLayoutEffect, useRef, type RefObject } from "react";
import { esPunteada, estaEnVariasLineas, punteado, silueta, TIPOS_SILUETA, type OpcionesSilueta, type TipoSilueta } from "./silueta";

const esTipo = (t: string | undefined): t is TipoSilueta => !!t && (TIPOS_SILUETA as readonly string[]).includes(t);
const ACCESORIOS = "svg, .pz__asa, .pz__x";

function opcionesDe(el: HTMLElement, tipo: TipoSilueta): OpcionesSilueta {
  const o: OpcionesSilueta = { chica: el.matches(".mini, .muestra") };
  if (tipo === "valor" || tipo === "hueco-valor") {
    o.redondeado = el.classList.contains("pz--varias") || el.classList.contains("c-pregunta");
  }
  if (tipo === "marco-valor") {
    const fila = el.closest(".req-fila");
    o.unido = !!el.closest(".pila-calc") && !!fila?.previousElementSibling?.classList.contains("sombrero--pestana");
  }
  if (tipo === "c") {
    const hijos = Array.from(el.children) as HTMLElement[];
    const cab = hijos.find((c) => c.classList.contains("c__cab"));
    const boca = hijos.find((c) => c.classList.contains("c__boca"));
    if (cab) o.cab = cab.offsetHeight;
    if (boca) o.boca = boca.offsetHeight;
    const ultimo = boca?.lastElementChild;
    o.ocupada = !!ultimo && !ultimo.classList.contains("fantasma") && !Array.from(ultimo.children).some((c) => c.classList.contains("fantasma"));
  }
  return o;
}

export function dibujar(el: HTMLElement): void {
  const tipo = el.dataset.silueta;
  if (!esTipo(tipo)) return;
  const svg = Array.from(el.children).find((c): c is SVGSVGElement => c instanceof SVGSVGElement && c.classList.contains("forma"));
  const path = svg?.firstElementChild;
  if (!svg || !(path instanceof SVGPathElement)) return;
  if (tipo === "valor" && el.classList.contains("pz")) {
    const hijos = (Array.from(el.children) as HTMLElement[])
      .filter((c) => !c.matches(ACCESORIOS))
      .map((c) => ({ top: c.offsetTop, alto: c.offsetHeight }));
    el.classList.toggle("pz--varias", estaEnVariasLineas(hijos));
  }
  const w = el.offsetWidth, h = el.offsetHeight;
  if (!w || !h) return;
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.setAttribute("width", String(w));
  svg.setAttribute("height", String(h));
  path.setAttribute("d", silueta(tipo, w, h, opcionesDe(el, tipo)));
  // Los punteados cierran parejo: el largo del contorno se divide en tramos enteros, guion y espacio proporcionales.
  if (esPunteada(tipo) && typeof path.getTotalLength === "function") {
    const p = punteado(tipo, path.getTotalLength());
    path.style.strokeDasharray = p.dasharray;
    path.style.strokeDashoffset = p.dashoffset;
  } else {
    path.style.strokeDasharray = "";
    path.style.strokeDashoffset = "";
  }
}

/** Dibuja y observa todas las siluetas del contenedor en cada render. */
export function useSiluetas(ref: RefObject<HTMLElement | null>): void {
  const obs = useRef<ResizeObserver | null>(null);
  useLayoutEffect(() => {
    const raiz = ref.current;
    if (!raiz) return;
    if (!obs.current && typeof ResizeObserver !== "undefined") {
      obs.current = new ResizeObserver((es) => es.forEach((e) => dibujar(e.target as HTMLElement)));
    }
    obs.current?.disconnect();
    raiz.querySelectorAll<HTMLElement>("[data-silueta]").forEach((el) => {
      dibujar(el);
      obs.current?.observe(el);
    });
  });
  useLayoutEffect(() => () => obs.current?.disconnect(), []);
}

/**
 * Conecta el intérprete de gestos (`gestos.ts`) a la sala de Presentar: lee los punteros y la rueda, dice qué hay debajo
 * (una opción, el cuerpo de un gráfico o lámina libre) y pide la acción de la tabla. Los botones y las listas conservan su
 * clic; el clic que sigue a un gesto ya atendido se descarta.
 *
 * Una opción se toma de la marca tocada, no del puntero encima (en una pantalla táctil el puntero ya salió cuando llega el
 * clic). En foco, el área de cada opción llega hasta su vecina, para un blanco de 44 px.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components` (el visor no lo carga).
 */

import { useEffect, useRef } from "react";
import { MARGEN_DEL_CUERPO, rectDelCuerpo } from "../escenas/cuerpoDelGrafico";
import { ANCHO_DE_ESCENA } from "../escenas/reparto";
import type { NivelDePresentar } from "../modelo/exploracion";
import { accionDelGesto, crearInterprete, desplazamientoAlSeguir, TOLERANCIA_DEL_TOQUE, type AccionDeGesto, type BajoElGesto, type Gesto } from "./gestos";

export type OpcionesDeGestos = {
  sala: HTMLElement | null;
  /** Lo vigente en el instante del gesto. */
  ahora: () => { nivel: NivelDePresentar; activo: boolean; hayVecino: (s: 1 | -1) => boolean; movimientoReducido: boolean };
  /** Cuándo cambió la pantalla por última vez (`performance.now()`). */
  cambio: () => number;
  /** Un toque que cierra algo abierto no hace nada más: `true` si este lo cerró. */
  cierra: (objetivo: Element | null) => boolean;
  hacer: (a: AccionDeGesto, clave: string | null) => void;
};

const CONTROL = "button, a[href], input, select, textarea, label, summary";
/** Piezas de la lámina que no son ni gráfico ni lámina libre. */
const PIEZAS = ".tb-tarj, .tb-esc-foco-cab, .tb-esc-conds, .tb-esc-repisa, .tb-resp, .tb-pres-final, .tb-menu, .tb-vivo-buscador, .tb-vivo-declarar";
const LAMINA = ".tb-pres-lamina.is-escena";
const SLOT = `${LAMINA} .tb-esc-capa:not(.is-saliendo) .tb-esc-bloque.is-enfocable`;
const MARCA = '[data-marca="si"]';

/** Clic que una marca atiende como propio, con el punto pulsado. */
export function pulsarMarca(marca: Element, x: number, y: number): void {
  marca.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }));
}

const dentro = (x: number, y: number, r: { left: number; top: number; right: number; bottom: number }, m: number) => x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m;

/** El gráfico cuyo cuerpo contiene el punto, con el margen de la guía. */
export function graficoEn(sala: HTMLElement, x: number, y: number): HTMLElement | null {
  const marco = sala.querySelector<HTMLElement>(`${LAMINA} .tb-esc-marco`);
  const k = marco?.clientWidth ? marco.clientWidth / ANCHO_DE_ESCENA : 1;
  for (const slot of sala.querySelectorAll<HTMLElement>(SLOT)) {
    const r = rectDelCuerpo(slot);
    if (r && dentro(x, y, r, MARGEN_DEL_CUERPO * k)) return slot;
  }
  return null;
}

/** La opción más cercana al toque dentro de un gráfico en foco, si no queda a más de media fila (o 22 px). */
export function opcionCercana(slot: HTMLElement, x: number, y: number): Element | null {
  const marcas = [...slot.querySelectorAll<HTMLElement>(`${MARCA}[tabindex]`)].map((el) => ({ el, r: el.getBoundingClientRect() })).filter((m) => m.r.width > 0 && m.r.height > 0);
  if (!marcas.length) return null;
  const x1 = Math.min(...marcas.map((m) => m.r.left)) - 10;
  const x2 = Math.max(...marcas.map((m) => m.r.right)) + 10;
  if (x < x1 || x > x2) return null;
  const centro = (m: (typeof marcas)[number]) => m.r.top + m.r.height / 2;
  const orden = [...marcas].sort((a, b) => centro(a) - centro(b));
  const paso = orden.length > 1 ? Math.abs(centro(orden[1]) - centro(orden[0])) : 60;
  const cerca = orden.reduce((a, b) => (Math.abs(y - centro(b)) < Math.abs(y - centro(a)) ? b : a));
  return Math.abs(y - centro(cerca)) <= Math.max(22, paso / 2 + 1) ? cerca.el : null;
}

/** Qué hay bajo un toque, con la marca o la clave del gráfico. */
export function bajoElToque(sala: HTMLElement, objetivo: Element | null, x: number, y: number, nivel: NivelDePresentar): { bajo: BajoElGesto; marca: Element | null; clave: string | null } {
  if (!objetivo?.closest(LAMINA) || objetivo.closest(PIEZAS)) return { bajo: "fuera", marca: null, clave: null };
  const marca = objetivo.closest(`.tb-esc-bloque.is-vivo ${MARCA}`);
  // En la escena la opción es su rótulo, su barra o su cifra: el hueco entre ellos es cuerpo del gráfico.
  const enFoco = nivel === "foco" || nivel === "dos";
  if (marca && (enFoco || marca !== objetivo || !(marca instanceof HTMLLIElement))) return { bajo: "opcion", marca, clave: null };
  const slot = graficoEn(sala, x, y);
  if (!slot) return { bajo: "libre", marca: null, clave: null };
  const cercana = enFoco ? opcionCercana(slot, x, y) : null;
  if (cercana) return { bajo: "opcion", marca: cercana, clave: null };
  return { bajo: "cuerpo", marca: null, clave: slot.dataset.escClave ?? null };
}

export function useGestos(opciones: OpcionesDeGestos): void {
  const o = useRef(opciones);
  o.current = opciones;
  const { sala } = opciones;
  useEffect(() => {
    if (!sala) return undefined;
    const interprete = crearInterprete();
    let objetivo: Element | null = null;
    let toqueEnFoco: number | null = null;
    let enMapa: { x: number; y: number } | null = null;
    let descartarClic = -Infinity;
    const tactil = () => sala.setAttribute("data-tactil", "");
    if (typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches) tactil();

    const visibles = () => [...sala.querySelectorAll<HTMLElement>(`${LAMINA} .tb-esc-capa:not(.is-saliendo) .tb-esc-bloque[data-esc-clave]`)];
    const seguir = (u: number | null) => {
      for (const s of visibles()) {
        if (u === null) {
          s.removeAttribute("data-siguiendo");
          s.style.removeProperty("--seguir");
        } else {
          s.setAttribute("data-siguiendo", "");
          s.style.setProperty("--seguir", `${u.toFixed(1)}px`);
        }
      }
    };
    const escala = () => (sala.querySelector<HTMLElement>(`${LAMINA} .tb-esc-marco`)?.clientWidth ?? ANCHO_DE_ESCENA) / ANCHO_DE_ESCENA;

    const atender = (g: Gesto): void => {
      const a = o.current.ahora();
      if (g.tipo === "suelta") return seguir(null);
      if (!a.activo) return undefined;
      if (g.tipo === "sigue") {
        if (!a.movimientoReducido && a.nivel !== "guion") seguir(desplazamientoAlSeguir(g.dx / escala(), a));
        return undefined;
      }
      const t = performance.now();
      const b: ReturnType<typeof bajoElToque> =
        g.tipo === "toque"
          ? bajoElToque(sala, objetivo, g.x, g.y, a.nivel)
          : { bajo: "libre", marca: null, clave: g.tipo === "pellizco" ? (graficoEn(sala, g.x, g.y)?.dataset.escClave ?? null) : null };
      const accion = accionDelGesto(g, { nivel: a.nivel, bajo: b.bajo, desdeElCambio: t - o.current.cambio(), desdeElToque: toqueEnFoco === null ? null : t - toqueEnFoco, hayVecino: a.hayVecino });
      descartarClic = t;
      if (g.tipo === "toque") toqueEnFoco = b.bajo === "cuerpo" && a.nivel === "foco" && accion === "nada" ? t : null;
      if (accion === "menu" && b.marca && g.tipo === "toque") return pulsarMarca(b.marca, g.x, g.y);
      if (accion !== "nada" && accion !== "cede") o.current.hacer(accion, b.clave);
      return undefined;
    };

    const alBajar = (e: PointerEvent) => {
      if (e.pointerType === "touch") tactil();
      if (e.button !== 0) return;
      const t = e.target instanceof Element ? e.target : null;
      const cerro = o.current.cierra(t);
      if (!t?.closest(".tb-pres-caja")) return;
      // Una lista desplegable, un campo o un menú se quedan con sus gestos.
      const propio = t.closest("select, input, textarea, .tb-menu, .tb-vivo-buscador, .tb-vivo-declarar, .tb-resp, .tb-pres-rejilla, .tb-mapa-lienzo.is-acercado") !== null;
      objetivo = t;
      enMapa = t.closest(".tb-mapa-lienzo.is-acercado") ? { x: e.clientX, y: e.clientY } : null;
      interprete.bajar({ id: e.pointerId, x: e.clientX, y: e.clientY }, { ignorar: cerro || propio, control: t.closest(CONTROL) !== null });
    };
    const alMover = (e: PointerEvent) => {
      interprete.mover({ id: e.pointerId, x: e.clientX, y: e.clientY }).forEach(atender);
      if (e.pointerType === "touch") return;
      // El contorno y el botón "Foco" salen con el puntero sobre el cuerpo del gráfico.
      const a = o.current.ahora();
      const t = e.target instanceof Element ? e.target : null;
      const slot = a.activo && a.nivel !== "foco" && t?.closest(LAMINA) && !t.closest(PIEZAS) ? graficoEn(sala, e.clientX, e.clientY) : null;
      for (const s of sala.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-sobre]")) if (s !== slot) s.removeAttribute("data-sobre");
      slot?.setAttribute("data-sobre", "");
    };
    const alSoltar = (e: PointerEvent) => {
      // Arrastrar un mapa acercado no es pulsar el área donde terminó.
      if (enMapa && Math.hypot(e.clientX - enMapa.x, e.clientY - enMapa.y) > TOLERANCIA_DEL_TOQUE) descartarClic = performance.now();
      enMapa = null;
      interprete.soltar({ id: e.pointerId, x: e.clientX, y: e.clientY }, { cancelado: e.type === "pointercancel" }).forEach(atender);
    };
    // El clic que el navegador manda después de un gesto ya atendido no hace nada más.
    const alClic = (e: MouseEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!e.isTrusted || performance.now() - descartarClic > 150 || t?.closest(CONTROL)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const alMenuDelSistema = (e: MouseEvent) => {
      if (sala.hasAttribute("data-tactil")) e.preventDefault();
    };
    const alRodar = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest(LAMINA) && !t.closest(".tb-mapa-lienzo.is-acercado")) interprete.rueda(e.deltaY, e.clientX, e.clientY, performance.now()).forEach(atender);
    };
    const evitar = (e: Event) => e.preventDefault();

    sala.addEventListener("pointerdown", alBajar);
    window.addEventListener("pointermove", alMover, { passive: true });
    window.addEventListener("pointerup", alSoltar);
    window.addEventListener("pointercancel", alSoltar);
    window.addEventListener("click", alClic, true);
    sala.addEventListener("contextmenu", alMenuDelSistema);
    sala.addEventListener("wheel", alRodar, { passive: false });
    sala.addEventListener("gesturestart", evitar);
    sala.addEventListener("gesturechange", evitar);
    return () => {
      seguir(null);
      sala.removeEventListener("pointerdown", alBajar);
      window.removeEventListener("pointermove", alMover);
      window.removeEventListener("pointerup", alSoltar);
      window.removeEventListener("pointercancel", alSoltar);
      window.removeEventListener("click", alClic, true);
      sala.removeEventListener("contextmenu", alMenuDelSistema);
      sala.removeEventListener("wheel", alRodar);
      sala.removeEventListener("gesturestart", evitar);
      sala.removeEventListener("gesturechange", evitar);
    };
  }, [sala]);
}

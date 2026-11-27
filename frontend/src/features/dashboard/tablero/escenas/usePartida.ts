/**
 * La partida en pantalla (`partir.ts`, `partirEntre.ts`): cuando un gráfico de la escena pasa de sin comparar a
 * comparado, o vuelve, se anima con la animación del tablero (`tema.animacion_comparar`; la app y el visor publicado,
 * igual). Estando comparado, también cuando cambia la pregunta de comparar, la forma ("Ver como") o los grupos; y un
 * cambio que llega a mitad de otro parte de lo que se ve.
 *
 * - Después de cada pintura quieta se guarda una instantánea del dibujo: sus marcas (barras, tramos, celdas, puntos,
 *   rayas, arcos, contornos) con su caja y su color, sus cifras con clave, sus textos y una copia del dibujo
 *   (`copiaDeLaPartida.ts`, con el ajuste que tenía el lugar).
 * - Al cambiar de estado, antes de pintar, la copia del dibujo anterior queda encima y el nuevo se oculta; en el cuadro
 *   siguiente (ya ajustado a su caja) se leen sus marcas, sus cifras y sus textos, se arma la transición y una capa de
 *   dibujo pinta cada cuadro hasta el final. Las marcas reales se muestran al terminar.
 * - Los textos que siguen (los de la pregunta) viajan de su sitio al nuevo; la cifra del Total viaja a la suya y la de
 *   cada grupo nace de ella; los demás textos de la copia se apagan y los nuevos entran al final, las cifras ya finales y
 *   sin contar.
 *
 * - Sin comparar, cuando el tipo que se dibuja cambia porque un límite lo exige (una dona que con otro filtro o en otra
 *   escena trae más respuestas de las que dibuja pasa a barras, `bloques/capacidadDelBloque.tsx`), la metamorfosis: cada
 *   marca se curva hasta la de su mismo código y la respuesta que no está en el otro dibujo sale o entra con un fundido
 *   corto en su sitio (`transformacion.ts`, `metamorfosis`). Sin texto: el gráfico se acomoda solo. Mientras el dibujo
 *   espera sus cifras no se toma instantánea, así la metamorfosis parte del gráfico que se veía y no del que esperaba.
 *
 * Mide cajas con `getBoundingClientRect` relativas al lugar del gráfico y divididas por la escala del marco. No anima si
 * el lugar está volando (entre escenas): entonces la caja estaría cambiando. Con movimiento reducido, fundido.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { animacionAlComparar } from "../modelo/normalizar";
import type { AnimacionComparar, ValorDeTema } from "../modelo/tipos";
import { copiaDelLugar, ponerJuntoAlLugar } from "./copiaDeLaPartida";
import { cifrasDe, formaDelLugar, lectorDe, marcasDe, ocultoPorSuHoja, textosDe, type Caja } from "./lecturaDelDibujo";
import { CURVA_DEL_RECORRIDO } from "./movimientoDelRecorrido";
import { animacionQueToca, DUR, ESPERA, entradaDelTexto, esCifra, estadoEn, textosQueSiguen, transicion, trazoDeMarca, type FormaDeLaPartida, type Marca, type TextoDelDibujo, type Transicion } from "./partir";
import { cifrasQueViajan, cuadrosDeLaCifra, transicionEntre, type CifraMarcada } from "./partirEntre";
import { desplazada, metamorfosis, TEXTOS_EN_LA_METAMORFOSIS } from "./transformacion";

/** Lo que se guarda de un dibujo quieto para partir desde él. */
type Instantanea = {
  estado: string;
  marcas: Marca[];
  textos: TextoDelDibujo[];
  cifras: CifraMarcada[];
  /** Copia del dibujo con sus marcas (`data-pt="m…"`), textos (`data-pt="t…"`) y cifras (`data-pc`) marcados. */
  copia: HTMLElement;
  /** La caja del dibujo en el lugar: ahí va la copia. */
  caja: Caja;
  forma: FormaDeLaPartida | null;
  /** La pregunta de comparar (`data-cmp-variable` del lugar). */
  variable: string;
  /** Dónde estaba el lugar (por layout): si el lugar cambia de caja al comparar, lo anterior sale de donde se veía. */
  origen: { x: number; y: number };
};

// --- Lectura del dibujo -----------------------------------------------------------------------------------------

/** Animaciones que terminan (una barra que crece, una entrada); las que no terminan (la señal de espera) no cuentan. */
const finitas = (el: Element, subarbol: boolean): Animation[] =>
  typeof (el as HTMLElement).getAnimations === "function"
    ? (el as HTMLElement).getAnimations({ subtree: subarbol }).filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity)
    : [];
const enCurso = (el: Element): Animation[] => finitas(el, true);
/** El lugar entero vuela (entre escenas): su caja está cambiando y no se parte. */
const volando = (el: Element): boolean => finitas(el, false).length > 0;

/** El dibujo del lugar: en la escena, `.tb-lam-bloque`; en la página del lector, `.tb-cmp-dibujo` (`OpcionesDePartida.dibujo`). */
const DIBUJO_DE_LA_ESCENA = ".tb-lam-bloque";
const lamDe = (slot: HTMLElement, dibujo = DIBUJO_DE_LA_ESCENA): HTMLElement | null => slot.querySelector<HTMLElement>(`:scope > ${dibujo}`);

function instantanea(slot: HTMLElement, estado: string, dibujo?: string): Instantanea | null {
  const lam = lamDe(slot, dibujo);
  if (!lam) return null;
  const marcas = marcasDe(slot, lam);
  const textos = textosDe(slot, lam);
  const cifras = cifrasDe(slot, lam);
  marcas.forEach((x, i) => x.el?.setAttribute("data-pt", `m${i}`));
  textos.forEach((x, i) => x.el.setAttribute("data-pt", `t${i}`));
  cifras.forEach((x, i) => x.el.setAttribute("data-pc", `c${i}`));
  const copia = copiaDelLugar(slot, lam);
  lam.querySelectorAll("[data-pt], [data-pc]").forEach((el) => {
    el.removeAttribute("data-pt");
    el.removeAttribute("data-pc");
  });
  return {
    estado,
    marcas: marcas.map((x) => x.m),
    textos: textos.map((x) => x.t),
    cifras: cifras.map((x) => x.c),
    copia,
    caja: lectorDe(slot).caja(lam),
    forma: formaDelLugar(slot),
    variable: slot.dataset.cmpVariable ?? "",
    origen: { x: slot.offsetLeft, y: slot.offsetTop },
  };
}

/**
 * La instantánea en el marco del lugar como está ahora: un gráfico solo que se compara pasa a todo el ancho (S10) y su
 * lugar se corre; las marcas, los textos, las cifras y la copia anteriores salen de donde se veían.
 */
function enElLugar(a: Instantanea, slot: HTMLElement): Instantanea {
  const dx = a.origen.x - slot.offsetLeft;
  const dy = a.origen.y - slot.offsetTop;
  if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return a;
  return {
    ...a,
    marcas: a.marcas.map((m) => desplazada(m, dx, dy)),
    textos: a.textos.map((t) => ({ ...t, x: t.x + dx, y: t.y + dy })),
    cifras: a.cifras.map((c) => ({ ...c, x: c.x + dx, y: c.y + dy })),
    caja: { ...a.caja, x: a.caja.x + dx, y: a.caja.y + dy },
    origen: { x: slot.offsetLeft, y: slot.offsetTop },
  };
}

// --- La partida -------------------------------------------------------------------------------------------------

const SVG = "http://www.w3.org/2000/svg";

type EnCurso = {
  fin: () => void;
  /** Las marcas que se ven en este cuadro (para que un cambio a mitad de este parta de ellas). */
  vista: () => Marca[] | null;
};

const rgb = (c: readonly number[]) => `rgb(${Math.round(c[0])} ${Math.round(c[1])} ${Math.round(c[2])})`;

/** Pinta una marca en su nodo de la capa de dibujo. */
export function pintar(nodo: SVGPathElement, m: Marca): void {
  nodo.setAttribute("d", trazoDeMarca(m));
  const op = Math.max(0, Math.min(1, m.op));
  if (m.f === "poly" && m.trazo) {
    nodo.setAttribute("fill", "none");
    nodo.setAttribute("stroke", rgb(m.trazo));
    nodo.setAttribute("stroke-width", String(Math.max(0, m.sw ?? 1)));
    nodo.setAttribute("stroke-linejoin", "round");
    nodo.setAttribute("stroke-opacity", String(op * m.trazo[3]));
    if (m.dash) nodo.setAttribute("stroke-dasharray", m.dash);
    else nodo.removeAttribute("stroke-dasharray");
    return;
  }
  nodo.removeAttribute("stroke");
  nodo.setAttribute("fill", rgb(m.fill));
  nodo.setAttribute("fill-opacity", String(op * m.fill[3]));
}

/** Cómo se arma la transición de un cambio. */
type Modo =
  | { tipo: "partida"; ida: boolean }
  | { tipo: "entre"; variableA: string; formaA: FormaDeLaPartida | null }
  | { tipo: "retoma"; desde: Marca[] }
  /** Sin comparar, el tipo que se dibuja cambió por un límite: cada marca pasa a la de su mismo código. */
  | { tipo: "metamorfosis" };

/**
 * Corre el cambio de `a` (el dibujo anterior; en una retoma, lo que se veía) al dibujo nuevo que ya está en el lugar.
 * Devuelve cómo terminarlo antes de tiempo y qué se ve en cada cuadro.
 */
function correr(slot: HTMLElement, previa: Instantanea | null, modo: Modo, pedida: AnimacionComparar, movimientoReducido: boolean, alTerminar: () => void, dibujo?: string): EnCurso {
  const a = previa ? enElLugar(previa, slot) : null;
  const lam = lamDe(slot, dibujo);
  const copia = a ? ponerJuntoAlLugar(slot, a.copia, a.caja) : null;
  if (lam) lam.style.visibility = "hidden";
  // Si el lugar se corrió al comparar (un gráfico solo pasa a todo el ancho), su cabeza (fichas de forma y grupos) no se ve
  // hasta que la copia del dibujo anterior se apaga: no se monta sobre su primer rótulo.
  const corrido = !!previa && Math.abs(previa.origen.x - slot.offsetLeft) > 0.5;
  const cabeza = corrido ? [...slot.children].filter((h): h is HTMLElement => h instanceof HTMLElement && h !== lam) : [];
  for (const h of cabeza) h.style.opacity = "0";
  let cuadro = 0;
  let listo = false;
  let T: Transicion | null = null;
  let inicio = 0;
  const limpiezas: (() => void)[] = [];
  const fin = () => {
    if (listo) return;
    listo = true;
    for (const h of cabeza) h.style.opacity = "";
    cancelAnimationFrame(cuadro);
    for (const l of limpiezas.splice(0)) l();
    copia?.remove();
    if (lam) lam.style.visibility = "";
    alTerminar();
  };
  const vista = () => (T && !listo ? T.cuadro(Math.min(performance.now() - inicio, T.dur)) : null);
  cuadro = requestAnimationFrame(() => {
    if (listo || !lam) return fin();
    lam.style.visibility = "";
    // El dibujo nuevo ya está ajustado a su caja: sus primeras pinturas (barras que crecen desde el eje) terminan ya.
    for (const x of finitas(lam, true)) x.finish();
    const nuevas = marcasDe(slot, lam);
    const textos = textosDe(slot, lam);
    const cifras = cifrasDe(slot, lam);
    const formaB = formaDelLugar(slot);
    const antes = modo.tipo === "retoma" ? modo.desde : (a?.marcas ?? []);
    // La metamorfosis no es comparar: no sigue la animación elegida para comparar, solo el movimiento reducido.
    const animacion = animacionQueToca(modo.tipo === "metamorfosis" ? "vuelo" : pedida, Math.max(antes.length, nuevas.length), movimientoReducido);
    const B = nuevas.map((x) => x.m);
    if (animacion !== "fundido") {
      if (modo.tipo === "metamorfosis") {
        T = metamorfosis(antes, B);
      } else if (modo.tipo === "retoma") {
        T = transicionEntre(antes, B, { formaA: formaB ?? "pegadas", formaB: formaB ?? "pegadas", otraVariable: false, variableA: "", variableB: "", retoma: true });
      } else if (modo.tipo === "entre") {
        if (modo.formaA && formaB) {
          const variableB = slot.dataset.cmpVariable ?? "";
          T = transicionEntre(antes, B, { formaA: modo.formaA, formaB, otraVariable: modo.variableA !== variableB, variableA: modo.variableA, variableB });
        }
      } else {
        const forma = modo.ida ? formaB : (a?.forma ?? null);
        if (forma) T = transicion(antes, B, animacion, forma, modo.ida);
      }
    }
    const zoom = parseFloat(getComputedStyle(lam).zoom) || 1;
    const anima = (el: Element, kf: Keyframe[], o: KeyframeAnimationOptions) => {
      if (typeof (el as HTMLElement).animate !== "function") return;
      const an = (el as HTMLElement).animate(kf, { fill: "backwards", ...o });
      // Cancelarla al terminar antes de tiempo rechaza su `finished`: es lo pedido, no un error.
      Promise.resolve(an.finished).catch(() => undefined);
      limpiezas.push(() => an.cancel());
    };
    if (!T) {
      // Fundido: lo anterior se apaga en 90 ms y lo nuevo entra de 102 a 340 ms (también la cabeza de un lugar corrido).
      if (copia) anima(copia, [{ opacity: 1 }, { opacity: 0 }], { duration: 90, easing: "linear", fill: "forwards" });
      for (const h of cabeza) {
        h.style.opacity = "";
        anima(h, [{ opacity: 0 }, { opacity: 1 }], { delay: 102, duration: DUR.fundido - 102, easing: "linear" });
      }
      anima(lam, [{ opacity: 0 }, { opacity: 1 }], { delay: 102, duration: DUR.fundido - 102, easing: "linear" });
      const t = window.setTimeout(fin, DUR.fundido + 20);
      limpiezas.push(() => window.clearTimeout(t));
      return;
    }
    const transicionEnCurso: Transicion = T;
    // La capa de dibujo: una figura por pista, con su color, que cada cuadro vuelve a calcular.
    const capa = document.createElementNS(SVG, "svg");
    capa.setAttribute("class", "tb-partida-capa");
    capa.setAttribute("aria-hidden", "true");
    capa.setAttribute("width", String(slot.offsetWidth));
    capa.setAttribute("height", String(slot.offsetHeight));
    capa.setAttribute("viewBox", `0 0 ${slot.offsetWidth} ${slot.offsetHeight}`);
    // Junto al lugar, como la copia y encima de ella: dentro del lugar quedaría en otro contexto de apilamiento, debajo.
    Object.assign(capa.style, { position: "absolute", left: `${slot.offsetLeft}px`, top: `${slot.offsetTop}px`, overflow: "visible", pointerEvents: "none", zIndex: "5" });
    const nodos = transicionEnCurso.pistas.map(() => {
      const n = document.createElementNS(SVG, "path");
      capa.appendChild(n);
      return n;
    });
    (slot.parentElement ?? slot).appendChild(capa);
    limpiezas.push(() => capa.remove());
    // Las marcas reales se ocultan hasta el final; las de la copia, desde ya (las pinta la capa).
    for (const x of nuevas) if (x.el) (x.el as HTMLElement).style.visibility = "hidden";
    limpiezas.push(() => nuevas.forEach((x) => x.el && ((x.el as HTMLElement).style.visibility = "")));
    copia?.querySelectorAll<HTMLElement>('[data-pt^="m"]').forEach((el) => (el.style.visibility = "hidden"));
    const dur = transicionEnCurso.dur;
    // Las marcas se mueven desde `t0` y hasta `t0 + mueven`: en la ida y en la metamorfosis, desde el primer cuadro; en
    // la vuelta, tras la espera; entre comparaciones y en la retoma, con espera antes y después.
    const t0 = (modo.tipo === "partida" && modo.ida) || modo.tipo === "metamorfosis" ? 0 : ESPERA;
    const mueven = modo.tipo === "metamorfosis" ? dur : modo.tipo === "partida" ? dur - ESPERA : dur - 2 * ESPERA;
    const conArcos = antes.some((m) => m.f === "arc") || B.some((m) => m.f === "arc");
    const conTexto = new Set<Element>();
    const marcarRama = (el: Element) => {
      for (let e: Element | null = el; e && e !== lam; e = e.parentElement) conTexto.add(e);
    };
    if (a && copia) {
      // Los textos que siguen viajan; los demás de la copia se apagan.
      const siguen = textosQueSiguen(a.textos, textos.map((x) => x.t));
      textos.forEach((x, j) => {
        const i = siguen.get(j);
        if (i === undefined) return;
        const de = a.textos[i];
        copia.querySelector<HTMLElement>(`[data-pt="t${i}"]`)?.style.setProperty("visibility", "hidden");
        // Se suma a la transformación propia del texto (un rótulo centrado sobre su punto conserva la suya).
        anima(x.el, [{ transform: `translate(${(de.x - x.t.x) / zoom}px, ${(de.y - x.t.y) / zoom}px)` }, { transform: "translate(0px, 0px)" }], { delay: t0, duration: mueven, easing: CURVA_DEL_RECORRIDO, composite: "add" });
        marcarRama(x.el);
      });
      // La cifra del Total viaja a la suya; la de cada grupo nace de ella (nunca cuentan).
      const viajan = cifrasQueViajan(a.cifras, cifras.map((x) => x.c));
      viajan.forEach(({ de, como }, j) => {
        const x = cifras[j];
        if (como === "viaja") copia.querySelector<HTMLElement>(`[data-pc="c${de}"]`)?.style.setProperty("visibility", "hidden");
        if (getComputedStyle(x.el).display === "inline") {
          x.el.style.display = "inline-block";
          limpiezas.push(() => x.el.style.removeProperty("display"));
        }
        const cuadros = cuadrosDeLaCifra(a.cifras[de], x.c, como, zoom);
        // El desplazamiento se suma a la transformación propia de la cifra; la opacidad no (sumada nunca bajaría de 1).
        anima(x.el, cuadros.map(({ opacity: _o, ...k }) => k).filter((k) => k.transform !== undefined), { delay: t0, duration: mueven, easing: CURVA_DEL_RECORRIDO, composite: "add" });
        if (como === "nace") anima(x.el, cuadros.filter((k) => k.opacity !== undefined).map(({ transform: _t, ...k }) => k), { delay: t0, duration: mueven, easing: "linear" });
        marcarRama(x.el);
      });
      // La copia se apaga en 120 ms, salvo la cifra que viaja (ya oculta) y lo que sigue.
      anima(copia, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: "linear", fill: "forwards" });
      // La cabeza del lugar entra cuando la copia ya se apagó.
      for (const h of cabeza) {
        h.style.opacity = "";
        anima(h, [{ opacity: 0 }, { opacity: 1 }], { delay: 100, duration: 200, easing: "linear" });
      }
    }
    // Lo nuevo que no viaja entra al final: cada rama sin un texto que viaja, entera; las que tienen uno, por partes.
    // En una retoma, lo que se veía ya era el dibujo nuevo a medias: solo las cifras esperan a su marca.
    const entrar = (el: Element) => {
      if (conTexto.has(el)) {
        for (const h of el.children) entrar(h);
        return;
      }
      // Lo que la hoja oculta (un rótulo que no cabe) sigue oculto: animar su opacidad lo mostraría a media escena (D10).
      if (ocultoPorSuHoja(el)) return;
      const texto = el.textContent?.trim() ?? "";
      if (modo.tipo === "retoma" && !esCifra(texto)) return;
      // En la metamorfosis los textos entran cuando las barras ya tienen su largo (`TEXTOS_EN_LA_METAMORFOSIS`).
      const e = modo.tipo === "metamorfosis" ? { desde: dur * TEXTOS_EN_LA_METAMORFOSIS.desde, hasta: dur * TEXTOS_EN_LA_METAMORFOSIS.hasta } : entradaDelTexto(texto, dur, conArcos);
      anima(el, [{ opacity: 0 }, { opacity: 1 }], { delay: e.desde, duration: e.hasta - e.desde, easing: "linear" });
    };
    for (const h of lam.children) entrar(h);
    inicio = performance.now();
    const paso = () => {
      const t = performance.now() - inicio;
      if (t >= dur) return fin();
      transicionEnCurso.pistas.forEach((p, i) => {
        const n = nodos[i];
        const m = estadoEn(p, t);
        if (!m || m.op <= 0.004) n.setAttribute("display", "none");
        else {
          n.removeAttribute("display");
          pintar(n, m);
        }
      });
      cuadro = requestAnimationFrame(paso);
    };
    paso();
  });
  return { fin, vista };
}

export type OpcionesDePartida = {
  /**
   * El estado del dibujo: sin comparar o comparado, con su forma, su bloque, su pregunta de comparar y sus grupos. Un
   * cambio dispara la partida.
   */
  estado: string;
  comparado: boolean;
  tema: Readonly<Record<string, ValorDeTema>> | null;
  movimientoReducido: boolean;
  /** El lugar se ve y dibuja su gráfico (no es un lugar atenuado ni está oculto). */
  activa: boolean;
  /**
   * El dibujo tiene sus cifras: su instantánea vale para partir. Mientras espera (`false`), se conserva la del gráfico
   * que se veía. Sin el dato, siempre.
   */
  conCifras?: boolean;
  /** Selector del dibujo, hijo directo del lugar. Sin él, el de la escena (`.tb-lam-bloque`). */
  dibujo?: string;
};

export function usePartida(ref: RefObject<HTMLElement | null>, { estado, comparado, tema, movimientoReducido, activa, conCifras = true, dibujo }: OpcionesDePartida): void {
  const ultima = useRef<Instantanea | null>(null);
  const previo = useRef<{ estado: string; comparado: boolean } | null>(null);
  const curso = useRef<EnCurso | null>(null);
  const pedida = tema ? animacionAlComparar(tema) : "vuelo";

  // Antes de pintar: si cambió el estado, parte desde la instantánea del dibujo anterior (o desde lo que se ve).
  useLayoutEffect(() => {
    const slot = ref.current;
    const antes = previo.current;
    previo.current = { estado, comparado };
    if (!slot || !activa || !antes || antes.estado === estado) return;
    // Un cambio a mitad de otro: parte de lo que se ve en este cuadro.
    const desde = curso.current?.vista() ?? null;
    curso.current?.fin();
    curso.current = null;
    const a = ultima.current;
    ultima.current = null;
    if (volando(slot)) return;
    const alTerminar = () => {
      curso.current = null;
    };
    if (desde?.length) {
      curso.current = correr(slot, null, { tipo: "retoma", desde }, pedida, movimientoReducido, alTerminar, dibujo);
      return;
    }
    if (!a || a.estado !== antes.estado) return;
    if (antes.comparado !== comparado) curso.current = correr(slot, a, { tipo: "partida", ida: comparado }, pedida, movimientoReducido, alTerminar, dibujo);
    else if (comparado) curso.current = correr(slot, a, { tipo: "entre", variableA: a.variable, formaA: a.forma }, pedida, movimientoReducido, alTerminar, dibujo);
    // Sin comparar, el estado solo cambia si cambió el tipo que se dibuja (`BloqueDeEscena`): la metamorfosis.
    else curso.current = correr(slot, a, { tipo: "metamorfosis" }, pedida, movimientoReducido, alTerminar, dibujo);
  });

  // Después de cada pintura quieta, la instantánea del dibujo (cuando terminan sus animaciones).
  useEffect(() => {
    const slot = ref.current;
    if (!slot || !activa || !conCifras) return undefined;
    let vivo = true;
    let cuadro = 0;
    const tomar = () => {
      if (!vivo) return;
      if (curso.current || enCurso(slot).length) {
        cuadro = window.setTimeout(tomar, 120);
        return;
      }
      ultima.current = instantanea(slot, estado, dibujo);
    };
    cuadro = window.setTimeout(tomar, 0);
    return () => {
      vivo = false;
      window.clearTimeout(cuadro);
    };
  });

  useEffect(() => () => curso.current?.fin(), []);
}

/**
 * Presentar un recorrido (prototipo aprobado, `recorridos.js`, `R.presentar`; capturas
 * `22-v14-rec-pres-*`, `22-v14-rec-transicion-*`, `22-v16-rec-transicion-*`,
 * `22-v14-rec-pres-4-grafico-expositor`, `22-v15-rec-pres-automatica`,
 * `22-v15-rec-pres-atajos`).
 *
 * Ocupa la ventana entera sobre la app y pide pantalla completa al abrirse (Fullscreen
 * API, con el gesto que la abrió). Avanza y retrocede con el teclado, con los botones y
 * con un clic en la lámina; una lámina que construye muestra sus partes una a una; tras la
 * última lámina muestra el fin del recorrido (X14).
 *
 * Reproducción automática: la duración de cada lámina se reparte entre sus pasos; mover el
 * puntero la pausa unos segundos. Los controles se apartan cuando el puntero se queda quieto.
 *
 * Transiciones entre láminas solo con `transform` y `opacity`; con movimiento reducido,
 * un cambio inmediato. En Transformar lo que sale se desvanece mientras entra lo nuevo (un
 * fundido cruzado): entre una lámina y la siguiente nunca queda la lámina vacía.
 *
 * Con `escenas` (ADR 0151, recorridos por escenas) la presentación dibuja cada escena completa
 * con el escenario (`escenas/Escenario.tsx`), que viaja entre ellas con el vuelo con reacomodo;
 * la escena no se construye clic a clic: `movimiento.por_partes` escalona su entrada. Quien monta
 * solo dice de dónde salen las cifras (`FuenteDeEscenas.useCargas`): la app del motor, el visor
 * del paquete. Sin `escenas`, quien monta dibuja cada lámina (`dibujar`), como antes.
 *
 * La vista del expositor y "Explorar el tablero" solo aparecen si quien monta los ofrece
 * (`notaDe`, `alExplorar`): la nota del expositor no viaja al visor.
 *
 * Con escenas, la barra ofrece además la rejilla de escenas (tecla G) y el mapa del tablero en el pie de la escena
 * (tecla M). Responder en vivo y el gráfico en foco solo aparecen si la fuente trae esa capacidad (`fuente.vivo`, la
 * app): Presentar dibuja su componente en lugar del escenario y le deja la barra, el teclado y los gestos. El visor no la
 * trae: con escenas su barra es la misma de la sala (`BarraDeSala`, sin lo que solo existe en vivo), con "Más" y la
 * pantalla en negro (B), así que el tablero publicado y la app presentan con la misma barra. Las láminas sin escenas
 * conservan la barra de siempre.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Clock, Columns2, LayoutGrid, Map as IconoMapa, Maximize2, MousePointer2, Undo2, X } from "../../../../vendor/lucide-react";
import type { Recorrido } from "../modelo/tipos";
import { escenasDelRecorrido } from "../escenas/entradas";
import { Escenario } from "../escenas/Escenario";
import type { FuenteDeEscenas, MandosDePresentar } from "../escenas/fuente";
import { Expositor } from "./Expositor";
import { RejillaDeEscenas } from "./RejillaDeEscenas";
import { partesDeLaLamina } from "./Lamina";
import { usePresentacion } from "./usePresentacion";
import { BarraDeSala } from "./BarraDeSala";
import { CierreDelRecorrido } from "./CierreDelRecorrido";
import { LineaDeEscenas } from "./LineaDeEscenas";
import { NarracionDeSala } from "./NarracionDeSala";
import { PunteroDeSala } from "./PunteroDeSala";
import { punteroSiguiente, useNarracionDeSala, type PunteroDeSala as ModoDePuntero } from "./preferenciasDeSala";
import { bloqueDeLaClave, type PaginaBajoLaSala } from "./salaDesdeLaPagina";
import { cajaDesdePantalla, FONDO_DE_LA_SALA_MS, RETIRO_DEL_FONDO, volarHaciaFuera, type VueloDesdeFuera } from "../escenas/vueloDeFoco";
import { DURACION_DE_VUELO_MS } from "../escenas/vuelo";
import { ContextoDeTema, useTemaDeSala } from "./temaDeSala";
import "./presentacion.css";
import "./sala.css";
import "./salaNarrada.css";

/** Cómo se dibuja una lámina: en la presentación con la parte de la construcción que se ve, o en miniatura. */
export type OpcionesDeDibujo = { hasta?: number; mini?: boolean };

export type PresentacionProps = {
  recorrido: Recorrido;
  desde: number;
  movimientoReducido: boolean;
  /** La lámina `indice` con sus cifras, en modo presentar (o en miniatura, para la vista del expositor). Sin `escenas`. */
  dibujar?: (indice: number, opciones: OpcionesDeDibujo) => ReactNode;
  /** Las escenas del recorrido con su origen de cifras: la presentación usa el escenario y no `dibujar`. */
  escenas?: FuenteDeEscenas;
  alSalir: (indiceFinal: number) => void;
  alCambiar?: (indice: number) => void;
  /** La nota del expositor de cada lámina. Sin ella no se ofrece la vista del expositor (el visor no la tiene). */
  notaDe?: (indice: number) => string;
  /** La vista del expositor abierta al empezar, y quién se entera cuando cambia (la app la escribe en la dirección). */
  expositor?: boolean;
  alExpositor?: (abierta: boolean) => void;
  /** "Explorar el tablero" desde la lámina actual. Sin él, no se ofrece. */
  alExplorar?: (indice: number) => void;
  /**
   * La sala se abre sobre la página del tablero, desde uno de sus bloques: el bloque vuela de la página a la lámina y, al
   * terminar o al explorar el tablero, regresa a su lugar. Sin pantalla completa al abrir: la página se ve debajo.
   */
  pagina?: PaginaBajoLaSala;
};

/** Lo que no es la lámina: la barra, el progreso y los avisos. Aparecen con el fondo y salen antes que el bloque. */
const MANDOS_DE_LA_SALA = ".tb-pres-ctl, .tb-pres-progreso, .tb-vivo-aviso, .tb-dato";
const SALIDA_DE_LOS_MANDOS_MS = 160;

/** El bloque de la escena que vuelve a la página: el que está en foco o el primero que la página tiene. */
function bloqueQueVuelve(raiz: Element, pagina: PaginaBajoLaSala): HTMLElement | null {
  const slots = [...raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-esc-clave]:not([data-oculto]):not([data-tenue])")];
  const enLaPagina = slots.filter((s) => pagina.medir(bloqueDeLaClave(s.dataset.escClave ?? "")) !== null);
  return enLaPagina.find((s) => s.hasAttribute("data-principal")) ?? enLaPagina[0] ?? null;
}

/**
 * Pausa del puntero tras la cual los controles se apartan, solo en el guion (fuera del guion se quedan: se está
 * respondiendo). La del prototipo del foco, `despertarBarra`: con menos, la barra se iba mientras el expositor hablaba.
 */
export const QUIETO_MS = 5000;

/** Escalones en que los botones de la barra ceden su nombre (`data-cede` en `presentacion.css`). */
const ESCALONES_DE_LA_BARRA = 5;
/** Aire que la barra deja a cada lado de la ventana. */
const MARGEN_DE_LA_BARRA = 16;

/**
 * La barra entra entera conservando los nombres mientras quepan: prueba con todos y, si se pasa del ancho de la
 * presentación, los botones ceden su nombre por escalones. Mide por layout (`offsetWidth`), antes de pintar. La barra de
 * la sala tiene tope de ancho: lo que no cabe se sale de su caja sin agrandarla, y por eso cuenta también `scrollWidth`.
 */
export function etiquetasQueCaben(ctl: HTMLElement, ancho: number): number {
  for (let n = 0; n <= ESCALONES_DE_LA_BARRA; n += 1) {
    ctl.dataset.cede = String(n);
    if (Math.max(ctl.offsetWidth, ctl.scrollWidth) <= ancho - 2 * MARGEN_DE_LA_BARRA) return n;
  }
  return ESCALONES_DE_LA_BARRA;
}

/**
 * Vuelve a medir la barra cuando cambia el ancho de la presentación y cuando cambia lo que la barra tiene: los controles
 * fuera del guion llegan por un portal desde otro componente, sin que la presentación se dibuje de nuevo, y sin esta
 * medida la barra crecía hasta salirse de la ventana por los dos lados. Devuelve la función que deja de vigilar.
 */
export function vigilarLaBarra(ctl: HTMLElement, raiz: HTMLElement): () => void {
  const medir = () => etiquetasQueCaben(ctl, raiz.clientWidth);
  const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(medir);
  ro?.observe(raiz);
  // Ceder un nombre solo cambia un atributo (`data-cede`), que este observador no mira: no se vuelve a llamar a sí mismo.
  const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver(medir);
  mo?.observe(ctl, { childList: true, subtree: true, characterData: true });
  return () => {
    ro?.disconnect();
    mo?.disconnect();
  };
}

/** Lo que dura, al final del vuelo de vuelta, el cruce entre el bloque de la escena y su tarjeta en la página. */
export const CRUCE_CON_LA_PAGINA_MS = 160;

export function Presentacion({ recorrido, desde, movimientoReducido, dibujar, escenas: fuente, alSalir: alSalirSin, alCambiar, notaDe, expositor: expositorInicial = false, alExpositor, alExplorar: alExplorarSin, pagina }: PresentacionProps) {
  // Desde la página, el bloque se lee una vez: la escena lo hace volar de su rectángulo al montarse.
  const paginaRef = useRef(pagina);
  paginaRef.current = pagina;
  const [desdeFuera] = useState<VueloDesdeFuera | null>(() =>
    pagina ? { bloque: pagina.desde.bloque, foco: pagina.desde.foco, medir: () => paginaRef.current?.medir(pagina.desde.bloque) ?? null } : null,
  );
  // De vuelta a la página: el bloque de la escena regresa a su lugar y recién entonces se cierra la sala.
  const saliendo = useRef(false);
  const volverALaPagina = (luego: () => void) => {
    const p = paginaRef.current;
    const sala = raiz.current;
    if (!p || !sala || saliendo.current) return saliendo.current ? undefined : luego();
    const esc = sala.querySelector<HTMLElement>(".tb-esc-capa:not(.is-saliendo) > .tb-esc");
    const slot = esc && !movimientoReducido ? bloqueQueVuelve(esc, p) : null;
    const bloque = slot ? bloqueDeLaClave(slot.dataset.escClave ?? "") : null;
    if (bloque) p.situar(bloque);
    const rect = bloque ? p.medir(bloque) : null;
    saliendo.current = true;
    sala.setAttribute("data-saliendo", "");
    if (!esc || !slot || !bloque || !rect || typeof sala.animate !== "function") {
      const a = typeof sala.animate === "function" ? sala.animate([{ opacity: 1 }, { opacity: 0 }], { duration: movimientoReducido ? 1 : 200, easing: "linear", fill: "forwards" }) : null;
      if (a) a.onfinish = luego;
      else luego();
      return;
    }
    p.hueco(bloque);
    // La barra, el progreso y los avisos salen en 160 ms (guía del foco, "Foco a tablero").
    sala.querySelectorAll<HTMLElement>(MANDOS_DE_LA_SALA).forEach((el) => el.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: SALIDA_DE_LOS_MANDOS_MS, easing: "linear", fill: "forwards" }));
    sala.setAttribute("data-vuelo-fuera", "sale");
    sala.querySelector(".tb-esc-marco")?.setAttribute("data-vuelo-fuera", "");
    sala.animate([{}, { backgroundColor: "transparent" }], { duration: RETIRO_DEL_FONDO.duracion, delay: RETIRO_DEL_FONDO.retraso, easing: "linear", fill: "forwards" });
    const ms = volarHaciaFuera(esc, slot, cajaDesdePantalla(esc, rect), rect);
    // Al final del vuelo la tarjeta de la página vuelve debajo y el bloque de la escena se desvanece sobre ella: la sala se
    // cierra cuando ya no se ve, sin el salto de cambiar un dibujo por otro (antes, a los 450 ms el bloque quedaba en su celda
    // con la letra de la escena y a los 600 aparecía de golpe la tarjeta).
    const cruce = Math.min(CRUCE_CON_LA_PAGINA_MS, ms);
    window.setTimeout(() => {
      p.hueco(null);
      slot.animate([{ opacity: 1 }, { opacity: 0 }], { duration: cruce, easing: "linear", fill: "forwards" });
    }, ms - cruce);
    window.setTimeout(luego, ms + 10);
  };
  const alSalir = (i: number) => volverALaPagina(() => alSalirSin(i));
  const alExplorar = alExplorarSin ? (i: number) => volverALaPagina(() => alExplorarSin(i)) : undefined;
  const raiz = useRef<HTMLElement | null>(null);
  const total = recorrido.pasos.length;
  // El tema claro u oscuro de quien presenta: cambia el dibujo de las láminas, no el recorrido (`temaDeSala.ts`).
  const [tema] = useTemaDeSala();
  const escenas = useMemo(() => (fuente ? escenasDelRecorrido(fuente.tablero, fuente.recorrido) : null), [fuente]);
  // Con escenas se habla de escenas; con láminas, de láminas.
  const unidad = escenas ? "escena" : "lámina";
  const Unidad = escenas ? "Escena" : "Lámina";
  const indiceVigente = useRef(desde);
  const [expositor, setExpositor] = useState(Boolean(notaDe) && expositorInicial);
  const [atajos, setAtajos] = useState(false);
  const [quieto, setQuieto] = useState(false);
  const [rejilla, setRejilla] = useState(false);
  const [mapa, setMapa] = useState(false);
  const [enVivo, setEnVivo] = useState(false);
  // Sin la sala en vivo (el tablero publicado): el menú "Más" y la pantalla en negro son de Presentar.
  const [mas, setMas] = useState(false);
  const [negro, setNegro] = useState(false);
  // La narración bajo la escena (S) se recuerda en el navegador; el puntero (L) vale mientras dure la sala.
  const [narracion, ponerNarracion] = useNarracionDeSala();
  const [puntero, setPuntero] = useState<ModoDePuntero>("apagado");
  // La escena a la vista tiene todas sus cifras y su tarjeta (o su causa): la reproducción automática cuenta desde ahí.
  const [lista, setLista] = useState(false);
  // Se espera una respuesta del motor: la barra no se aparta mientras tanto.
  const [esperando, setEsperando] = useState(false);
  const enApp = fuente?.vivo !== undefined;
  const capas = useRef({ atajos: false, rejilla: false, mapa: false, mas: false });
  capas.current = { atajos, rejilla, mapa, mas };
  const [sala, setSala] = useState<HTMLElement | null>(null);
  const [ranuraBarra, setRanuraBarra] = useState<HTMLDivElement | null>(null);
  const [ranuraFinal, setRanuraFinal] = useState<HTMLDivElement | null>(null);
  const montarSala = useCallback((el: HTMLElement | null) => {
    raiz.current = el;
    setSala(el);
  }, []);
  // Escena guardada en vivo: Presentar pasa a ella cuando el recorrido ya la tiene.
  const [irA, setIrA] = useState<number | null>(null);
  const expositorRef = useRef(expositor);
  expositorRef.current = expositor;
  const cambiarExpositor = (abierta: boolean) => {
    if (!notaDe) return;
    setExpositor(abierta);
    alExpositor?.(abierta);
  };
  const cambiarExpositorRef = useRef(cambiarExpositor);
  cambiarExpositorRef.current = cambiarExpositor;
  const barra = useRef<HTMLDivElement | null>(null);
  const retenida = enVivo || rejilla || mas || negro || (escenas !== null && !lista);
  const pres = usePresentacion({
    total,
    desde,
    raiz,
    movimientoReducido,
    alSalir: () => alSalir(indiceVigente.current),
    alCambiar,
    construye: (i) => !escenas && recorrido.pasos[i]?.construir === true,
    duracion: (i) => (escenas ? escenas[i]?.movimiento.segundos ?? null : recorrido.pasos[i]?.duracion ?? null),
    retenida,
    alAccion: (a) => {
      if (a === "expositor") cambiarExpositorRef.current(!expositorRef.current);
      else if (a === "atajos") setAtajos((v) => !v);
    },
    // Esc por capas: cierra lo abierto (atajos, rejilla, mapa) y recién después termina. Mientras la rejilla o el mapa
    // están abiertos, las demás teclas de la presentación no actúan. En la app el teclado es de la sala en vivo.
    interceptar: (a) => {
      if (enApp) return "libre";
      const k = capas.current;
      // Con "Más" abierto las teclas son del menú (Esc lo cierra él).
      if (k.mas) return "libre";
      if (a === "salir") {
        if (k.atajos) setAtajos(false);
        else if (k.rejilla) setRejilla(false);
        else if (k.mapa) setMapa(false);
        else return null;
        return "atendida";
      }
      if (a === "atajos") return k.rejilla ? "libre" : null;
      return k.rejilla || k.mapa ? "libre" : null;
    },
  });
  indiceVigente.current = pres.indice;
  // Los atajos se leen sobre lo que había: otra escena o la rejilla los cierra.
  useEffect(() => setAtajos(false), [pres.indice, pres.fin, rejilla]);

  // Un clic en la lámina avanza, como en una presentación; un clic en un control de la lámina o del fin, no. En la app los
  // punteros son de la sala en vivo (`useGestos.ts`).
  const caja = useRef<HTMLDivElement | null>(null);
  const siguiente = useRef(pres.siguiente);
  siguiente.current = pres.siguiente;
  useEffect(() => {
    const el = caja.current;
    if (!el || enApp) return undefined;
    const alClic = (e: MouseEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t || t.closest("button, a, input, select, textarea, .tb-pres-final, .tb-tarj")) return;
      if (t.closest(".tb-pres-lamina:not(.is-saliendo)")) siguiente.current();
    };
    el.addEventListener("click", alClic);
    return () => el.removeEventListener("click", alClic);
  }, [enApp]);

  // La barra con sus nombres mientras quepan: tras cada dibujo, al cambiar el ancho de la ventana y al cambiar lo que la
  // barra tiene (`vigilarLaBarra`).
  useLayoutEffect(() => {
    if (barra.current && raiz.current) etiquetasQueCaben(barra.current, raiz.current.clientWidth);
    if (ranuraBarra && raiz.current) etiquetasQueCaben(ranuraBarra, raiz.current.clientWidth);
  });
  useEffect(() => {
    const el = raiz.current;
    const ctl = barra.current;
    return el && ctl ? vigilarLaBarra(ctl, el) : undefined;
  }, []);
  // La barra de la sala recibe sus botones por un portal: se vigila igual, para que la X nunca quede fuera de la ventana.
  useEffect(() => {
    const el = raiz.current;
    return el && ranuraBarra ? vigilarLaBarra(ranuraBarra, el) : undefined;
  }, [ranuraBarra]);

  // Las partes de la lámina que entra se leen de su dibujo: la construcción avanza por las que tiene.
  const fijarPartes = pres.fijarPartes;
  // Una escena no se construye clic a clic: entra entera (por partes, escalonada).
  const conEscenas = escenas !== null;
  useLayoutEffect(() => {
    const marco = conEscenas ? null : caja.current?.querySelector(".tb-pres-lamina:not(.is-saliendo) .tb-lam");
    fijarPartes(marco ? partesDeLaLamina(marco) : []);
  });

  // Al abrir: foco dentro y pantalla completa (si el navegador la concede). Al cerrar, el foco vuelve.
  useEffect(() => {
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    raiz.current?.focus();
    // Desde la página no se pide pantalla completa: la página se ve bajo la sala mientras el bloque vuela.
    const p = paginaRef.current;
    if (!p && (typeof navigator === "undefined" || !navigator.webdriver)) void raiz.current?.requestFullscreen?.().catch(() => undefined);
    let hueco = 0;
    if (p) {
      // El fondo de la sala aparece en 240 ms y el bloque deja su hueco en la página mientras vuela.
      const sala = raiz.current;
      if (sala && typeof sala.animate === "function" && !movimientoReducido) {
        sala.animate([{ backgroundColor: "transparent" }, {}], { duration: FONDO_DE_LA_SALA_MS, easing: "linear" });
        sala.querySelectorAll<HTMLElement>(MANDOS_DE_LA_SALA).forEach((el) => el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: FONDO_DE_LA_SALA_MS, easing: "linear", fill: "backwards" }));
      }
      p.hueco(p.desde.bloque);
      hueco = window.setTimeout(() => paginaRef.current?.hueco(null), DURACION_DE_VUELO_MS + 60);
    }
    const cuerpo = document.body;
    cuerpo.classList.add("tb-pres-abierta");
    return () => {
      window.clearTimeout(hueco);
      cuerpo.classList.remove("tb-pres-abierta");
      if (previo?.isConnected) previo.focus();
    };
  }, []);

  // Los controles se apartan cuando el puntero se queda quieto; vuelven al moverlo o con el teclado.
  const pausar = useRef(pres.pausarPorPuntero);
  pausar.current = pres.pausarPorPuntero;
  useEffect(() => {
    let t = 0;
    const despertar = () => {
      setQuieto(false);
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        if (!raiz.current?.querySelector(".tb-pres-ctl")?.contains(document.activeElement)) setQuieto(true);
      }, QUIETO_MS);
    };
    const alMover = () => {
      despertar();
      pausar.current();
    };
    despertar();
    // Un toque sin desplazamiento también la despierta; la tecla se escucha en captura: la sala en vivo se queda con las suyas.
    document.addEventListener("pointermove", alMover);
    if (enApp) document.addEventListener("pointerdown", despertar, true);
    window.addEventListener("keydown", despertar, true);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("pointermove", alMover);
      document.removeEventListener("pointerdown", despertar, true);
      window.removeEventListener("keydown", despertar, true);
    };
  }, [enApp]);

  // Rejilla de escenas (G) y mapa del tablero (M), solo con escenas.
  const ocupada = useRef(false);
  ocupada.current = atajos || pres.fin;
  useEffect(() => {
    if (!conEscenas || enApp) return undefined;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || ocupada.current) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      if ((e.key === "b" || e.key === "B") && !capas.current.rejilla) {
        e.preventDefault();
        setNegro(true);
      } else if (e.key === "g" || e.key === "G") {
        e.preventDefault();
        setRejilla((v) => !v);
      } else if ((e.key === "m" || e.key === "M") && !capas.current.rejilla) {
        e.preventDefault();
        setMapa((v) => !v);
      }
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [conEscenas, enApp]);
  // Narración (S) y puntero (L): en la app y en el tablero publicado, también fuera del guion.
  const narracionRef = useRef(narracion);
  narracionRef.current = narracion;
  const hayNarracionRef = useRef(false);
  useEffect(() => {
    if (!conEscenas) return undefined;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey || capas.current.mas || capas.current.atajos) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
      if (e.key === "s" || e.key === "S") {
        // Sin párrafos de lectura no hay qué prender: la tecla no cambia la preferencia a ciegas.
        if (!hayNarracionRef.current) return;
        e.preventDefault();
        ponerNarracion(!narracionRef.current);
      } else if (e.key === "l" || e.key === "L") {
        e.preventDefault();
        setPuntero(punteroSiguiente);
      }
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [conEscenas, ponerNarracion]);
  // Con la pantalla en negro, cualquier tecla o toque la devuelve y no hace nada más (como en la sala en vivo).
  useEffect(() => {
    if (!negro) return undefined;
    const alTeclear = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      setNegro(false);
    };
    const alTocar = () => setNegro(false);
    window.addEventListener("keydown", alTeclear, true);
    window.addEventListener("pointerdown", alTocar, true);
    return () => {
      window.removeEventListener("keydown", alTeclear, true);
      window.removeEventListener("pointerdown", alTocar, true);
    };
  }, [negro]);
  const ir = pres.ir;
  // La escena sigue a la dirección (S11): otro `desde` con la sala abierta (un enlace, atrás o adelante del navegador)
  // lleva a esa escena. El que llega de vuelta por lo que la presentación avisó (`alCambiar`) ya es la que se ve.
  const desdeVisto = useRef(desde);
  useEffect(() => {
    if (desde === desdeVisto.current) return;
    desdeVisto.current = desde;
    if (desde >= 0 && desde < total && desde !== indiceVigente.current) ir(desde);
  }, [desde, total, ir]);
  useEffect(() => {
    if (irA === null || irA >= total) return;
    ir(irA);
    setIrA(null);
  }, [irA, total, ir]);

  const paso = recorrido.pasos[pres.indice];
  const saliente = pres.saliente !== null ? recorrido.pasos[pres.saliente] : null;
  // Hacia adelante manda la transición de la lámina que entra; hacia atrás, la de la que sale.
  const transicion = (pres.sentido < 0 ? saliente?.transicion : paso?.transicion) ?? "transformar";
  const efectiva = pres.sentido === 0 ? "fundido" : transicion;
  const progreso = total ? (pres.indice + 1) / total : 0;
  const autoTexto = pres.enPausa ? "En pausa" : "Automática";
  // Sin ningún párrafo de lectura en el recorrido no hay qué narrar: la franja no ocupa lugar.
  const hayNarracion = useMemo(() => (escenas ?? []).some((e) => e.lectura.trim() !== ""), [escenas]);
  const mandos: MandosDePresentar = {
    indice: pres.indice,
    total,
    fin: pres.fin,
    rejilla,
    mapa,
    expositor,
    atajos,
    automatica: pres.automatica,
    enPausa: pres.enPausa,
    retenida: retenida || movimientoReducido,
    siguiente: pres.siguiente,
    anterior: pres.anterior,
    ir: pres.ir,
    alternarRejilla: (v) => setRejilla((x) => v ?? !x),
    alternarMapa: (v) => setMapa((x) => v ?? !x),
    alternarAtajos: (v) => setAtajos((x) => v ?? !x),
    alternarExpositor: notaDe ? () => cambiarExpositor(!expositor) : null,
    alternarAutomatica: pres.alternarAutomatica,
    alternarPantallaCompleta: pres.alternarPantallaCompleta,
    explorar: alExplorar ? () => alExplorar(pres.indice) : null,
    terminar: () => alSalir(pres.indice),
    espera: pres.espera,
    narracion: narracion && hayNarracion,
    alternarNarracion: () => ponerNarracion(!narracion),
    sinNarracion: !hayNarracion,
    puntero,
    ponerPuntero: setPuntero,
  };
  const titulares = useMemo(() => recorrido.pasos.map((p, i) => escenas?.[i]?.titular ?? p.titular), [recorrido.pasos, escenas]);
  const llenando = pres.automatica && !pres.enPausa && !retenida && !movimientoReducido && !pres.fin;
  hayNarracionRef.current = hayNarracion;
  const conNarracion = conEscenas && narracion && hayNarracion && !expositor;

  return (
    <ContextoDeTema.Provider value={tema}>
    <section
      ref={montarSala}
      className={`tb-pres${enApp ? " con-sala" : ""}${expositor ? " is-expositor" : ""}${quieto && !esperando && !enVivo ? " is-quieto" : ""}${conNarracion ? " con-narracion" : ""}${puntero !== "apagado" ? " con-puntero" : ""}`}
      aria-label={`Presentación: ${recorrido.nombre}`}
      aria-roledescription="presentación"
      tabIndex={-1}
      data-movimiento={movimientoReducido ? "reducido" : undefined}
    >
      {conEscenas ? (
        <LineaDeEscenas titulares={titulares} indice={pres.indice} fin={pres.fin} llenado={llenando ? pres.espera() : null} alElegir={pres.ir} />
      ) : (
        <div className="tb-pres-progreso" aria-hidden="true">
          <i style={{ transform: `scaleX(${progreso})` }} />
        </div>
      )}
      <div className="tb-pres-cuerpo">
        <div ref={caja} className="tb-pres-caja" data-transicion={escenas ? "escenas" : efectiva} data-sentido={pres.sentido}>
          {fuente && escenas ? (
            <div className="tb-pres-lamina is-escena" hidden={rejilla || undefined}>
              {fuente.vivo ? (
                <fuente.vivo.Componente
                  vivo={fuente.vivo}
                  fuente={fuente}
                  escenas={escenas}
                  indice={pres.indice}
                  movimientoReducido={movimientoReducido}
                  mapa={mapa}
                  sala={sala}
                  barra={ranuraBarra}
                  ranuraFinal={ranuraFinal}
                  mandos={mandos}
                  alGuardada={setIrA}
                  alCambiar={setEnVivo}
                  alEsperar={setEsperando}
                  alListo={setLista}
                  desdeFuera={desdeFuera}
                />
              ) : (
                <Escenario fuente={fuente} escenas={escenas} indice={pres.indice} movimientoReducido={movimientoReducido} lectura mapa={mapa} alListo={setLista} desdeFuera={desdeFuera} />
              )}
            </div>
          ) : null}
          {fuente && escenas && rejilla ? (
            <RejillaDeEscenas
              fuente={fuente}
              escenas={escenas}
              actual={pres.indice}
              nombre={recorrido.nombre}
              alElegir={(i) => {
                setRejilla(false);
                pres.ir(i);
              }}
              alCerrar={() => setRejilla(false)}
            />
          ) : null}
          {!escenas && dibujar && saliente && pres.saliente !== null ? (
            <div key={`s-${pres.vuelta}`} className="tb-pres-lamina is-saliendo" aria-hidden="true">
              {dibujar(pres.saliente, {})}
            </div>
          ) : null}
          {!escenas && dibujar && paso ? (
            <div
              key={`e-${pres.vuelta}`}
              className={`tb-pres-lamina${pres.saliente !== null ? " is-entrando" : ""}`}
              style={{ "--tb-pres-dx": `${pres.sentido}` } as CSSProperties}
            >
              {dibujar(pres.indice, { hasta: pres.hasta })}
            </div>
          ) : null}
          {pres.fin ? (
            <CierreDelRecorrido
              nombre={recorrido.nombre}
              titulares={titulares}
              unidad={unidad}
              alIr={pres.ir}
              alInicio={pres.volverAlInicio}
              alExplorar={alExplorar ? () => alExplorar(pres.indice) : undefined}
              alTerminar={() => alSalir(pres.indice)}
              extra={enApp ? <div ref={setRanuraFinal} className="tb-pres-final-extra" /> : undefined}
            />
          ) : null}
        </div>
        {expositor && notaDe ? (
          <Expositor
            indice={pres.indice}
            total={total}
            nota={notaDe(pres.indice)}
            unidad={unidad}
            narracion={escenas?.[pres.indice]?.lectura ?? ""}
            siguiente={
              pres.indice >= total - 1
                ? null
                : fuente && escenas
                  ? <Escenario key={pres.indice + 1} fuente={fuente} escenas={escenas} indice={pres.indice + 1} movimientoReducido quieto mini />
                  : dibujar?.(pres.indice + 1, { mini: true }) ?? null
            }
          />
        ) : null}
      </div>
      {enApp ? <div ref={setRanuraBarra} className="tb-pres-ctl is-sala" role="toolbar" aria-label="Controles de la presentación" /> : null}
      {!enApp && conEscenas ? (
        <div ref={barra} className="tb-pres-ctl is-sala" role="toolbar" aria-label="Controles de la presentación">
          <BarraDeSala mandos={mandos} alNegro={() => setNegro(true)} mas={mas} alMas={setMas} />
        </div>
      ) : null}
      {conNarracion ? <NarracionDeSala texto={enVivo || pres.fin || rejilla ? "" : escenas?.[pres.indice]?.lectura ?? ""} clave={pres.indice} /> : null}
      {puntero !== "apagado" && !negro ? <PunteroDeSala modo={puntero} /> : null}
      {negro && !enApp ? <div className="tb-pres-negro" role="status" aria-label="Pantalla en negro" /> : null}
      {enApp || conEscenas ? null : (
      <div ref={barra} className="tb-pres-ctl" role="toolbar" aria-label="Controles de la presentación">
        <button type="button" className="tb-pres-b" aria-label={`${Unidad} anterior`} disabled={pres.indice === 0 && !pres.fin} onClick={pres.anterior}>
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <span className="tb-pres-cuenta" aria-live="polite">{`${pres.indice + 1} de ${total}`}</span>
        <button type="button" className="tb-pres-b" aria-label={`${Unidad} siguiente`} disabled={pres.fin} onClick={pres.siguiente}>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        <span className="tb-pres-sep" aria-hidden="true" />
        {conEscenas ? (
          <button type="button" className="tb-pres-b is-texto" aria-pressed={rejilla} aria-keyshortcuts="G" title="Escenas (G)" onClick={() => setRejilla((v) => !v)}>
            <LayoutGrid size={15} aria-hidden="true" />
            <span className="tb-pres-b-txt" data-cede="4">Escenas</span>
          </button>
        ) : null}
        {alExplorar ? (
          <button type="button" className="tb-pres-b is-texto" title="Explorar el tablero" onClick={() => alExplorar(pres.indice)}>
            <MousePointer2 size={15} aria-hidden="true" />
            <span className="tb-pres-b-txt" data-cede="3">Explorar el tablero</span>
          </button>
        ) : null}
        {conEscenas ? (
          <button type="button" className="tb-pres-b is-texto" aria-pressed={mapa} aria-keyshortcuts="M" title="Mapa del tablero (M)" onClick={() => setMapa((v) => !v)}>
            <IconoMapa size={15} aria-hidden="true" />
            <span className="tb-pres-b-txt" data-cede="2">Mapa del tablero</span>
          </button>
        ) : null}
        {notaDe ? (
          <button type="button" className="tb-pres-b is-texto" aria-pressed={expositor} title="Vista del expositor (N)" onClick={() => cambiarExpositor(!expositor)}>
            <Columns2 size={15} aria-hidden="true" />
            <span className="tb-pres-b-txt" data-cede="1">Vista del expositor</span>
          </button>
        ) : null}
        <button
          type="button"
          className={`tb-pres-b is-texto${pres.automatica ? " is-activo" : ""}`}
          aria-pressed={pres.automatica}
          title="Reproducción automática (A)"
          onClick={pres.alternarAutomatica}
        >
          <Clock size={15} aria-hidden="true" />
          <span className="tb-pres-auto-txt">{autoTexto}</span>
        </button>
        <button type="button" className="tb-pres-b" aria-label="Atajos de teclado" aria-expanded={atajos} aria-controls="tb-pres-atajos" title="Atajos (?)" onClick={() => setAtajos((v) => !v)}>
          <b aria-hidden="true">?</b>
        </button>
        <button type="button" className="tb-pres-b" aria-label="Pantalla completa" title="Pantalla completa (F)" onClick={pres.alternarPantallaCompleta}>
          <Maximize2 size={16} aria-hidden="true" />
        </button>
        <button type="button" className="tb-pres-b" aria-label="Terminar la presentación" title="Terminar (Esc)" onClick={() => alSalir(pres.indice)}>
          <X size={18} aria-hidden="true" />
        </button>
        {pres.automatica && !pres.enPausa && !retenida && !movimientoReducido ? (
          <span key={`auto-${pres.indice}-${pres.hasta}`} className="tb-pres-auto" aria-hidden="true">
            <i style={{ animationDuration: `${pres.espera()}ms` }} />
          </span>
        ) : null}
      </div>
      )}
      <div id="tb-pres-atajos" className={`tb-pres-atajos${enApp ? " is-sala" : ""}`} role="region" aria-label="Atajos de teclado" hidden={!atajos}>
        <b className="tb-pres-atajos-tit">Atajos de teclado</b>
        {fuente?.vivo ? <fuente.vivo.Atajos conExpositor={notaDe !== undefined} /> : (
        <dl>
          <dt><kbd>→</kbd> <kbd>Espacio</kbd></dt>
          <dd>{escenas ? "Escena siguiente" : "Siguiente vista o escena"}</dd>
          <dt><kbd>←</kbd></dt>
          <dd>{`${Unidad} anterior`}</dd>
          <dt><kbd>Inicio</kbd> <kbd>Fin</kbd></dt>
          <dd>{`Primera y última ${unidad}`}</dd>
          <dt><kbd>A</kbd></dt>
          <dd>Reproducción automática</dd>
          {conEscenas ? (
            <>
              <dt><kbd>G</kbd></dt>
              <dd>Escenas</dd>
              <dt><kbd>M</kbd></dt>
              <dd>Mapa del tablero</dd>
              <dt><kbd>S</kbd></dt>
              <dd>Narración</dd>
              <dt><kbd>L</kbd></dt>
              <dd>Puntero láser y reflector</dd>
            </>
          ) : null}
          {notaDe ? (
            <>
              <dt><kbd>N</kbd></dt>
              <dd>Vista del expositor</dd>
            </>
          ) : null}
          {conEscenas ? (
            <>
              <dt><kbd>B</kbd></dt>
              <dd>Pantalla en negro</dd>
            </>
          ) : null}
          <dt><kbd>F</kbd></dt>
          <dd>Pantalla completa</dd>
          <dt><kbd>?</kbd></dt>
          <dd>Mostrar u ocultar los atajos</dd>
          <dt><kbd>Esc</kbd></dt>
          <dd>Terminar la presentación</dd>
        </dl>
        )}
      </div>
      <p className="tb-pres-anuncio" aria-live="polite">{paso ? `${Unidad} ${pres.indice + 1} de ${total}: ${escenas?.[pres.indice]?.titular ?? paso.titular}` : ""}</p>
    </section>
    </ContextoDeTema.Provider>
  );
}

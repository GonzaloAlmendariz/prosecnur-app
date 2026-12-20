/**
 * Menú de esfera (prototipo aprobado, `menu-radial.js` y `8-esfera.css`; guía de comparar, "Menú de esfera"; capturas
 * `n33-esfera`): una esfera en el punto tocado y las herramientas alrededor, en anillo o en arco. El lugar lo decide
 * `posicionDeLaEsfera.ts`: nada se sale, nada tapa un control y lo menos posible de textos y datos. Recibe acciones y no
 * sabe de gráficos.
 *
 * - Sobre un gráfico, las herramientas van en una lista junto a la esfera, con el nivel que se ve por título y, debajo de
 *   cada una, lo que tiene puesto (`colocarSinTapar.ts`); el arco queda para cuando la lista no cabe y para la esquina.
 * - Segundo nivel en el mismo sitio: la esfera pasa a ser "Volver al menú". Esc vuelve un paso; en el primero, cierra. En
 *   un segundo nivel no se ven las prescindibles que no se pueden (las de Más, Grupos, Ordenar, Reparto): la lista dice
 *   lo que se puede hacer. El primer nivel conserva sus cinco, siempre en el mismo orden.
 * - Si no caben sin tapar un control, las últimas pasan a "Más", que abre el resto en el mismo sitio. Si entre ellas está el
 *   grupo del resto de quien monta (`resto`), su contenido se une al de "Más": nunca hay un "Más" dentro de otro.
 * - Una casilla (`casilla`) se marca y se desmarca sin cerrar la esfera; lo marcado se vuelve a leer cuando quien monta
 *   avisa que cambió (`version`).
 * - Una herramienta apagada se ve apagada y dice su causa al señalarla o enfocarla; al pulsarla, tiembla.
 * - Teclado: las flechas recorren en el orden de la lista (no el del arco), Inicio y Fin, del 1 al 9 eligen la
 *   herramienta de ese número (cada una lo enseña), Tab da la vuelta entre la esfera y las herramientas, Esc vuelve.
 * - Movimiento del prototipo con los tokens de la app: cada herramienta sale de la esfera en 420 ms
 *   (`--motion-dur-slow`, `--motion-ease-resorte-suave`) con 40 ms entre ellas; al cerrar vuelven en 220 ms
 *   (`--motion-dur-base`, `--motion-ease-out`) con 18 ms entre piezas en orden inverso; la esfera entra en 280 ms
 *   (`--motion-dur-panel`) y late dos veces 1,800 ms. La herramienta elegida viaja hasta lo que cambió (`destino`) en vez de
 *   volver a la esfera. Con movimiento reducido, nada se mueve.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`, y sin nada de la capacidad en vivo ni del
 * motor (el visor podrá montarlo con sus propias acciones).
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import {
  ArrowDownNarrowWide,
  ArrowLeft,
  ArrowLeftRight,
  BarChartHorizontal,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleHelp,
  Clock,
  Columns2,
  Filter,
  GitCompare,
  Home,
  Keyboard,
  LayoutGrid,
  Map as IconoMapa,
  Maximize2,
  Moon,
  MoreHorizontal,
  MousePointer2,
  Palette,
  PanelLeft,
  PencilLine,
  Plus,
  Redo2,
  RotateCcw,
  Settings,
  Sigma,
  SlidersHorizontal,
  Square,
  Table2,
  Undo2,
  Users,
  X,
} from "../../../../../vendor/lucide-react";
import { lugarDeLaPista } from "./pistaDeLaEsfera";
import { RELLENO_DEL_PANEL, TOPE_DEL_NOMBRE_EN_LISTA } from "./colocarEnLista";
import { colocarSinTapar, esLista, TOPE_DEL_NOMBRE, type ColocacionDeLaEsfera } from "./colocarSinTapar";
import { medidas, ROTULO_MAS, type Caja, type MedidasDeLaEsfera, type MedirTexto, type Puesto } from "./posicionDeLaEsfera";
import type { AccionDeEsfera, AperturaDeEsfera, IconoDeEsfera, MotivoDeCierre } from "./tiposDeLaEsfera";
import "./esfera.css";

type Icono = typeof Plus;
const ICONOS: Readonly<Record<IconoDeEsfera, Icono>> = {
  comparar: ArrowLeftRight,
  forma: BarChartHorizontal,
  lado: Columns2,
  uno: Square,
  traer: Plus,
  total: Sigma,
  filtro: Filter,
  resaltar: PencilLine,
  volver: RotateCcw,
  quitar: X,
  guardar: Bookmark,
  escena: LayoutGrid,
  mas: MoreHorizontal,
  grafico: BarChartHorizontal,
  punto: Circle,
  ordenar: ArrowDownNarrowWide,
  reparto: PanelLeft,
  tabla: Table2,
  diferencias: GitCompare,
  anterior: ChevronLeft,
  siguiente: ChevronRight,
  inicio: Home,
  atras: Undo2,
  rehacer: Redo2,
  escenas: LayoutGrid,
  completa: Maximize2,
  negro: Moon,
  atajos: Keyboard,
  guion: ArrowLeft,
  terminar: X,
  controles: SlidersHorizontal,
  preguntar: CircleHelp,
  mapa: IconoMapa,
  automatica: Clock,
  explorar: MousePointer2,
  grupos: Users,
  ajustes: Settings,
  tema: Palette,
};

/** Tiempos del prototipo que la app no tiene como token: el escalonado y el pulso. */
export const MOVIMIENTO_DE_LA_ESFERA = { paso: 40, pasoAlCerrar: 18, pulso: 1800, pulsos: 2, guiaRetraso: 60 } as const;
export const VOLVER_AL_MENU = "Volver al menú";
export const CERRAR_LAS_HERRAMIENTAS = "Cerrar las herramientas";

export type MenuDeEsferaProps = {
  apertura: AperturaDeEsfera;
  acciones: readonly AccionDeEsfera[];
  movimientoReducido: boolean;
  /** Cierra: quien monta lo desmonta (y, con Esc o la esfera, devuelve el foco a quien la abrió). */
  alCerrar: (motivo: MotivoDeCierre) => void;
  /** Dibuja la miniatura de una herramienta con `mini`. */
  miniatura?: (clave: string) => ReactNode;
  /** Cambia cuando cambió lo que las herramientas dicen (una casilla marcada): el nivel abierto se vuelve a leer. */
  version?: string;
  /**
   * Avisa dónde quedó el panel de la lista (en pantalla) cuando las herramientas van en lista, y `null` cuando ya no
   * (otro nivel en arco, o se cerró): quien monta corre lo que el panel tapa (la leyenda, `leyendaAUnLado.ts`).
   */
  alPanel?: (panel: Caja | null) => void;
};

/** `corte`: el nivel es el resto de su nivel anterior desde ese lugar (lo abrió "Más"). */
type Nivel = { acciones: readonly AccionDeEsfera[]; de: AccionDeEsfera | null; corte?: number };
type Dibujada = { a: AccionDeEsfera; p: Puesto; lineas: string[] };
type Saliente = { gen: number; items: Dibujada[]; centro: { x: number; y: number }; elegida: { id: string; hacia: { x: number; y: number } } | null; reverso: boolean };

const raiz = () => getComputedStyle(document.documentElement);
const token = (nombre: string, otro: string) => raiz().getPropertyValue(nombre).trim() || otro;
const ms = (nombre: string, otro: number) => {
  const v = parseFloat(token(nombre, ""));
  return Number.isFinite(v) ? v : otro;
};

let lienzo: CanvasRenderingContext2D | null | undefined;
/** Ancho de un nombre con la letra de la sala (600). Sin lienzo (las pruebas), una medida aproximada. */
const medirCon =
  (familia: string): MedirTexto =>
  (s, t) => {
    if (lienzo === undefined) {
      try {
        lienzo = document.createElement("canvas").getContext("2d");
      } catch {
        lienzo = null;
      }
    }
    if (!lienzo) return s.length * t * 0.56;
    lienzo.font = `600 ${t}px ${familia || "sans-serif"}`;
    return lienzo.measureText(s).width * 1.02;
  };

const enCaja = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

/**
 * La esfera de la app, un poco más fina que la del prototipo (indicación del dueño del 2026-11-25, "ligeramente más
 * minimalista y pequeña"): el círculo de cada herramienta en 36 px, la esfera en 32 y el arco en proporción, con el nombre
 * en texto chico. El blanco táctil sigue de 44 px o más (`esfera.css`). La colocación es la del prototipo con estas medidas.
 */
export function masSobria(m: MedidasDeLaEsfera): MedidasDeLaEsfera {
  const k = 36 / m.lado;
  return { ...m, lado: 36, esfera: 32, hueco: Math.max(6, Math.round(m.hueco * k)), letra: 11, maxNombre: Math.round(m.maxNombre * 0.9) };
}

/** Las que no caben, para "Más": si entre ellas está el grupo del resto, su contenido va con ellas en vez de anidarse. */
export function restoParaMas(resto: readonly AccionDeEsfera[]): AccionDeEsfera[] {
  return resto.flatMap((a) => (a.resto && a.sub && !a.causa ? a.sub() : [a]));
}

/**
 * Lo que se ve en un segundo nivel: sin las prescindibles que no se pueden (`prescindible`). Si ninguna queda, todas, para
 * que su causa se lea.
 */
export function queSePueden(l: readonly AccionDeEsfera[]): readonly AccionDeEsfera[] {
  const si = l.filter((a) => !(a.causa && a.prescindible));
  return si.length ? si : l;
}

/** Los niveles abiertos, vueltos a leer desde el primero: cada segundo nivel se pide otra vez a su herramienta. */
function releer(pila: readonly Nivel[]): Nivel[] {
  const out: Nivel[] = [pila[0]];
  for (let i = 1; i < pila.length; i += 1) {
    const antes = out[i - 1].acciones;
    const n = pila[i];
    if (n.corte !== undefined) out.push({ ...n, acciones: queSePueden(restoParaMas(antes.slice(n.corte))) });
    else {
      const de = antes.find((a) => a.id === n.de?.id) ?? n.de;
      out.push({ acciones: de?.sub ? queSePueden(de.sub()) : n.acciones, de });
    }
  }
  return out;
}

export function MenuDeEsfera({ apertura, acciones, movimientoReducido, alCerrar, miniatura, version, alPanel }: MenuDeEsferaProps) {
  const reducido = movimientoReducido || (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const raizRef = useRef<HTMLDivElement | null>(null);
  const centroRef = useRef<HTMLButtonElement | null>(null);
  const pulsoRef = useRef<HTMLSpanElement | null>(null);
  const guiaRef = useRef<SVGSVGElement | null>(null);
  const nodos = useRef(new Map<string, HTMLButtonElement>());
  // Se puede abrir de entrada en el segundo nivel de una herramienta (`apertura.nivel`), si se puede.
  const [pila, setPila] = useState<Nivel[]>(() => {
    const de = apertura.nivel ? acciones.find((a) => a.id === apertura.nivel && !a.causa && a.sub) : undefined;
    return de?.sub ? [{ acciones, de: null }, { acciones: queSePueden(de.sub()), de }] : [{ acciones, de: null }];
  });
  const [gen, setGen] = useState(0);
  const [salientes, setSalientes] = useState<Saliente[]>([]);
  const [cerrando, setCerrando] = useState(false);
  const [origen, setOrigen] = useState<{ x: number; y: number } | null>(null);
  const [pista, setPista] = useState<{ texto: string; id: string; arriba: boolean } | null>(null);
  /** A quién se enfoca al dibujar el nivel: el primero o la herramienta de la que se volvió. */
  const enfocarAl = useRef<string | null>(null);
  const cerrandoRef = useRef(false);
  const relojes = useRef<number[]>([]);
  useEffect(() => () => relojes.current.forEach((t) => window.clearTimeout(t)), []);
  const alCerrarRef = useRef(alCerrar);
  alCerrarRef.current = alCerrar;

  const nivel = pila[pila.length - 1];
  const lista0 = pila.length === 1 ? acciones : nivel.acciones;
  const sub = pila.length > 1;
  const titulo = sub ? (nivel.de?.rotulo ?? apertura.titulo) : apertura.titulo;
  // Una lista de preguntas no lleva iconos: sin círculo, el nombre empieza en el borde de la fila y la elegida lleva su
  // marca al final.
  const sinIconos = lista0.every((a) => !a.icono && !a.mini && !a.texto && !a.casilla);

  // El origen de las coordenadas: el contenedor donde va la esfera.
  useLayoutEffect(() => {
    const r = raizRef.current?.getBoundingClientRect();
    if (r) setOrigen({ x: r.left, y: r.top });
  }, []);
  // El nombre de cada herramienta lleva la tinta y el halo del papel de la lámina (claro u oscuro, según el estilo).
  const esquina = apertura.esquina;
  useLayoutEffect(() => {
    const raiz = raizRef.current;
    if (!raiz || esquina) return;
    const papel = raiz.ownerDocument.querySelector<HTMLElement>(".tb-pres-lamina .tb-esc-capa:not(.is-saliendo) > .tb-esc");
    if (!papel) return;
    const cs = getComputedStyle(papel);
    if (cs.backgroundColor && cs.backgroundColor !== "rgba(0, 0, 0, 0)") raiz.style.setProperty("--tb-esf-halo", cs.backgroundColor);
    if (cs.color) raiz.style.setProperty("--tb-esf-nombre", cs.color);
  }, [esquina]);

  const familia = useMemo(() => (typeof document !== "undefined" ? getComputedStyle(document.body).fontFamily : ""), []);
  const M = useMemo(() => masSobria(medidas(apertura.caja.w, apertura.tactil === true)), [apertura.caja.w, apertura.tactil]);
  // Los números de atajo se ven si se abrió con el teclado o en cuanto se usa una tecla; con un toque, no.
  const [conTeclado, setConTeclado] = useState(apertura.teclado === true);

  // El lugar de cada herramienta; con "Más" si no caben.
  const { colocacion, lista } = useMemo((): { colocacion: ColocacionDeLaEsfera | null; lista: readonly AccionDeEsfera[] } => {
    if (!lista0.length) return { colocacion: null, lista: lista0 };
    const q = colocarSinTapar({ centro: { x: apertura.x, y: apertura.y }, items: lista0.map((a) => ({ rotulo: a.rotulo, ...(a.detalle ? { detalle: a.detalle } : {}) })), titulo, sinIconos, caja: apertura.caja, obstaculos: apertura.obstaculos, ancho: medirCon(familia), esquina: apertura.esquina, unAnillo: true, ...M });
    if (!q) return { colocacion: null, lista: lista0 };
    if (q.visibles >= lista0.length) return { colocacion: q, lista: lista0 };
    const resto = restoParaMas(lista0.slice(q.visibles));
    return { colocacion: q, lista: [...lista0.slice(0, q.visibles), { id: "mas", rotulo: ROTULO_MAS, icono: "mas" as const, sub: () => resto }] };
  }, [lista0, titulo, sinIconos, apertura.x, apertura.y, apertura.caja, apertura.obstaculos, apertura.esquina, familia, M]);

  const dibujadas: Dibujada[] = useMemo(
    () => (colocacion ? colocacion.puestos.slice().sort((x, y) => x.i - y.i).map((p) => ({ a: lista[p.i], p, lineas: colocacion.its[p.i]?.lineas ?? [lista[p.i].rotulo] })) : []),
    [colocacion, lista],
  );
  const centro = colocacion?.centro ?? { x: apertura.x, y: apertura.y };
  const ox = origen?.x ?? 0;
  const oy = origen?.y ?? 0;

  // Sin lugar para ninguna herramienta, la esfera no se abre.
  useEffect(() => {
    if (!colocacion && pila.length === 1) alCerrarRef.current("esc");
  }, [colocacion, pila.length]);

  // --- Movimiento ---------------------------------------------------------------------------------------------------

  const curvaAbre = () => token("--motion-ease-resorte-suave", "ease-out");
  const curvaCierra = () => token("--motion-ease-out", "ease-out");

  // La esfera entra y late dos veces (solo al abrir).
  useLayoutEffect(() => {
    if (reducido || !origen) return undefined;
    const c = centroRef.current;
    const dur = ms("--motion-dur-panel", 280);
    const a = c?.animate([{ transform: "translate(-50%, -50%) scale(0.4)", opacity: 0 }, { transform: "translate(-50%, -50%) scale(1)", opacity: 1 }], { duration: dur, easing: curvaAbre() });
    const p = pulsoRef.current?.animate([{ opacity: 0.34, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.65)" }], {
      duration: MOVIMIENTO_DE_LA_ESFERA.pulso,
      delay: ms("--motion-dur-slow", 420),
      iterations: MOVIMIENTO_DE_LA_ESFERA.pulsos,
      easing: curvaCierra(),
      fill: "backwards",
    });
    return () => {
      // Cancelar rechaza `finished`: se atiende para que no quede un rechazo suelto.
      for (const x of [a, p]) {
        if (!x) continue;
        Promise.resolve(x.finished).catch(() => undefined);
        x.cancel();
      }
    };
    // Solo al abrir, ya medido el origen.
  }, [origen !== null]);

  // Las herramientas de cada nivel salen de la esfera, escalonadas; la guía aparece detrás.
  useLayoutEffect(() => {
    if (!origen) return;
    const l = dibujadas.map((d) => nodos.current.get(`${gen}:${d.a.id}`)).filter((n): n is HTMLButtonElement => !!n);
    if (!reducido) {
      const dur = ms("--motion-dur-slow", 420);
      dibujadas.forEach((d, i) => {
        const n = nodos.current.get(`${gen}:${d.a.id}`);
        if (!n) return;
        // Mientras sale de la esfera pasa bajo el puntero: no se toma como señalada hasta llegar casi a su lugar.
        n.classList.add("is-entrando");
        relojes.current.push(window.setTimeout(() => n.classList.remove("is-entrando"), i * MOVIMIENTO_DE_LA_ESFERA.paso + dur / 2));
        n.animate(
          [
            { transform: `translate(${centro.x - d.p.x}px, ${centro.y - d.p.y}px) scale(0.4)`, opacity: 0 },
            { opacity: 1, offset: 0.5 },
            { transform: "translate(0px, 0px) scale(1)", opacity: 1 },
          ],
          { duration: dur, delay: i * MOVIMIENTO_DE_LA_ESFERA.paso, easing: curvaAbre(), fill: "backwards" },
        );
      });
      guiaRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms("--motion-dur-base", 220), delay: MOVIMIENTO_DE_LA_ESFERA.guiaRetraso, fill: "backwards" });
    }
    const quien = enfocarAl.current;
    enfocarAl.current = null;
    // Sin una de la que se volvió, la primera que se puede: una apagada en foco dice su causa encima de las demás.
    const i = quien ? dibujadas.findIndex((d) => d.a.id === quien) : dibujadas.findIndex((d) => !d.a.causa);
    l[Math.max(0, i)]?.focus({ preventScroll: true });
    // Cada nivel nuevo (gen) y al medir el origen.
  }, [gen, origen !== null]);

  // Las que salen: hacia la esfera (o, la elegida, hacia lo que cambió), en orden inverso y más rápido.
  const animarSalida = useCallback(
    (el: HTMLElement | null, s: Saliente, d: Dibujada, i: number) => {
      if (!el || el.dataset.saliendo === "si") return;
      el.dataset.saliendo = "si";
      const fin = () => setSalientes((v) => v.map((x) => (x.gen === s.gen ? { ...x, items: x.items.filter((it) => it.a.id !== d.a.id) } : x)).filter((x) => x.items.length > 0));
      if (reducido) return fin();
      const viaja = s.elegida && s.elegida.id === d.a.id ? s.elegida.hacia : null;
      const a = viaja
        ? el.animate([{ transform: "translate(0px, 0px) scale(1)", opacity: 1 }, { transform: `translate(${viaja.x - d.p.x}px, ${viaja.y - d.p.y}px) scale(0.5)`, opacity: 0 }], { duration: ms("--motion-dur-panel", 280), easing: curvaCierra(), fill: "forwards" })
        : el.animate([{ transform: "translate(0px, 0px) scale(1)", opacity: 1 }, { transform: `translate(${s.centro.x - d.p.x}px, ${s.centro.y - d.p.y}px) scale(0.4)`, opacity: 0 }], {
            duration: ms("--motion-dur-base", 220),
            delay: (s.reverso ? s.items.length - 1 - i : i) * MOVIMIENTO_DE_LA_ESFERA.pasoAlCerrar,
            easing: curvaCierra(),
            fill: "both",
          });
      a.onfinish = fin;
      return undefined;
    },
    [reducido],
  );

  /** Lo que está a la vista se recoge (al cambiar de nivel o al cerrar). */
  const recoger = (elegida: Saliente["elegida"] = null) => {
    setPista(null);
    if (reducido || !dibujadas.length) return;
    setSalientes((v) => [...v, { gen, items: dibujadas, centro, elegida, reverso: true }]);
  };

  const cerrar = useCallback(
    (motivo: MotivoDeCierre, elegida: Saliente["elegida"] = null) => {
      if (cerrandoRef.current) return;
      cerrandoRef.current = true;
      if (reducido) {
        alCerrarRef.current(motivo);
        return;
      }
      recoger(elegida);
      setCerrando(true);
      guiaRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms("--motion-dur-fast", 160), fill: "forwards" });
      const c = centroRef.current;
      const corta = ms("--motion-dur-fast", 160);
      const a = c?.animate([{ transform: "translate(-50%, -50%) scale(1)", opacity: 1 }, { transform: "translate(-50%, -50%) scale(0.4)", opacity: 0 }], { duration: corta, delay: corta, easing: "ease-in", fill: "forwards" });
      if (a) a.onfinish = () => alCerrarRef.current(motivo);
      else alCerrarRef.current(motivo);
    },
    // recoger lee lo dibujado en este momento.
    [reducido, dibujadas, gen, centro.x, centro.y],
  );

  const abrirNivel = (de: AccionDeEsfera) => {
    if (!de.sub) return;
    const l = queSePueden(de.sub());
    recoger();
    // "Más" abre lo que no cabía: se recuerda desde dónde, para volver a leerlo si algo cambia.
    const corte = de.id === "mas" && colocacion && colocacion.visibles < lista0.length ? colocacion.visibles : undefined;
    setPila((p) => [...p, { acciones: l, de, ...(corte !== undefined ? { corte } : {}) }]);
    setGen((g) => g + 1);
  };
  // Lo que las herramientas dicen cambió (una casilla): el nivel abierto se vuelve a leer en su sitio, sin moverse.
  const versionVista = useRef(version);
  useEffect(() => {
    if (versionVista.current === version) return;
    versionVista.current = version;
    setPila(releer);
  }, [version]);
  const atras = (motivo: MotivoDeCierre = "esfera") => {
    if (pila.length > 1) {
      recoger();
      enfocarAl.current = nivel.de?.id ?? null;
      setPila((p) => p.slice(0, -1));
      setGen((g) => g + 1);
    } else cerrar(motivo);
  };

  const temblar = (n: HTMLElement) => {
    if (!reducido)
      n.animate([{ transform: "translateX(0)" }, { transform: "translateX(-3px)" }, { transform: "translateX(3px)" }, { transform: "translateX(0)" }], { duration: ms("--motion-dur-fast", 160) });
  };
  const activar = (d: Dibujada, n: HTMLElement) => {
    if (cerrandoRef.current) return;
    const a = d.a;
    if (a.causa) {
      temblar(n);
      ver(d);
      return;
    }
    if (a.sub) return abrirNivel(a);
    // Una casilla se marca y la esfera sigue abierta.
    if (a.casilla) return void a.hacer?.();
    const r = a.destino?.() ?? null;
    cerrar("eleccion", r ? { id: a.id, hacia: { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 } } : null);
    a.hacer?.();
    return undefined;
  };

  // La causa de una apagada, junto a ella y del lado contrario a su nombre, sin tapar el nombre de otra herramienta.
  const ver = (d: Dibujada) => setPista(d.a.causa ? { texto: d.a.causa, id: d.a.id, arriba: d.p.arriba } : null);
  const pistaRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const el = pistaRef.current;
    if (!el || !pista) return;
    const caja = (r: DOMRect): Caja => ({ x: r.left, y: r.top, w: r.width, h: r.height });
    const suya = nodos.current.get(`${gen}:${pista.id}`);
    // Sin iconos el círculo no se dibuja (mide 0): el ancla es la fila entera.
    const delCirculo = suya?.querySelector(".tb-esf-circ")?.getBoundingClientRect();
    const circulo = delCirculo && delCirculo.width > 0 && delCirculo.height > 0 ? delCirculo : suya?.getBoundingClientRect();
    if (!suya || !circulo) return;
    const ocupados: Caja[] = [];
    nodos.current.forEach((n, k) => {
      if (!k.startsWith(`${gen}:`) || n === suya) return;
      n.querySelectorAll(".tb-esf-circ, .tb-esf-nom > span").forEach((x) => ocupados.push(caja(x.getBoundingClientRect())));
    });
    suya.querySelectorAll(".tb-esf-nom > span").forEach((x) => ocupados.push(caja(x.getBoundingClientRect())));
    const c = centroRef.current?.getBoundingClientRect();
    if (c) ocupados.push(caja(c));
    const p = lugarDeLaPista({ w: el.offsetWidth, h: el.offsetHeight }, caja(circulo), pista.arriba, apertura.caja, ocupados);
    el.style.left = `${p.x - ox}px`;
    el.style.top = `${p.y - oy}px`;
  }, [pista, apertura.caja, ox, oy, gen]);

  // Un toque fuera la cierra y no hace nada más: el clic que le sigue no llega a nadie.
  useEffect(() => {
    const alBajar = (e: PointerEvent) => {
      const t = e.target instanceof Node ? e.target : null;
      if (cerrandoRef.current || (t && raizRef.current?.contains(t) && (t as Element).closest?.(".tb-esf-item:not(.is-saliendo), .tb-esf-centro"))) return;
      const desde = performance.now();
      const tragar = (c: MouseEvent) => {
        window.removeEventListener("click", tragar, true);
        if (performance.now() - desde > 600) return;
        c.preventDefault();
        c.stopPropagation();
      };
      window.addEventListener("click", tragar, true);
      const id = window.setTimeout(() => {
        pendientes.delete(id);
        window.removeEventListener("click", tragar, true);
      }, 600);
      pendientes.set(id, tragar);
      cerrar("fuera");
    };
    // Los temporizadores que quedan al desmontar se cancelan con el efecto: uno que vence después ya no tiene ventana.
    const pendientes = new Map<number, (c: MouseEvent) => void>();
    document.addEventListener("pointerdown", alBajar, true);
    return () => {
      document.removeEventListener("pointerdown", alBajar, true);
      for (const [id, tragar] of pendientes) {
        window.clearTimeout(id);
        window.removeEventListener("click", tragar, true);
      }
      pendientes.clear();
    };
  }, [cerrar]);

  const orden = () => dibujadas.map((d) => nodos.current.get(`${gen}:${d.a.id}`)).filter((n): n is HTMLButtonElement => !!n);
  const enfocar = (i: number) => {
    const l = orden();
    if (l.length) l[((i % l.length) + l.length) % l.length].focus({ preventScroll: true });
  };
  const tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!conTeclado) setConTeclado(true);
    if (cerrandoRef.current) return;
    const L = orden();
    const i = L.findIndex((n) => n === document.activeElement);
    let atendida = true;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") enfocar(i + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") enfocar(i < 0 ? -1 : i - 1);
    else if (e.key === "Home") enfocar(0);
    else if (e.key === "End") enfocar(-1);
    else if (e.key === "Escape") atras("esc");
    else if (e.key === "Tab") {
      const todos: HTMLElement[] = [...(centroRef.current ? [centroRef.current] : []), ...L];
      const k = todos.findIndex((n) => n === document.activeElement);
      todos[(k + (e.shiftKey ? todos.length - 1 : 1) + todos.length) % todos.length]?.focus({ preventScroll: true });
    } else if (/^[1-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const d = dibujadas[Number(e.key) - 1];
      const n = d ? nodos.current.get(`${gen}:${d.a.id}`) : undefined;
      if (d && n) {
        n.focus({ preventScroll: true });
        activar(d, n);
      }
    } else atendida = false;
    if (atendida) e.preventDefault();
  };

  // --- Dibujo -------------------------------------------------------------------------------------------------------

  const enLista = esLista(colocacion);
  // El panel de la lista, para quien corre lo que tapa; al cerrar o pasar a un arco, ya no hay panel.
  const alPanelRef = useRef(alPanel);
  alPanelRef.current = alPanel;
  const panel = enLista && !cerrando ? colocacion.panel : null;
  const panelRef = useRef(panel);
  panelRef.current = panel;
  // El panel se compara por su lugar, no por su identidad.
  const clavePanel = panel ? `${panel.x}|${panel.y}|${panel.w}|${panel.h}` : "";
  useLayoutEffect(() => {
    if (!alPanelRef.current) return undefined;
    alPanelRef.current(panelRef.current);
    return () => alPanelRef.current?.(null);
  }, [clavePanel]);
  const guia = useMemo(() => {
    // En lista no hay arco que trazar.
    if (enLista) return [];
    const anillos = new Map<number, Puesto[]>();
    for (const d of dibujadas) anillos.set(d.p.anillo, [...(anillos.get(d.p.anillo) ?? []), d.p]);
    return [...anillos.values()].map((l0) => {
      const l = l0.slice().sort((a, b) => a.ang - b.ang);
      const r = l[0].r;
      const a0 = l[0].ang;
      const a1 = l[l.length - 1].ang;
      const lleno = l.length > 2 && Math.abs(a1 - a0 + 360 / l.length - 360) < 1;
      const P = (a: number) => `${(centro.x - ox + r * Math.cos((a * Math.PI) / 180)).toFixed(1)} ${(centro.y - oy + r * Math.sin((a * Math.PI) / 180)).toFixed(1)}`;
      return lleno ? { lleno: true as const, r } : { lleno: false as const, d: `M${P(a0)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${P(a1)}` };
    });
  }, [dibujadas, centro.x, centro.y, ox, oy, enLista]);

  const lado = colocacion?.lado ?? 36;
  const letra = colocacion?.letra ?? 11.5;
  const estilo = {
    "--tb-esf-lado": `${lado}px`,
    "--tb-esf-esfera": `${colocacion?.esfera ?? 32}px`,
    "--tb-esf-letra": `${letra}px`,
    "--tb-esf-linea": `${Math.round(letra * (enLista ? 1.3 : 1.22))}px`,
    // El nombre va en una línea hasta este ancho; más largo, se corta con puntos al final (el botón lo dice entero).
    "--tb-esf-tope": `${enLista ? TOPE_DEL_NOMBRE_EN_LISTA : TOPE_DEL_NOMBRE}px`,
    // En lista, cada fila ocupa el ancho del panel: la fila entera es el botón.
    ...(enLista ? { "--tb-esf-fila": `${colocacion.panel.w - 2 * RELLENO_DEL_PANEL}px` } : {}),
  } as CSSProperties;

  const circulo = (a: AccionDeEsfera, numero: number | null) => {
    const I = a.icono ? ICONOS[a.icono] : null;
    if (a.casilla) return a.marcada ? <Check size={16} aria-hidden="true" /> : null;
    if (a.mini && miniatura) return miniatura(a.mini);
    if (I) return <I size={16} aria-hidden="true" />;
    if (a.texto) return <b>{a.texto}</b>;
    if (enLista) return null;
    return numero !== null ? <b>{numero}</b> : <Circle size={10} aria-hidden="true" />;
  };
  const boton = (d: Dibujada, i: number, saliente: Saliente | null) => {
    const { a, p } = d;
    const numero = i < 9 ? i + 1 : null;
    const conIcono = !!(a.icono || a.mini || a.texto || a.casilla);
    const radio = a.marcada !== undefined;
    const clave = saliente ? `s${saliente.gen}:${a.id}` : `${gen}:${a.id}`;
    return (
      <button
        key={clave}
        ref={(n) => {
          if (saliente) animarSalida(n, saliente, d, i);
          else if (n) nodos.current.set(clave, n);
          else nodos.current.delete(clave);
        }}
        type="button"
        className={`tb-esf-item${p.arriba ? " con-nombre-arriba" : ""}${a.causa ? " is-apagada" : ""}${a.marcada ? " is-marcada" : ""}${a.puesta ? " is-puesta" : ""}${saliente ? " is-saliendo" : ""}`}
        role={saliente ? undefined : radio ? (a.casilla ? "menuitemcheckbox" : "menuitemradio") : "menuitem"}
        aria-checked={!saliente && radio ? Boolean(a.marcada) : undefined}
        aria-disabled={!saliente && a.causa ? true : undefined}
        aria-haspopup={!saliente && a.sub ? "menu" : undefined}
        aria-label={saliente ? undefined : `${a.nombre ?? a.rotulo}${a.causa ? `. ${a.causa}` : ""}`}
        aria-keyshortcuts={!saliente && numero !== null ? String(numero) : undefined}
        aria-hidden={saliente ? true : undefined}
        tabIndex={-1}
        data-esf={a.id}
        style={{ left: `${p.x - ox}px`, top: `${p.y - oy}px`, ...(enLista && colocacion.altos[p.i] ? { height: `${colocacion.altos[p.i]}px` } : {}) }}
        onClick={saliente ? undefined : (e) => activar(d, e.currentTarget)}
        onPointerEnter={saliente ? undefined : () => ver(d)}
        onPointerLeave={saliente ? undefined : () => setPista(null)}
        onFocus={saliente ? undefined : () => ver(d)}
        onBlur={saliente ? undefined : () => setPista(null)}
      >
        <span className="tb-esf-circ">
          {circulo(a, numero)}
          {conIcono && numero !== null ? (
            <kbd className="tb-esf-atajo" aria-hidden="true">
              {numero}
            </kbd>
          ) : null}
        </span>
        <span className={`tb-esf-nom${p.arriba ? " is-arriba" : ""}`} aria-hidden="true">
          {d.lineas.map((t) => (
            <span key={t}>{t}</span>
          ))}
          {enLista && a.detalle && !a.causa ? <span className="tb-esf-detalle">{a.detalle}</span> : null}
        </span>
        {enLista && colocacion.sinIconos && a.marcada ? <Check size={15} aria-hidden="true" className="tb-esf-elegida" /> : null}
      </button>
    );
  };

  return (
    <div ref={raizRef} className={`tb-esf${cerrando ? " is-cerrando" : " is-abierta"}${apertura.esquina ? " is-esquina" : ""}${enLista ? " is-lista" : ""}${enLista && colocacion.sinIconos ? " is-sin-iconos" : ""}`} data-teclado={conTeclado ? "" : undefined} style={estilo} onKeyDown={tecla} data-qa-geometry-group="esfera" data-qa-geometry-contract="intrinsic">
      {origen ? (
        <>
          <svg ref={guiaRef} className="tb-esf-guia" aria-hidden="true" focusable="false">
            {guia.map((g, i) => (g.lleno ? <circle key={i} cx={centro.x - ox} cy={centro.y - oy} r={g.r} /> : <path key={i} d={g.d} />))}
          </svg>
          <button
            ref={centroRef}
            type="button"
            className={`tb-esf-centro${sub ? " is-sub" : ""}`}
            aria-label={sub ? VOLVER_AL_MENU : CERRAR_LAS_HERRAMIENTAS}
            style={{ left: `${centro.x - ox}px`, top: `${centro.y - oy}px` }}
            onClick={() => (cerrandoRef.current ? undefined : atras())}
          >
            <span ref={pulsoRef} className="tb-esf-pulso" aria-hidden="true" />
            {sub ? <ChevronLeft size={17} aria-hidden="true" className="tb-esf-centro-ico" /> : <Plus size={17} aria-hidden="true" className="tb-esf-centro-ico" />}
          </button>
          {enLista && !cerrando ? (
            <div
              key={`panel-${gen}`}
              className="tb-esf-panel"
              aria-hidden="true"
              style={{ left: `${colocacion.panel.x - ox}px`, top: `${colocacion.panel.y - oy}px`, width: `${colocacion.panel.w}px`, height: `${colocacion.panel.h}px` }}
            >
              {colocacion.titulo ? <p className="tb-esf-titulo">{titulo}</p> : null}
            </div>
          ) : null}
          <div className="tb-esf-menu" role="menu" aria-label={titulo} aria-orientation={enLista ? "vertical" : "horizontal"}>
            {cerrando ? null : dibujadas.map((d, i) => boton(d, i, null))}
          </div>
          {salientes.map((s) => s.items.map((d, i) => boton(d, i, s)))}
          {pista ? (
            <div ref={pistaRef} className="tb-esf-causa" role="status">
              {pista.texto}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

// Cifra que cuenta hasta su valor (16 nov 2026, Monitoreo animado, M1). Una cifra que cambia entre dos cortes
// pasaba de golpe y el ojo no veía que había cambiado; al montar, el 1,283 aparecía ya escrito y el anillo se
// llenaba solo. Aquí la cifra recorre el camino en 450 ms con la curva de salida de la casa
// (`--motion-ease-out`, cubic-bezier(0.23, 1, 0.32, 1)): rápida al empezar, se asienta al final.
//
// Reglas que el hook garantiza:
// - Escribe en el nodo por `requestAnimationFrame` (textContent), no con `setState` por cuadro: React no vuelve a
//   renderizar 27 veces por cifra. React sigue siendo dueño del texto final: lo pinta en el render y el hook sólo
//   lo reemplaza mientras dura la cuenta.
// - Cifras tabulares y, durante la cuenta, el ancho del valor final reservado en el nodo: los vecinos no se
//   mueven mientras los dígitos cambian.
// - Con `prefers-reduced-motion: reduce` se escribe el valor final, sin cuenta.
// - Al montar cuenta desde 0 (`alMontar: "cuenta"`) o aparece quieta (`"quieta"`, para insignias que sólo deben
//   moverse cuando cambian); al cambiar, cuenta desde lo que se estaba viendo, aunque la cuenta anterior no
//   hubiera terminado.
// - Cuenta desde 0 una sola vez por sesión (W18, 16 nov 2026). Volver a una pestaña re-monta sus cifras y el Resumen
//   contaba otra vez desde 0 cada vez. La sesión recuerda lo último que cada cifra terminó de mostrar, por su
//   `clave`: si la cifra vuelve con el mismo valor aparece quieta, y si el valor cambió (tras Actualizar) cuenta
//   desde el que se vio. Sin `clave`, la memoria es el texto final: una cifra ya vista con ese texto aparece quieta.

import { useEffect, useLayoutEffect, useRef, type HTMLAttributes, type MutableRefObject } from "react";

import { formatoConteo } from "../lib/formatoNumero";

export const DURACION_DE_CUENTA_MS = 450;

// Fuera del navegador (renderToStaticMarkup) no hay nada que animar ni aviso de useLayoutEffect.
const useEfectoDeNodo = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** cubic-bezier(x1, y1, x2, y2) como función de t ∈ [0, 1], la misma curva que CSS. */
export function curvaBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const x = (s: number) => ((ax * s + bx) * s + cx) * s;
  const y = (s: number) => ((ay * s + by) * s + cy) * s;
  const dx = (s: number) => (3 * ax * s + 2 * bx) * s + cx;
  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    // Newton primero; si la pendiente se aplana, bisección.
    let s = t;
    for (let i = 0; i < 8; i += 1) {
      const error = x(s) - t;
      if (Math.abs(error) < 1e-6) return y(s);
      const pendiente = dx(s);
      if (Math.abs(pendiente) < 1e-6) break;
      s -= error / pendiente;
    }
    let bajo = 0;
    let alto = 1;
    s = t;
    for (let i = 0; i < 30; i += 1) {
      const valor = x(s);
      if (Math.abs(valor - t) < 1e-6) break;
      if (valor < t) bajo = s;
      else alto = s;
      s = (bajo + alto) / 2;
    }
    return y(s);
  };
}

/** La curva `--motion-ease-out` de tokens.css. */
export const salidaDeLaCasa = curvaBezier(0.23, 1, 0.32, 1);

/** El valor que se ve en el instante `t` (0 a 1) de una cuenta de `desde` a `hasta`. */
export function valorEnElInstante(desde: number, hasta: number, t: number): number {
  return desde + (hasta - desde) * salidaDeLaCasa(t);
}

export function prefiereMovimientoReducido(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

export type OpcionesDeCuenta = {
  /** Cómo se escribe la cifra en cada cuadro. Por omisión, conteo es-PE ("1,283"). */
  formato?: (valor: number) => string;
  /** Decimales a los que se redondea cada cuadro intermedio. Por omisión 0. */
  decimales?: number;
  /** "cuenta" (por omisión) cuenta desde 0 al montar; "quieta" aparece con su valor y sólo cuenta al cambiar. */
  alMontar?: "cuenta" | "quieta";
  /**
   * Nombre estable de la cifra en la sesión ("territorial:resumen:cuentan"). Con él, la cifra que vuelve a montarse
   * cuenta desde lo último que mostró; sin él, la memoria es su texto final (ver `claveDeMemoria`).
   */
  clave?: string;
  duracionMs?: number;
};

/** Lo último que cada cifra terminó de mostrar en esta sesión, por su clave de memoria. */
const cifrasVistas = new Map<string, number>();

/** Vacía la memoria de la sesión (tests, o al cambiar de proyecto si hiciera falta). */
export function olvidarCifrasVistas(): void {
  cifrasVistas.clear();
}

/** La clave con que la sesión recuerda una cifra: la que da quien la pinta o, si no da ninguna, su texto final. */
export function claveDeMemoria(clave: string | undefined, textoFinal: string): string {
  return clave ? `clave:${clave}` : `texto:${textoFinal}`;
}

/** Desde dónde empieza a contar una cifra que se monta: lo recordado, o 0 / su valor según `alMontar`. */
export function inicioAlMontar(valor: number, recordado: number | undefined, alMontar: "cuenta" | "quieta"): number {
  if (recordado !== undefined && Number.isFinite(recordado)) return recordado;
  return alMontar === "cuenta" ? 0 : valor;
}

function redondear(valor: number, decimales: number): number {
  const factor = 10 ** Math.max(0, Math.min(6, Math.trunc(decimales)));
  return Math.round(valor * factor) / factor;
}

/**
 * Anima el texto del nodo que recibe el ref hasta `valor`. El nodo debe tener como único hijo el texto final, y
 * ese texto debe ser exactamente `formato(valor)` (lo pinta React; el hook lo reemplaza cuadro a cuadro y deja el
 * final al terminar). Con `valor` no finito no toca el nodo: queda el texto de React ("—").
 */
export function useCuentaHacia<T extends Element>(valor: number, opciones: OpcionesDeCuenta = {}): MutableRefObject<T | null> {
  const ref = useRef<T | null>(null);
  const visto = useRef<number | null>(null);
  const formato = opciones.formato ?? formatoConteo;
  const formatoRef = useRef(formato);
  formatoRef.current = formato;
  const decimales = opciones.decimales ?? 0;
  const alMontar = opciones.alMontar ?? "cuenta";
  const duracion = opciones.duracionMs ?? DURACION_DE_CUENTA_MS;
  const clave = opciones.clave;

  useEfectoDeNodo(() => {
    const nodo = ref.current;
    if (!nodo) return undefined;
    const html = typeof HTMLElement !== "undefined" && nodo instanceof HTMLElement ? nodo : null;
    if (html) html.style.fontVariantNumeric = "tabular-nums";
    // Sin cifra ("—"): el texto es el que pintó React y no se toca.
    if (!Number.isFinite(valor)) {
      visto.current = null;
      return undefined;
    }
    const final = formatoRef.current(valor);
    const memoria = claveDeMemoria(clave, final);
    const desde = visto.current ?? inicioAlMontar(valor, cifrasVistas.get(memoria), alMontar);
    if (
      !Number.isFinite(desde)
      || desde === valor
      || prefiereMovimientoReducido()
      || typeof requestAnimationFrame !== "function"
    ) {
      visto.current = valor;
      cifrasVistas.set(memoria, valor);
      nodo.textContent = final;
      return undefined;
    }

    // El ancho del valor final, medido antes de pintar: la cuenta ocurre dentro de esa caja.
    let reservado = false;
    if (html) {
      const ancho = html.getBoundingClientRect().width;
      if (ancho > 0) {
        if (getComputedStyle(html).display === "inline") html.style.display = "inline-block";
        html.style.minWidth = `${ancho}px`;
        html.style.textAlign = "end";
        reservado = true;
      }
    }
    const soltar = () => {
      if (!html || !reservado) return;
      html.style.minWidth = "";
      html.style.textAlign = "";
      html.style.display = "";
      reservado = false;
    };

    let inicio: number | null = null;
    let cuadro = 0;
    let plazo: ReturnType<typeof setTimeout> | null = null;
    const dejarDeContar = () => {
      if (plazo !== null) clearTimeout(plazo);
      plazo = null;
    };
    const terminar = () => {
      if (cuadro) cancelAnimationFrame(cuadro);
      cuadro = 0;
      visto.current = valor;
      cifrasVistas.set(memoria, valor);
      nodo.textContent = final;
      soltar();
      dejarDeContar();
    };
    const paso = (ahora: number) => {
      cuadro = 0;
      if (inicio === null) inicio = ahora;
      const t = Math.min(1, (ahora - inicio) / duracion);
      if (t >= 1) {
        terminar();
        return;
      }
      const actual = valorEnElInstante(desde, valor, t);
      visto.current = actual;
      nodo.textContent = formatoRef.current(redondear(actual, decimales));
      cuadro = requestAnimationFrame(paso);
    };
    visto.current = desde;
    nodo.textContent = formatoRef.current(redondear(desde, decimales));
    cuadro = requestAnimationFrame(paso);
    // R1 (16 nov 2026): si los cuadros se frenan (ventana oculta, pestaña en segundo plano, captura temprana) la
    // cifra quedaba a medio camino. Pasado el plazo se escribe el valor final, haya cuadros o no.
    plazo = setTimeout(terminar, duracion + 100);
    return () => {
      if (cuadro) cancelAnimationFrame(cuadro);
      cuadro = 0;
      dejarDeContar();
      soltar();
    };
  }, [valor, decimales, alMontar, duracion, clave]);

  return ref;
}

/** Separa "106 %" en lo que va antes, la cifra y lo que va después; null si el texto no trae cifra. */
export function partirCifra(texto: string): { antes: string; valor: number; decimales: number; agrupa: boolean; despues: string } | null {
  // Una fecha o una hora ("9/07", "07:24", "09/07/26") no es una cifra: no se cuenta, se muestra quieta.
  if (/\d\s*[/:]\s*\d/.test(texto)) return null;
  const m = /^([^\d-]*)(-?\d{1,3}(?:,\d{3})+|-?\d+)(?:\.(\d+))?(.*)$/s.exec(texto);
  if (!m) return null;
  const entero = m[2];
  const fraccion = m[3] ?? "";
  const valor = Number(`${entero.replace(/,/g, "")}${fraccion ? `.${fraccion}` : ""}`);
  if (!Number.isFinite(valor)) return null;
  return { antes: m[1], valor, decimales: fraccion.length, agrupa: entero.includes(","), despues: m[4] };
}

const formateadores = new Map<string, Intl.NumberFormat>();
function numeroConDecimales(valor: number, decimales: number, agrupa: boolean): string {
  const clave = `${decimales}|${agrupa}`;
  let f = formateadores.get(clave);
  if (!f) {
    f = new Intl.NumberFormat("es-PE", { minimumFractionDigits: decimales, maximumFractionDigits: decimales, useGrouping: agrupa });
    formateadores.set(clave, f);
  }
  return f.format(valor);
}

type PropsDeCifra = Omit<HTMLAttributes<HTMLElement>, "children"> & {
  /** La etiqueta que la envuelve: la cifra suele ser el `<b>` o el `<strong>` que ya estaba. Por omisión `span`. */
  as?: "span" | "b" | "strong";
  /**
   * Un número (se escribe con `formato`, por omisión conteo es-PE) o un texto ya formateado que trae una cifra
   * ("106 %", "1,283"): se cuenta la cifra y se conserva el resto. Un texto sin cifra se pinta tal cual.
   */
  valor: number | string;
  formato?: (valor: number) => string;
  alMontar?: "cuenta" | "quieta";
  /** Nombre estable de la cifra en la sesión: ver `OpcionesDeCuenta.clave`. */
  clave?: string;
};

/** Un `<span>` (o `<b>`, `<strong>`) cuyo número cuenta hasta su valor. Ver `useCuentaHacia`. */
export function CifraQueCuenta({ as: Etiqueta = "span", valor, formato, alMontar, clave, ...resto }: PropsDeCifra) {
  const partes = typeof valor === "string" ? partirCifra(valor) : null;
  const numero = typeof valor === "number" ? valor : partes?.valor ?? Number.NaN;
  const formatoFinal = typeof valor === "number"
    ? formato ?? formatoConteo
    : (n: number) => (partes ? `${partes.antes}${numeroConDecimales(n, partes.decimales, partes.agrupa)}${partes.despues}` : String(valor));
  const ref = useCuentaHacia<HTMLElement>(numero, {
    formato: formatoFinal,
    decimales: partes?.decimales ?? 0,
    alMontar,
    clave,
  });
  const texto = typeof valor === "string" ? valor : formatoFinal(valor);
  // Ref por callback: sirve igual para `span`, `b` y `strong`.
  const asignar = (nodo: HTMLElement | null) => {
    ref.current = nodo;
  };
  return <Etiqueta {...resto} ref={asignar}>{texto}</Etiqueta>;
}

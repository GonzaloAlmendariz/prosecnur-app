/**
 * Barra apilada al 100 % que pasa de un reparto al siguiente sin desmontarse
 * (Escala y Cruce apilado; diseño, sección 6).
 *
 * Cada opción es una capa del ancho entero de la pista con un relleno
 * `RellenoAnimado` hasta el acumulado de su tramo; la primera opción va encima,
 * así que cada capa se ve solo entre el acumulado anterior y el suyo. La cifra
 * y el filo de cada tramo son elementos del ancho de la pista que se desplazan
 * con `translateX`, así que un cambio de filtro mueve todo con transform. Una
 * capa por opción aunque no tenga cifra (ancho cero): el nodo sigue montado y
 * el cambio va del reparto anterior al nuevo. Las zonas de puntero, sin
 * dibujo, conservan el nombre y la cifra de cada tramo al pasar el puntero.
 */

import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { RellenoAnimado } from "./animacion/RellenoAnimado";
import type { PropsDeMarca } from "./detalleDelBloque";

export type Tramo = {
  clave: string;
  /** Fracción de la pista, de 0 a 1; 0 si la opción no tiene cifra publicable. */
  proporcion: number;
  /**
   * Cifra escrita dentro del tramo, con su unidad ("39 %", con espacio fino: `cifraConPorcentaje`), o null si el tramo es
   * angosto. Si no cabe con el espacio va pegada ("39%"); si tampoco cabe, no se escribe: nunca sin su "%".
   */
  cifra: string | null;
  /**
   * La cifra se escribe solo si la pista medida dice que cabe (un tramo angosto: Q13, el último tramo de una escala
   * quedaba sin cifra aunque en un bloque ancho cabía). Sin medida no se escribe.
   */
  siCabe?: boolean;
  claro: boolean;
  estilo: CSSProperties;
  titulo: string | null;
  /** Detalle del puntero y resaltado de la zona de puntero del tramo (E5). */
  marca?: PropsDeMarca;
  /** La categoría resaltada es otra opción de esta pregunta: el tramo se atenúa. */
  atenuado?: boolean;
};

/** Inicio y fin acumulados de cada tramo, recortados a la pista. */
export function acumulados(tramos: readonly Pick<Tramo, "proporcion">[]): { desde: number; hasta: number }[] {
  let suma = 0;
  return tramos.map((t) => {
    const desde = Math.min(1, suma);
    suma += Math.max(0, Number.isFinite(t.proporcion) ? t.proporcion : 0);
    return { desde, hasta: Math.min(1, suma) };
  });
}

/** Espacio fino entre la cifra y su "%" (U+202F, no separable). */
export const ESPACIO_FINO = "\u202F";

/** La cifra de un tramo con su símbolo: "39 %" con espacio fino. */
export function cifraConPorcentaje(numero: string): string {
  return `${numero}${ESPACIO_FINO}%`;
}

/** La misma cifra pegada a su unidad, para un tramo donde no cabe con el espacio: "39%". */
export function cifraPegada(cifra: string): string {
  return cifra.replace(/\s+%$/u, "%");
}

/** Cómo se escribe la cifra de un tramo: con el espacio, pegada, o no se escribe. */
export type FormaDeCifra = "larga" | "corta" | "fuera";

/** La forma que cabe en el tramo: la larga si cabe, la pegada si cabe ella, y si no ninguna. */
export function formaQueCabe(anchoTramo: number, anchoLarga: number, anchoCorta: number, margen = MARGEN_DE_CIFRA): FormaDeCifra {
  if (cifraCabeEnTramo(anchoTramo, anchoLarga, margen)) return "larga";
  if (anchoCorta > 0 && anchoCorta < anchoLarga && cifraCabeEnTramo(anchoTramo, anchoCorta, margen)) return "corta";
  return "fuera";
}

/** Aire mínimo, en píxeles, a cada lado de la cifra dentro de su tramo. */
export const MARGEN_DE_CIFRA = 6;

/**
 * ¿La cifra entra en su tramo con su margen a cada lado? Sin medida (DOM de pruebas, o antes del primer pintado) se
 * deja como la pidió quien dibuja: el primer corte es el porcentaje mínimo (`ANCHO_CON_CIFRA`).
 */
export function cifraCabeEnTramo(anchoTramo: number, anchoTexto: number, margen = MARGEN_DE_CIFRA): boolean {
  if (anchoTramo <= 0 || anchoTexto <= 0) return true;
  return anchoTexto + 2 * margen <= anchoTramo;
}

/**
 * Las cifras que no caben en su tramo (por posición): mide la pista y el texto de cada cifra al montar, al cambiar
 * los tramos, al cambiar el ancho de la pista y al cambiar el tamaño de una cifra (la letra sigue al alto de la fila,
 * que cambia cuando entran o salen grupos sin volver a montar el gráfico). La cifra oculta sigue en el título del
 * tramo y en la tabla equivalente.
 */
function useFormasDeCifras(pista: RefObject<HTMLSpanElement | null>, textoDeCifras: string, lim: readonly { desde: number; hasta: number }[], siCabe: readonly boolean[]): { formas: ReadonlyMap<number, FormaDeCifra>; cajas: readonly CajaDeCifra[] | null } {
  const [formas, setFormas] = useState<ReadonlyMap<number, FormaDeCifra>>(() => new Map(siCabe.flatMap((s, k) => (s ? [[k, "fuera" as const]] : []))));
  const [cajas, setCajas] = useState<readonly CajaDeCifra[] | null>(null);
  const soloSiCabe = useRef(siCabe);
  soloSiCabe.current = siCabe;
  const firmaSiCabe = siCabe.join(",");
  // Los tramos del último pintado: el observador mide siempre contra ellos.
  const ultimos = useRef(lim);
  ultimos.current = lim;
  const firma = lim.map((l) => `${l.desde}:${l.hasta}`).join(",");
  useLayoutEffect(() => {
    const el = pista.current;
    if (!el) return undefined;
    const medir = () => {
      const w = el.offsetWidth;
      const cifras = [...el.querySelectorAll<HTMLElement>(":scope > .tb-tramo-cifra")];
      const ancho = (c: HTMLElement, sel: string) => c.querySelector<HTMLElement>(sel)?.offsetWidth ?? 0;
      const nuevo = new Map<number, FormaDeCifra>();
      ultimos.current.forEach((l, k) => {
        // Con la pista medida, un tramo sin ancho (su opción quedó fuera de la pista) no lleva cifra: se apilaría con
        // las de sus vecinos en el borde.
        const tramo = w * (l.hasta - l.desde);
        const c = cifras[k];
        // Un tramo que solo lleva cifra si cabe no la lleva sin pista medida.
        const forma =
          (w > 0 && tramo <= 0) || (soloSiCabe.current[k] && w <= 0)
            ? "fuera"
            : c
              ? formaQueCabe(tramo, ancho(c, ".tb-tramo-cifra-txt.is-larga"), ancho(c, ".tb-tramo-cifra-txt.is-corta"))
              : "larga";
        if (forma !== "larga") nuevo.set(k, forma);
      });
      setFormas((antes) => (antes.size === nuevo.size && [...nuevo].every(([k, f]) => antes.get(k) === f) ? antes : nuevo));
      // Dónde caería cada cifra fuera de su tramo, centrada sobre él (en píxeles de la pista): para repartirlas sin pisarse.
      const nuevas = w > 0
        ? ultimos.current.map((l, k) => {
            const centro = (w * (l.desde + l.hasta)) / 2;
            const media = (cifras[k] ? ancho(cifras[k], ".tb-tramo-cifra-txt.is-larga") : 0) / 2;
            return { izq: Math.round(centro - media), der: Math.round(centro + media) };
          })
        : null;
      setCajas((antes) =>
        antes === nuevas || (antes && nuevas && antes.length === nuevas.length && antes.every((c, k) => c.izq === nuevas[k].izq && c.der === nuevas[k].der)) ? antes : nuevas,
      );
      // Una cifra que aún no tiene ancho (la lámina de un recorrido se monta antes de mostrarse) no se da por buena: se
      // vuelve a medir en el cuadro siguiente, unas pocas veces.
      const sinAncho = w > 0 && cifras.some((c) => (c.querySelector<HTMLElement>(".tb-tramo-cifra-txt.is-larga")?.offsetWidth ?? 1) === 0);
      if (sinAncho && intentos < 20 && typeof requestAnimationFrame !== "undefined") {
        intentos += 1;
        cuadro = requestAnimationFrame(medir);
      }
    };
    let intentos = 0;
    let cuadro = 0;
    medir();
    if (typeof ResizeObserver === "undefined") return () => { if (cuadro && typeof cancelAnimationFrame !== "undefined") cancelAnimationFrame(cuadro); };
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    el.querySelectorAll(":scope > .tb-tramo-cifra > .tb-tramo-cifra-txt").forEach((t) => ro.observe(t));
    return () => {
      ro.disconnect();
      if (cuadro && typeof cancelAnimationFrame !== "undefined") cancelAnimationFrame(cuadro);
    };
  }, [pista, firma, textoDeCifras, firmaSiCabe]);
  return { formas, cajas };
}

/** Lo que ocupa una cifra a lo ancho si sale de su tramo, en píxeles desde el borde izquierdo de la pista. */
export type CajaDeCifra = { izq: number; der: number };

/**
 * Aire mínimo, en píxeles, entre dos cifras fuera de la pista en el mismo lado. Con 4 px quedaban en fila "15 % 16 % 17 %"
 * sin separación que se leyera (Gonzalo, 2026-12-20: "demasiado comprimido"); con 12 px la siguiente pasa al otro lado.
 */
const AIRE_ENTRE_CIFRAS_FUERA = 12;

const desplazar = (x: number) => ({ transform: `translateX(${((x - 0.5) * 100).toFixed(3)}%)` });

/**
 * Dónde va cada cifra que no cabe en su tramo, con `fueraConGuia`: debajo de la pista; si el tramo de al lado también la
 * saca, encima, para que dos tramos angostos seguidos no se pisen (como las cifras con guía de la lámina,
 * `lamina_escala.R`). Una cifra suelta va siempre debajo: la fila no reserva aire arriba sin necesidad. `null`: dentro.
 */
export function ladosFuera(fuera: readonly boolean[], cajas: readonly CajaDeCifra[] | null = null): ("abajo" | "arriba" | null)[] {
  const out: ("abajo" | "arriba" | null)[] = [];
  if (!cajas || cajas.length !== fuera.length) {
    fuera.forEach((f, k) => out.push(!f ? null : out[k - 1] === "abajo" ? "arriba" : "abajo"));
    return out;
  }
  // Con la pista medida, cada cifra va al primer lado (abajo, luego arriba) donde no toca a la anterior de ese lado.
  // Varios tramos angostos seguidos (1 %, 1 %, 2 %, 3 %) ya no alternan a ciegas: la tercera se montaba sobre la
  // primera (prueba con DCI, 2026-12-20). La que no entra en ninguno de los dos queda en el título de su tramo.
  let finAbajo = Number.NEGATIVE_INFINITY;
  let finArriba = Number.NEGATIVE_INFINITY;
  fuera.forEach((f, k) => {
    if (!f) {
      out.push(null);
      return;
    }
    const c = cajas[k];
    if (c.izq >= finAbajo + AIRE_ENTRE_CIFRAS_FUERA) {
      out.push("abajo");
      finAbajo = c.der;
    } else if (c.izq >= finArriba + AIRE_ENTRE_CIFRAS_FUERA) {
      out.push("arriba");
      finArriba = c.der;
    } else {
      out.push(null);
    }
  });
  return out;
}

/**
 * `grupoQa` declara la pista como grupo de geometría de contrato intrínseco: los tramos miden lo que vale cada opción (C1).
 * `fueraConGuia` (Ranking de una pregunta de ordenamiento): la cifra que no cabe sale de la pista con una guía en vez de
 * quedar solo en el título del tramo.
 */
export function TramosApilados({ tramos, etiqueta, grupoQa, fueraConGuia = false }: { tramos: readonly Tramo[]; etiqueta?: string; grupoQa: string; fueraConGuia?: boolean }) {
  const lim = acumulados(tramos);
  const n = tramos.length;
  const pista = useRef<HTMLSpanElement | null>(null);
  const { formas, cajas } = useFormasDeCifras(pista, tramos.map((t) => t.cifra ?? "").join("|"), lim, tramos.map((t) => t.siCabe === true));
  // Claves únicas aunque dos tramos repitan su opción (un resultado de cruce leído como reparto, en la galería):
  // la segunda aparición lleva su posición.
  const vistas = new Set<string>();
  const claves = tramos.map((t, k) => {
    const c = vistas.has(t.clave) ? `${t.clave}~${k}` : t.clave;
    vistas.add(c);
    return c;
  });
  const lados = fueraConGuia ? ladosFuera(tramos.map((t, k) => !!t.cifra && lim[k].hasta > lim[k].desde && formas.get(k) === "fuera"), cajas) : tramos.map(() => null);
  return (
    <span
      ref={pista}
      className={`tb-escala-pista is-apilada tb-tramos${fueraConGuia ? " con-guias" : ""}`}
      data-guia-abajo={lados.includes("abajo") ? "si" : undefined}
      data-guia-arriba={lados.includes("arriba") ? "si" : undefined}
      role={etiqueta ? "img" : undefined} aria-label={etiqueta} aria-hidden={etiqueta ? undefined : true}
      data-qa-geometry-group={grupoQa}
      data-qa-geometry-contract="intrinsic"
    >
      {tramos.map((t, k) => (
        // Miembros del grupo de geometría: las capas (una por opción). El filo, la cifra y las zonas de puntero son
        // capas de dibujo sin contenido propio y no cuentan como miembros.
        <span key={`capa-${claves[k]}`} className="tb-tramo-capa" style={{ ...t.estilo, zIndex: n - k }} aria-hidden="true" data-qa-geometry-member="" data-opcion={claves[k]}>
          <RellenoAnimado proporcion={lim[k].hasta} className="tb-tramo-relleno" />
        </span>
      ))}
      {tramos.map((t, k) =>
        k > 0 ? (
          <span
            key={`filo-${claves[k]}`}
            className="tb-tramo-filo"
            data-visible={lim[k].hasta - lim[k].desde > 0 && lim[k].desde > 0 ? "si" : "no"}
            style={{ transform: `translateX(${(lim[k].desde * 100).toFixed(3)}%)` }}
            aria-hidden="true"
          />
        ) : null,
      )}
      {tramos.map((t, k) => {
        const forma = formas.get(k) ?? "larga";
        const corta = t.cifra ? cifraPegada(t.cifra) : null;
        return (
          <span
            key={`cifra-${claves[k]}`}
            className={`tb-tramo-cifra${t.claro ? " is-claro" : ""}`}
            data-visible={t.cifra && (forma !== "fuera" || lados[k]) ? "si" : "no"}
            data-forma={forma === "corta" ? "corta" : "larga"}
            data-guia={lados[k] ?? undefined}
            style={{ ...t.estilo, ...desplazar((lim[k].desde + lim[k].hasta) / 2) }}
            aria-hidden="true"
          >
            {t.cifra ? <span className="tb-tramo-cifra-txt is-larga">{t.cifra}</span> : null}
            {/* La forma pegada, medida para el tramo que no la admite con el espacio; solo se ve cuando la elige. */}
            {corta && corta !== t.cifra ? <span className="tb-tramo-cifra-txt is-corta">{corta}</span> : null}
          </span>
        );
      })}
      <span className="tb-tramos-tacto" aria-hidden="true">
        {tramos.map((t, k) =>
          lim[k].hasta > lim[k].desde ? (
            <span
              key={`tacto-${claves[k]}`}
              className={t.atenuado ? "is-atenuado" : undefined}
              title={t.marca ? undefined : (t.titulo ?? undefined)}
              style={{ flexBasis: `${((lim[k].hasta - lim[k].desde) * 100).toFixed(3)}%` }}
              {...t.marca}
            />
          ) : null,
        )}
      </span>
    </span>
  );
}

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
  /** Cifra escrita dentro del tramo, o null si el tramo es angosto. */
  cifra: string | null;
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
function useCifrasQueNoCaben(pista: RefObject<HTMLSpanElement | null>, textoDeCifras: string, lim: readonly { desde: number; hasta: number }[]): ReadonlySet<number> {
  const [fuera, setFuera] = useState<ReadonlySet<number>>(() => new Set());
  // Los tramos del último pintado: el observador mide siempre contra ellos.
  const ultimos = useRef(lim);
  ultimos.current = lim;
  const firma = lim.map((l) => `${l.desde}:${l.hasta}`).join(",");
  useLayoutEffect(() => {
    const el = pista.current;
    if (!el) return undefined;
    const medir = () => {
      const w = el.offsetWidth;
      const textos = [...el.querySelectorAll<HTMLElement>(":scope > .tb-tramo-cifra")].map((c) => c.querySelector<HTMLElement>(".tb-tramo-cifra-txt")?.offsetWidth ?? 0);
      const nuevo = new Set<number>();
      ultimos.current.forEach((l, k) => {
        // Con la pista medida, un tramo sin ancho (su opción quedó fuera de la pista) no lleva cifra: se apilaría con
        // las de sus vecinos en el borde.
        const tramo = w * (l.hasta - l.desde);
        if ((w > 0 && tramo <= 0) || !cifraCabeEnTramo(tramo, textos[k] ?? 0)) nuevo.add(k);
      });
      setFuera((antes) => (antes.size === nuevo.size && [...nuevo].every((k) => antes.has(k)) ? antes : nuevo));
    };
    medir();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    el.querySelectorAll(":scope > .tb-tramo-cifra > .tb-tramo-cifra-txt").forEach((t) => ro.observe(t));
    return () => ro.disconnect();
  }, [pista, firma, textoDeCifras]);
  return fuera;
}

const desplazar = (x: number) => ({ transform: `translateX(${((x - 0.5) * 100).toFixed(3)}%)` });

/** `grupoQa` declara la pista como grupo de geometría de contrato intrínseco: los tramos miden lo que vale cada opción (C1). */
export function TramosApilados({ tramos, etiqueta, grupoQa }: { tramos: readonly Tramo[]; etiqueta?: string; grupoQa: string }) {
  const lim = acumulados(tramos);
  const n = tramos.length;
  const pista = useRef<HTMLSpanElement | null>(null);
  const fuera = useCifrasQueNoCaben(pista, tramos.map((t) => t.cifra ?? "").join("|"), lim);
  // Claves únicas aunque dos tramos repitan su opción (un resultado de cruce leído como reparto, en la galería):
  // la segunda aparición lleva su posición.
  const vistas = new Set<string>();
  const claves = tramos.map((t, k) => {
    const c = vistas.has(t.clave) ? `${t.clave}~${k}` : t.clave;
    vistas.add(c);
    return c;
  });
  return (
    <span
      ref={pista}
      className="tb-escala-pista is-apilada tb-tramos"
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
      {tramos.map((t, k) => (
        <span
          key={`cifra-${claves[k]}`}
          className={`tb-tramo-cifra${t.claro ? " is-claro" : ""}`}
          data-visible={t.cifra && !fuera.has(k) ? "si" : "no"}
          style={{ ...t.estilo, ...desplazar((lim[k].desde + lim[k].hasta) / 2) }}
          aria-hidden="true"
        >
          {t.cifra ? <span className="tb-tramo-cifra-txt">{t.cifra}</span> : null}
        </span>
      ))}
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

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

import type { CSSProperties } from "react";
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

const desplazar = (x: number) => ({ transform: `translateX(${((x - 0.5) * 100).toFixed(3)}%)` });

/** `grupoQa` declara la pista como grupo de geometría de contrato intrínseco: los tramos miden lo que vale cada opción (C1). */
export function TramosApilados({ tramos, etiqueta, grupoQa }: { tramos: readonly Tramo[]; etiqueta?: string; grupoQa: string }) {
  const lim = acumulados(tramos);
  const n = tramos.length;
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
      className="tb-escala-pista is-apilada tb-tramos"
      role={etiqueta ? "img" : undefined} aria-label={etiqueta} aria-hidden={etiqueta ? undefined : true}
      data-qa-geometry-group={grupoQa}
      data-qa-geometry-contract="intrinsic"
    >
      {tramos.map((t, k) => (
        // Miembros del grupo de geometría: las capas (una por opción). El filo, la cifra y las zonas de puntero son
        // capas de dibujo sin contenido propio y no cuentan como miembros.
        <span key={`capa-${claves[k]}`} className="tb-tramo-capa" style={{ ...t.estilo, zIndex: n - k }} aria-hidden="true" data-qa-geometry-member="">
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
          data-visible={t.cifra ? "si" : "no"}
          style={{ ...t.estilo, ...desplazar((lim[k].desde + lim[k].hasta) / 2) }}
          aria-hidden="true"
        >
          {t.cifra}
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

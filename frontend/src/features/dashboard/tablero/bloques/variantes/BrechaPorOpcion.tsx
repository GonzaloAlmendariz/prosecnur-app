/**
 * Brecha por opción (variante `brecha` del cruce, `modelo/varianteDeBloque.ts`): una fila por opción, un punto por grupo
 * sobre una escala de 0 a 100 % y la línea que une el menor con el mayor. Con dos grupos es el dumbbell de siempre; hasta
 * cuatro, la línea va del extremo menor al mayor. La cifra de cada grupo va junto a su punto en el detalle y en la tabla
 * equivalente; en la fila se escribe la del menor y la del mayor. Una celda sin cifra no lleva punto. No calcula nada:
 * la distancia es geometría del dibujo.
 */

import { useRef, type CSSProperties } from "react";
import { useBarrasEnLaCelda } from "../BarrasEnLaCelda";
import type { ContextoDeBloque } from "../../modelo/contratoVista";
import { formatoPorcentaje } from "../../modelo/formato";
import type { Celda, Resultado } from "../../modelo/tipos";
import { atenuada } from "../detalleDelBloque";
import { opcionesDe, type Segmento } from "../indicador";
import type { Interaccion } from "../Cruce";
import "../variantes.css";

type Props = {
  r: Resultado;
  contexto: ContextoDeBloque;
  i: Interaccion;
  segmentos: readonly Segmento[];
  /** Tono de cada grupo: el mismo de la leyenda del cruce. */
  tono: (codigo: string, j: number) => CSSProperties;
  categoria: (codigo: string | null) => Interaccion["resaltado"];
};

const publicada = (c: Celda | undefined): c is Celda & { valor: number } => !!c && c.estado === "publicable" && c.valor !== null;

export function BrechaPorOpcion({ r, contexto, i: ia, segmentos, tono, categoria }: Props) {
  // En una celda de filas fijas, las opciones que no caben salen enteras y el cuerpo dice "y N más" (`BarrasEnLaCelda.ts`).
  const lista = useRef<HTMLOListElement | null>(null);
  useBarrasEnLaCelda(lista, contexto.modo !== "lamina");
  return (
    <ol ref={lista} className="tb-brecha-op" data-qa-geometry-group="cruce-brecha" data-qa-geometry-contract="intrinsic">
      {opcionesDe(r).map((o) => {
        const puntos = segmentos
          .map((s, j) => ({ s, j, c: r.celdas.find((x) => x.codigo === o.codigo && x.segmento_codigo === s.codigo) }))
          .filter((p): p is { s: Segmento; j: number; c: Celda & { valor: number } } => publicada(p.c));
        const valores = puntos.map((p) => Math.min(1, Math.max(0, p.c.valor)));
        const lo = valores.length ? Math.min(...valores) : 0;
        const hi = valores.length ? Math.max(...valores) : 0;
        return (
          <li key={`${o.codigo ?? "x"}-${o.etiqueta}`} className={`tb-brecha-op-fila${atenuada(ia.resaltado, ia.variable, o.codigo) ? " is-atenuado" : ""}`} data-ancla={o.codigo ?? undefined}>
            <span className="tb-agrupada-rot" title={o.etiqueta || undefined}>{o.etiqueta}</span>
            <span className="tb-brecha-op-pista" aria-hidden="true">
              {valores.length > 1 ? <i className="tb-brecha-op-linea" style={{ left: `${(lo * 100).toFixed(2)}%`, width: `${((hi - lo) * 100).toFixed(2)}%` }} /> : null}
              {puntos.map((p) => (
                <span
                  key={p.s.codigo}
                  className={`tb-brecha-op-punto${atenuada(ia.resaltado, ia.segmento, p.s.codigo) ? " is-atenuado" : ""}`}
                  style={{ ...tono(p.s.codigo, p.j), left: `${(Math.min(1, Math.max(0, p.c.valor)) * 100).toFixed(2)}%` } as CSSProperties}
                  {...ia.marca({ celda: { ...p.c, etiqueta: `${o.etiqueta}, ${p.s.etiqueta}` }, resultado: r, categoria: categoria(o.codigo) }, false)}
                />
              ))}
            </span>
            <span className="tb-brecha-op-cifras">{valores.length ? (valores.length > 1 ? `${formatoPorcentaje(lo, 0)} a ${formatoPorcentaje(hi, 0)}` : formatoPorcentaje(lo, 0)) : ""}</span>
          </li>
        );
      })}
    </ol>
  );
}

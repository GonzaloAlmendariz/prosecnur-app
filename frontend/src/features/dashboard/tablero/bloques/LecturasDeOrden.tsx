/**
 * Las otras lecturas del bloque Ranking (`RankingDeOrden.tsx`), las mismas de la lámina de Gráficos (`estilo` en
 * `lamina_ranking.R`), elegidas con `aspecto.lectura_orden`:
 * - "Lugar en el eje" (`eje`): un eje de lugares (1.er a la izquierda) con un punto por opción en su posición promedio,
 *   o en su posición mediana sobre la banda del primer al tercer cuartil (`aspecto.centro`); al lado, "En primer lugar".
 * - "Mapa de lugares" (`mapa`): una celda por lugar, más oscura cuanta más gente la puso ahí, con su %; la columna de la
 *   derecha es la de "Lugares de cada opción".
 * - "Preferencia por pares" (`pares`): una celda por cada otra opción con el % que puso la de la fila antes; la columna
 *   dice a cuántas les gana.
 *
 * No calcula cifras: lee las celdas, la mediana, los cuartiles y los pares que publicó R (`dashboard_tablero_orden.R`),
 * con el mínimo de casos ya aplicado. Una cifra que no se publica deja su celda vacía.
 */

import type { CSSProperties } from "react";
import { formatoDecimal, formatoPorcentaje } from "../modelo/formato";
import type { ObjetoLibre, OpcionDeOrden, ParDeOrden, Resultado } from "../modelo/tipos";
import { TONOS_SECUENCIA } from "./partes";
import { CeldaDeColumna, celdasDeOpcion, lugarOrdinal, rotuloDeColumna, SIN_UBICAR, valorDeColumna } from "./RankingDeOrden";
import type { ColumnaDeOrden, FilaProps } from "./RankingDeOrden";

export const LECTURAS_DE_ORDEN = ["lugares", "eje", "mapa", "pares"] as const;
export type LecturaDeOrden = (typeof LECTURAS_DE_ORDEN)[number];

export function lecturaDeOrden(aspecto: ObjetoLibre): LecturaDeOrden {
  return LECTURAS_DE_ORDEN.find((l) => l === aspecto.lectura_orden) ?? "lugares";
}

/** Encabezado de la columna de la derecha en cada lectura, como `espec$columna$encabezado` de la lámina. */
export function columnaDeLectura(lectura: LecturaDeOrden, columna: ColumnaDeOrden): string {
  if (lectura === "eje") return "En primer lugar";
  if (lectura === "pares") return "Gana a";
  return rotuloDeColumna(columna);
}

/** La nota del pie que la lámina suma en el eje y en los pares. */
export function notaDeLectura(lectura: LecturaDeOrden, columna: ColumnaDeOrden, completo: boolean): string | null {
  const entre = completo ? "" : " entre quienes la ubicaron";
  if (lectura === "pares") return "Cada celda: % que puso la opción de la fila antes que la de la columna";
  if (lectura !== "eje") return null;
  const mediana = columna.tipo === "posicion" && columna.centro === "mediana";
  if (mediana) return `Punto: posición mediana${entre}. Banda: del primer al tercer cuartil`;
  return entre ? `Posición promedio${entre}` : null;
}

/** Tono de una celda del mapa o de los pares: del más claro de la secuencia (0) al más oscuro (`v` igual a `tope`). */
function tonoDeCelda(v: number, tope: number): { estilo: CSSProperties; claro: boolean } {
  const paso = Math.max(0, Math.min(5, Math.round((5 * v) / Math.max(tope, 1e-9))));
  return {
    estilo: { "--tb-tono": TONOS_SECUENCIA[paso] } as CSSProperties,
    claro: paso <= 2,
  };
}

/** Lugar de un valor en el eje, de 0 (1.er lugar) a 1 (el último). */
function enEje(v: number, lugares: number): number {
  return lugares <= 1 ? 0 : Math.max(0, Math.min(1, (v - 1) / (lugares - 1)));
}

type CabeceraProps = {
  lectura: LecturaDeOrden;
  r: Resultado;
  lugares: number;
  rotulo: string;
  realzadas: number;
};

/**
 * Un lugar del encabezado: el número y su terminación ("1" y ".er") por separado, para que un encabezado angosto con
 * muchos lugares deje solo el número (`rankingDeOrden.css`, consulta del contenedor) en vez de partirlo letra por letra.
 */
function MarcaDeLugar({ n }: { n: number }) {
  return (
    <>
      {n}
      <span className="tb-orden-sufijo">{lugarOrdinal(n).slice(String(n).length)}</span>
    </>
  );
}

/** Con muchos lugares y poco ancho quedan los impares, el primero y el último: los pares son los que se callan. */
function esMenor(n: number, lugares: number): boolean {
  return lugares >= 8 && n % 2 === 0 && n !== lugares;
}

/** Fila de encabezados alineada con las filas: los lugares del eje, las columnas del mapa o los puestos de los pares. */
export function CabeceraDeLectura({ lectura, r, lugares, rotulo, realzadas }: CabeceraProps) {
  const opciones = r.orden?.opciones ?? [];
  let marcas: JSX.Element;
  if (lectura === "eje") {
    marcas = (
      <span className="tb-orden-ejes is-eje" data-lugares={lugares >= 8 ? "largo" : undefined}>
        {Array.from({ length: lugares }, (_, i) => (
          <span key={i} style={{ "--x": enEje(i + 1, lugares) } as CSSProperties} data-menor={esMenor(i + 1, lugares) ? "si" : undefined}>
            <MarcaDeLugar n={i + 1} />
          </span>
        ))}
      </span>
    );
  } else if (lectura === "mapa") {
    const celdas = opciones[0] ? celdasDeOpcion(r, opciones[0].codigo) : [];
    marcas = (
      <span className="tb-orden-ejes is-celdas" data-lugares={lugares >= 8 ? "largo" : undefined} style={{ "--m": celdas.length } as CSSProperties}>
        {celdas.map((c) => (
          <span
            key={c.segmento_codigo ?? "x"}
            title={c.segmento_etiqueta ?? undefined}
            data-menor={c.segmento_codigo !== SIN_UBICAR && esMenor(Number(c.segmento_codigo), lugares) ? "si" : undefined}
          >
            {c.segmento_codigo === SIN_UBICAR ? (c.segmento_etiqueta ?? "") : <MarcaDeLugar n={Number(c.segmento_codigo)} />}
          </span>
        ))}
      </span>
    );
  } else {
    marcas = (
      <span className="tb-orden-ejes is-celdas is-puestos" style={{ "--m": opciones.length } as CSSProperties}>
        {opciones.map((o, i) => (
          <span key={o.codigo} title={o.etiqueta}>
            <i className={i < realzadas ? "is-top" : undefined}>{o.puesto}</i>
          </span>
        ))}
      </span>
    );
  }
  return (
    <li className="tb-orden-cabfila" aria-hidden="true">
      <span />
      <span className="tb-orden-cabrot" />
      {marcas}
      <b className="tb-orden-col tb-orden-cabcol">{rotulo}</b>
    </li>
  );
}

function claseDeFila(realzada: FilaProps["realzada"]): string {
  return `tb-orden-fila${realzada ? " is-top" : ""}`;
}

function Inicio({ opcion }: { opcion: OpcionDeOrden }) {
  return (
    <>
      <span className="tb-rank" aria-hidden="true">
        {opcion.puesto}
      </span>
      <span className="tb-orden-rot" title={opcion.etiqueta}>
        {opcion.etiqueta}
      </span>
    </>
  );
}

/** Una opción en el eje de lugares: el punto en su posición y, con la mediana, la banda del primer al tercer cuartil. */
export function FilaDeEje({ opcion, realzada, r, lugares, columna }: FilaProps) {
  const mediana = columna.tipo === "posicion" && columna.centro === "mediana";
  const v = mediana ? opcion.mediana : opcion.promedio;
  const celdas = celdasDeOpcion(r, opcion.codigo);
  const primero = celdas.find((c) => c.segmento_codigo === "1");
  const enPrimero = primero && primero.estado === "publicable" && primero.valor !== null ? formatoPorcentaje(Math.min(1, primero.valor), 0) : "";
  const cifra = v === null ? "" : mediana ? lugarOrdinal(Math.round(v)) : formatoDecimal(v, 1);
  const x = v === null ? null : enEje(v, lugares);
  const banda = mediana && opcion.q1 !== null && opcion.q3 !== null ? [enEje(opcion.q1, lugares), enEje(opcion.q3, lugares)] : null;
  // La cifra va a la derecha del punto, o de la banda con la mediana; cerca del último lugar, a la izquierda.
  const desde = banda ? banda[0] : (x ?? 0);
  const hasta = banda ? banda[1] : (x ?? 0);
  const lado = hasta > 0.8 && desde > 0.15 ? "izquierda" : "derecha";
  const ancla = lado === "derecha" ? hasta : desde;
  const leida =
    v === null
      ? `${opcion.puesto}. ${opcion.etiqueta}: sin cifra`
      : `${opcion.puesto}. ${opcion.etiqueta}: ${mediana ? "posición mediana" : "posición promedio"} ${cifra}`;
  return (
    <li className={claseDeFila(realzada)} data-top={realzada ?? undefined} data-ancla={opcion.codigo}>
      <Inicio opcion={opcion} />
      <span className="tb-orden-pista tb-orden-eje" role="img" aria-label={leida}>
        {Array.from({ length: lugares }, (_, i) => (
          <i key={i} className="tb-orden-guia" style={{ "--x": enEje(i + 1, lugares) } as CSSProperties} />
        ))}
        <i className="tb-orden-linea" />
        {banda ? <i className="tb-orden-banda" style={{ "--x0": banda[0], "--x1": banda[1] } as CSSProperties} /> : null}
        {x !== null ? <span className="tb-orden-punto" style={{ "--x": x } as CSSProperties} title={leida} /> : null}
        {x !== null ? <b className="tb-orden-cifra" data-lado={lado} style={{ "--x": ancla, "--xp": x } as CSSProperties}>{cifra}</b> : <span className="tb-orden-sin">Sin cifra</span>}
      </span>
      <CeldaDeColumna texto={enPrimero} />
    </li>
  );
}

/** Una opción en el mapa de lugares: una celda por lugar teñida según su %; "No la ubicó" en gris al final. */
export function FilaDeMapa({ opcion, realzada, r, lugares, columna, decimales, marca }: FilaProps) {
  const celdas = celdasDeOpcion(r, opcion.codigo);
  const tope = Math.max(
    1e-9,
    ...r.celdas.filter((c) => c.segmento_codigo !== SIN_UBICAR && c.estado === "publicable" && c.valor !== null).map((c) => c.valor ?? 0),
  );
  return (
    <li className={claseDeFila(realzada)} data-top={realzada ?? undefined} data-ancla={opcion.codigo}>
      <Inicio opcion={opcion} />
      <span className="tb-orden-pista tb-orden-celdas" style={{ "--m": celdas.length } as CSSProperties}>
        {celdas.map((c) => {
          const ok = c.estado === "publicable" && c.valor !== null;
          const v = ok ? Math.min(1, c.valor ?? 0) : 0;
          const sin = c.segmento_codigo === SIN_UBICAR;
          const tono = sin
            ? {
                estilo: { "--tb-tono": "var(--tb-orden-sin)" } as CSSProperties,
                claro: true,
              }
            : tonoDeCelda(v, tope);
          return (
            <span
              key={c.segmento_codigo ?? "x"}
              className={`tb-orden-celda${ok ? "" : " is-vacia"}${tono.claro ? " is-claro" : ""}`}
              style={ok ? tono.estilo : undefined}
              title={`${opcion.etiqueta}, ${c.segmento_etiqueta ?? ""}: ${ok ? formatoPorcentaje(v) : "sin cifra"}`}
              {...(ok ? marca({ celda: c, resultado: r, categoria: null }, false) : {})}
            >
              {ok ? <b>{formatoDecimal(v * 100, 0)}</b> : null}
            </span>
          );
        })}
      </span>
      <CeldaDeColumna texto={valorDeColumna(columna, opcion, celdas, decimales)} />
    </li>
  );
}

/** Una opción contra cada otra: el % que la puso antes; la diagonal queda vacía. */
export function FilaDePares({ opcion, realzada, r }: FilaProps) {
  const opciones = r.orden?.opciones ?? [];
  const pares = r.orden?.pares ?? [];
  const par = (b: string): ParDeOrden | undefined => pares.find((p) => p.fila === opcion.codigo && p.columna === b);
  const k = opciones.length;
  return (
    <li className={claseDeFila(realzada)} data-top={realzada ?? undefined} data-ancla={opcion.codigo}>
      <Inicio opcion={opcion} />
      <span className="tb-orden-pista tb-orden-celdas" style={{ "--m": k } as CSSProperties}>
        {opciones.map((o) => {
          if (o.codigo === opcion.codigo) return <span key={o.codigo} className="tb-orden-celda is-diagonal" aria-hidden="true" />;
          const p = par(o.codigo);
          const ok = !!p && p.estado === "publicable" && p.valor !== null;
          const v = ok ? (p?.valor ?? 0) : 0;
          const tono = tonoDeCelda(v, 1);
          return (
            <span
              key={o.codigo}
              className={`tb-orden-celda${ok ? "" : " is-vacia"}${tono.claro ? " is-claro" : ""}`}
              style={ok ? tono.estilo : undefined}
              title={ok ? `${formatoPorcentaje(v)} puso "${opcion.etiqueta}" antes que "${o.etiqueta}"` : "Sin cifra"}
            >
              {ok ? <b>{formatoDecimal(v * 100, 0)}</b> : null}
            </span>
          );
        })}
      </span>
      <CeldaDeColumna texto={opcion.gana === null ? null : `${opcion.gana} de ${k - 1}`} />
    </li>
  );
}

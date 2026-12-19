/**
 * Ranking de una pregunta de ordenamiento (medida `orden`, `dashboard_tablero_orden.R`), con la forma de la lámina de
 * Gráficos (`lamina_ranking.R`, "Lugares de cada opción"): una fila por opción en el orden del ranking, con su puesto,
 * su rótulo, una barra apilada al 100 % con el reparto de sus lugares ("No la ubicó" al final, en un ordenamiento
 * parcial) y una columna a la derecha:
 * - "Posición promedio" (o "Posición mediana", `aspecto.centro`) cuando cada persona ordenó todas las opciones;
 * - "Entre los N primeros" cuando el ordenamiento es parcial, o cuando el analista la elige (`aspecto.columna_orden`,
 *   `aspecto.primeros_orden`): la suma de los N primeros lugares, de las cifras de R.
 *
 * Una cifra que no cabe en su tramo sale fuera con una guía (`TramosApilados`, `fueraConGuia`), como en la lámina.
 *
 * Las otras lecturas de la lámina (`estilo`), con `aspecto.lectura_orden` (`LecturasDeOrden.tsx`): "Lugar en el eje"
 * (`eje`), "Mapa de lugares" (`mapa`) y "Preferencia por pares" (`pares`). El realce es el mismo en todas.
 * No calcula cifras nuevas: suma lo que R publicó y lee el promedio o la mediana que R escribió (vacíos cuando una celda
 * de la fila no se publica).
 */

import { useRef, type CSSProperties, type RefObject } from "react";
import type { BloqueProps, ContextoDeBloque } from "../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../modelo/formato";
import type { Bloque, Celda, ObjetoLibre, OpcionDeOrden, Resultado } from "../modelo/tipos";
import { BloqueMarco, enteroDelAspecto, segunCarga } from "./BloqueMarco";
import { causaCortaDeFila, causaDelResultado, leyendaDeFilasSinCifra, situacionDelResultado, textoDeBase, tituloSinCifra } from "./causas";
import { EstadoSinCifra, EstadoVacio, LeyendaDeEstados } from "./estados";
import { TONOS_SECUENCIA, tonoOrdinal } from "./partes";
import { cifraConPorcentaje, TramosApilados } from "./TramosApilados";
import { useDetalleDelBloque } from "./detalleDelBloque";
import { useAjusteDeOrden } from "./ajusteDeOrden";
import { useBarrasEnLaCelda } from "./BarrasEnLaCelda";
import { CabeceraDeLectura, columnaDeLectura, FilaDeEje, FilaDeMapa, FilaDePares, lecturaDeOrden, notaDeLectura } from "./LecturasDeOrden";
import "./rankingDeOrden.css";

/** Segmento de "No la ubicó" (`TABLERO_ORDEN_SIN_UBICAR`). */
export const SIN_UBICAR = "sin";
/** Desde este porcentaje la cifra va dentro del tramo sin medir (el mismo corte que la Escala). */
const ANCHO_CON_CIFRA = 7;

/** Cómo se distinguen las primeras opciones, como `realce` en la lámina (`lamina_ranking.R`): las demás no cambian. */
export const REALCES = ["insignias", "coral", "llave", "contorno", "banda", "filete", "ninguno"] as const;
export type Realce = (typeof REALCES)[number];

/** Realce del bloque y cuántas opciones realza; sin realce si realzaría todas (no hay "demás"). */
export function realceDeOrden(aspecto: ObjetoLibre, opciones: number): { tipo: Realce; n: number } {
  const pedido = REALCES.find((r) => r === aspecto.realce) ?? "insignias";
  const n = enteroDelAspecto(aspecto, "realce_n", 3, 1, 10);
  return pedido === "ninguno" || n >= opciones ? { tipo: "ninguno", n: 0 } : { tipo: pedido, n };
}

export type ColumnaDeOrden = { tipo: "posicion"; centro: "promedio" | "mediana" } | { tipo: "primeros"; n: number };

/**
 * La columna de la derecha según el aspecto y el ordenamiento, como `cifra_derecha` en la lámina: de partida, la
 * posición en un ordenamiento completo y "Entre los N primeros" (N = los lugares) en uno parcial.
 */
export function columnaDeOrden(aspecto: ObjetoLibre, lugares: number, completo: boolean): ColumnaDeOrden {
  const pedida = aspecto.columna_orden;
  const centro = aspecto.centro === "mediana" ? "mediana" : "promedio";
  const tope = Math.max(1, lugares);
  if (pedida === "primeros") return { tipo: "primeros", n: enteroDelAspecto(aspecto, "primeros_orden", Math.min(3, tope), 1, tope) };
  if (pedida === "posicion" || completo) return { tipo: "posicion", centro };
  return { tipo: "primeros", n: tope };
}

/** "Entre los tres primeros", "En primer lugar", "Posición promedio". */
export function rotuloDeColumna(c: ColumnaDeOrden): string {
  if (c.tipo === "posicion") return c.centro === "mediana" ? "Posición mediana" : "Posición promedio";
  return c.n === 1 ? "En primer lugar" : `Entre los ${NUMEROS[c.n] ?? c.n} primeros`;  // en letras, como en la lámina
}

/** Lugar en ordinal abreviado: "1.er", "2.º", "3.er". */
export function lugarOrdinal(n: number): string {
  return `${n}.${n === 1 || n === 3 ? "er" : "º"}`;
}

/** Celdas de una opción en el orden de sus lugares, con "No la ubicó" al final. */
export function celdasDeOpcion(r: Resultado, codigo: string): Celda[] {
  const peso = (c: Celda) => (c.segmento_codigo === SIN_UBICAR ? Number.MAX_SAFE_INTEGER : Number(c.segmento_codigo ?? 0));
  return r.celdas.filter((c) => c.codigo === codigo).sort((a, b) => peso(a) - peso(b));
}

/** Suma de los N primeros lugares de la fila; `null` si uno de ellos no se publica. */
export function sumaDePrimeros(celdas: readonly Celda[], n: number): number | null {
  let suma = 0;
  for (const c of celdas) {
    const lugar = Number(c.segmento_codigo);
    if (!Number.isFinite(lugar) || lugar < 1 || lugar > n) continue;
    if (c.estado !== "publicable" || c.valor === null) return null;
    suma += c.valor;
  }
  return suma;
}

/** Texto de la columna de la derecha de una opción; vacío si su cifra no se publica. */
export function valorDeColumna(c: ColumnaDeOrden, opcion: OpcionDeOrden, celdas: readonly Celda[], decimales: number): string {
  if (c.tipo === "primeros") {
    const v = sumaDePrimeros(celdas, c.n);
    return v === null ? "" : formatoPorcentaje(Math.min(1, v), decimales);
  }
  if (c.centro === "mediana") return opcion.mediana === null ? "" : lugarOrdinal(Math.round(opcion.mediana));
  return opcion.promedio === null ? "" : formatoDecimal(opcion.promedio, 1);
}

/** Celda de la columna derecha: sin cifra publicada (una celda suprimida la despejaría) lo dice, en vez de quedar en blanco. */
export function CeldaDeColumna({ texto }: { texto: string | null }) {
  if (texto === null || texto === "") return <b className="tb-orden-col is-sin">Sin cifra</b>;
  return <b className="tb-orden-col">{texto}</b>;
}

/** Tono de un lugar: el primero, el más oscuro; "No la ubicó", el gris de lo que no tiene cifra. */
function tonoDeLugar(c: Celda, lugares: number): { estilo: CSSProperties; claro: boolean } {
  if (c.segmento_codigo === SIN_UBICAR) return { estilo: { "--tb-tono": "var(--tb-orden-sin)" } as CSSProperties, claro: true };
  const i = Number(c.segmento_codigo) - 1;
  const tono = tonoOrdinal(Math.max(0, lugares - 1 - i), lugares);
  return { estilo: { "--tb-tono": TONOS_SECUENCIA[tono] } as CSSProperties, claro: tono <= 2 };
}

function textoAccesible(opcion: OpcionDeOrden, celdas: readonly Celda[]): string {
  const partes = celdas.filter((c) => c.estado === "publicable" && c.valor !== null).map((c) => `${c.segmento_etiqueta ?? ""} ${formatoPorcentaje(c.valor ?? 0, 0)}`);
  return `${opcion.puesto}. ${opcion.etiqueta}: ${partes.join(", ")}`;
}

export type FilaProps = {
  opcion: OpcionDeOrden;
  /** Posición de la fila entre las realzadas: `null` si no lo está; `ultima` cierra el grupo (filete, llave, banda). */
  realzada: "primera" | "media" | "ultima" | "sola" | null;
  r: Resultado;
  lugares: number;
  columna: ColumnaDeOrden;
  decimales: number;
  contexto: ContextoDeBloque;
  conteos: boolean;
  marca: ReturnType<typeof useDetalleDelBloque>["props"];
};

function FilaDeOrden({ opcion, realzada, r, lugares, columna, decimales, contexto, conteos, marca }: FilaProps) {
  const celdas = celdasDeOpcion(r, opcion.codigo);
  return (
    <li className={`tb-orden-fila${realzada ? " is-top" : ""}`} data-top={realzada ?? undefined} data-ancla={opcion.codigo}>
      <span className="tb-rank" aria-hidden="true">{opcion.puesto}</span>
      <span className="tb-orden-rot" title={opcion.etiqueta}>{opcion.etiqueta}</span>
      {conteos ? (
        <span className="tb-escala-pista is-conteo" data-qa-geometry-group="orden-conteos" data-qa-geometry-contract="intrinsic">
          {celdas.map((c) => (
            <span key={c.segmento_codigo ?? "x"} className="tb-escala-conteo" style={tonoDeLugar(c, lugares).estilo} title={c.segmento_etiqueta ?? undefined}>
              <i aria-hidden="true" />
              {c.estado === "base_insuficiente" ? formatoEntero(c.n) : causaCortaDeFila(c, r, contexto.minimo)}
              <span className="tb-solo-lector">{` ${c.segmento_etiqueta ?? ""}`}</span>
            </span>
          ))}
        </span>
      ) : (
        <TramosApilados
          grupoQa="orden-tramos"
          fueraConGuia
          etiqueta={textoAccesible(opcion, celdas)}
          tramos={celdas.map((c) => {
            const v = c.estado === "publicable" && c.valor !== null && c.valor > 0 ? Math.min(1, c.valor) : 0;
            const tono = tonoDeLugar(c, lugares);
            return {
              clave: c.segmento_codigo ?? "x",
              proporcion: v,
              cifra: v > 0 ? cifraConPorcentaje(formatoDecimal(v * 100, 0)) : null,
              siCabe: v * 100 < ANCHO_CON_CIFRA,
              claro: tono.claro,
              estilo: tono.estilo,
              titulo: v > 0 ? `${opcion.etiqueta}, ${c.segmento_etiqueta ?? ""}: ${formatoPorcentaje(v)}` : null,
              marca: marca({ celda: c, resultado: r, categoria: null }, false),
            };
          })}
        />
      )}
      {conteos ? <b className="tb-orden-col" /> : <CeldaDeColumna texto={valorDeColumna(columna, opcion, celdas, decimales)} />}
    </li>
  );
}

/**
 * En su celda las opciones que no caben salen enteras, desde abajo, con "y N más: ..." (como las barras). Va en un
 * componente propio que se monta con la lista: en el bloque la lista llega con las cifras y el efecto montado antes no la veía.
 */
function OpcionesEnLaCelda({ lista, activo }: { lista: RefObject<HTMLOListElement | null>; activo: boolean }) {
  useBarrasEnLaCelda(lista, activo);
  return null;
}

/** Lugares de la leyenda, en orden, con su tono. */
function Leyenda({ r, lugares }: { r: Resultado; lugares: number }) {
  const primera = r.orden?.opciones[0];
  const celdas = primera ? celdasDeOpcion(r, primera.codigo) : [];
  return (
    <ul className="tb-escala-ley tb-orden-ley" aria-hidden="true">
      {celdas.map((c) => (
        <li key={c.segmento_codigo ?? "x"}>
          <i style={tonoDeLugar(c, lugares).estilo} />
          {c.segmento_etiqueta}
        </li>
      ))}
    </ul>
  );
}

const NUMEROS: Record<number, string> = { 1: "uno", 2: "dos", 3: "tres", 4: "cuatro", 5: "cinco", 6: "seis", 7: "siete", 8: "ocho", 9: "nueve", 10: "diez" };

export function posicionRealzada(i: number, n: number): FilaProps["realzada"] {
  if (i >= n) return null;
  if (n === 1) return "sola";
  return i === 0 ? "primera" : i === n - 1 ? "ultima" : "media";
}

function decimalesDe(bloque: Bloque): number {
  const f = bloque.aspecto.formato;
  const d = f && typeof f === "object" && !Array.isArray(f) ? (f as ObjetoLibre).decimales : undefined;
  return typeof d === "number" && d >= 0 && d <= 2 ? Math.round(d) : 0;
}

export function RankingDeOrden({ bloque, carga, contexto, alResaltar }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const situacion = situacionDelResultado(r);
  const decimales = decimalesDe(bloque);
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar, decimales);
  const orden = r?.orden;
  const lugares = orden?.lugares ?? 0;
  const columna = columnaDeOrden(bloque.aspecto, lugares, orden?.completo ?? true);
  const realce = realceDeOrden(bloque.aspecto, orden?.opciones.length ?? 0);
  const lectura = lecturaDeOrden(bloque.aspecto);
  const nota =
    lectura === "lugares" || lectura === "mapa"
      ? columna.tipo === "posicion" && orden && !orden.completo
        ? "Posición entre quienes la ubicaron"
        : null
      : notaDeLectura(lectura, columna, orden?.completo ?? true);
  const pie = r ? textoDeBase(r) : null;
  const lista = useRef<HTMLOListElement | null>(null);
  const ajuste = useAjusteDeOrden(lista, `${lectura}|${realce.tipo}|${orden?.opciones.length ?? 0}|${r?.base ?? ""}`);
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} datos={r} pie={pie} notas={[nota]} avisos={r?.avisos} flotante={detalle}>
      {segunCarga(
        carga,
        (res) => {
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          if (situacion === "sin_cifra") return <EstadoSinCifra titulo={tituloSinCifra(res)} causa={causaDelResultado(res, contexto.minimo)} />;
          const opciones = res.orden?.opciones ?? [];
          if (!opciones.length) return <EstadoVacio titulo="Sin opciones ordenadas" />;
          const conteos = situacion === "conteos";
          if (lectura !== "lugares" && !conteos) {
            const comun = { r: res, lugares, columna, decimales, contexto, conteos, marca };
            const Fila = lectura === "eje" ? FilaDeEje : lectura === "mapa" ? FilaDeMapa : FilaDePares;
            return (
              <>
                {realce.tipo === "llave" ? (
                  <div className="tb-orden-cab" aria-hidden="true">
                    <span className="tb-orden-cab-llave">{`Los ${NUMEROS[realce.n] ?? realce.n} primeros`}</span>
                  </div>
                ) : null}
                <ol ref={lista} className="tb-orden" data-realce={realce.tipo} data-lectura={lectura} data-compacto={ajuste} aria-label={`Ranking, ${formatoCasos(res.base)}`}>
                  <CabeceraDeLectura lectura={lectura} r={res} lugares={lugares} rotulo={columnaDeLectura(lectura, columna)} realzadas={realce.n} />
                  {opciones.map((o, i) => (
                    <Fila key={o.codigo} opcion={o} realzada={posicionRealzada(i, realce.n)} {...comun} />
                  ))}
                </ol>
                <LeyendaDeEstados texto={leyendaDeFilasSinCifra(res, contexto.minimo)} />
                {/* Con cada nivel del ajuste las filas cambian de alto sin que cambie el tamaño de la lista: se vuelve a medir. */}
                <OpcionesEnLaCelda key={ajuste} lista={lista} activo={contexto.modo !== "lamina"} />
              </>
            );
          }
          return (
            <>
              <Leyenda r={res} lugares={lugares} />
              <ol ref={lista} className="tb-orden" data-realce={realce.tipo} data-compacto={ajuste} aria-label={`Ranking, ${formatoCasos(res.base)}`}>
                {/* El encabezado de la columna derecha vive en la grilla: queda centrado sobre sus cifras, como en la lámina. */}
                <li className="tb-orden-cabfila" aria-hidden="true">
                  <span />
                  <span className="tb-orden-cabrot is-llave">
                    {realce.tipo === "llave" ? <span className="tb-orden-cab-llave">{`Los ${NUMEROS[realce.n] ?? realce.n} primeros`}</span> : null}
                  </span>
                  <b className="tb-orden-cabcol">{conteos ? "" : rotuloDeColumna(columna)}</b>
                </li>
                {opciones.map((o, i) => (
                  <FilaDeOrden key={o.codigo} opcion={o} realzada={posicionRealzada(i, realce.n)} r={res} lugares={lugares} columna={columna} decimales={decimales} contexto={contexto} conteos={conteos} marca={marca} />
                ))}
              </ol>
              <LeyendaDeEstados texto={leyendaDeFilasSinCifra(res, contexto.minimo)} />
                {/* Con cada nivel del ajuste las filas cambian de alto sin que cambie el tamaño de la lista: se vuelve a medir. */}
                <OpcionesEnLaCelda key={ajuste} lista={lista} activo={contexto.modo !== "lamina"} />
            </>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}

/** El bloque Ranking: con una pregunta de ordenamiento, sus lugares; con cualquier otra, las barras de mayor a menor. */
export function esRankingDeOrden(bloque: Pick<Bloque, "consulta">): boolean {
  return bloque.consulta?.medida === "orden";
}

/**
 * Líneas comparadas (tanda 6 del diseño de comparar gráficos, matriz 2.3, filas "lineas"; prototipo `dibujo-plano.js`,
 * `lineasSuperpuestas`, captura `01-hoja-lineas`). Las cifras de cada grupo son las del mismo gráfico pedido con el
 * filtro del grupo (consulta F).
 *
 * - **Superpuestas** (una serie, hasta 5 grupos): arriba el plano con una línea por grupo, en su color y con su forma,
 *   y la del Total punteada en tinta; debajo, la tabla: el Total en tenue y una fila por grupo con su muestra, su
 *   nombre, sus casos y su cifra en cada categoría, alineada con su punto.
 * - **Paneles** (varias series): el gráfico repetido por grupo, con el Total primero; el mismo eje en todos, que
 *   encierra las cifras de todos los paneles juntos, y la leyenda de las series una sola vez.
 * - **Mapa de calor** (una serie, 6 grupos o más): la forma de `CruceComparado.tsx`, con las categorías del eje en
 *   filas y los grupos en columnas (`calorDeLineas`).
 *
 * Lo que no se afirma (sección 6): tendencia en el tiempo; el eje son categorías. No calcula ninguna cifra.
 */

import { useId, type CSSProperties, type ReactNode } from "react";
import type { BloqueProps, ContextoDeBloque } from "../../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoPorcentaje } from "../../modelo/formato";
import type { Celda, Resultado } from "../../modelo/tipos";
import { BloqueMarco } from "../BloqueMarco";
import { tonoSegmento } from "../Cruce";
import { EstadoVacio } from "../estados";
import { celdaDelIndicador, dibujable, escalaDelIndicador, queSeCompara, type EscalaDelIndicador, type QueSeCompara, type Segmento } from "../indicador";
import { marcasDelEje } from "../Lineas";
import { columnasDelCalor } from "../MapaCalor";
import { conEtiquetaDe, nombreDePregunta, TONOS_CATEGORICOS, tonoCategorico } from "../partes";
import { TablaEquivalente } from "../Tabla";
import type { DatosComparados, FilaComparada } from "./comparado";
import { datosDePartes, rotuloDelTotal, type ListoPorPartes } from "./formaPorPartes";
import { PanelesPorGrupo, type PanelDeGrupo } from "./PanelesPorGrupo";
import { Cifra, DefinicionDeTrama, MarcaDeGrupo, NotasDelComparado } from "./piezas";
import { SIN_CIFRA } from "./escrituraDeCelda";
import { formaDeGrupo, marcasDelRango, techoDelEje } from "./puntos";
import "./lineas.css";

type Serie = { clave: string; nombre: string; celdas: (Celda | undefined)[] };

/** Las series de un resultado de líneas, con la celda del indicador en cada categoría del eje. */
export function seriesDe(r: Resultado, columnas: readonly Segmento[], que: QueSeCompara, nombre: (variable: string) => string): Serie[] {
  return r.partes.map((p) => ({ clave: p.clave, nombre: nombre(p.clave), celdas: columnas.map((s) => celdaDelIndicador(p.resultado, que, s.codigo)) }));
}

/**
 * El eje común del Total y de todos los grupos, como el del prototipo (`dibujo-plano.js`, `marcoLineas`, y `R.techo`):
 * un porcentaje va de 0 al techo (el múltiplo de 10 puntos que deja aire sobre la mayor cifra) y un promedio, la
 * escala entera; tres marcas, en el inicio, la mitad y el final. Es geometría, no una cifra.
 */
export function ejeComun(series: readonly Serie[], escala: EscalaDelIndicador): { lo: number; hi: number; marcas: number[] } {
  const valores = series.flatMap((s) => s.celdas.filter(dibujable).map((c) => c.valor));
  const [lo, hi] = escala.tipo === "promedio" ? [escala.min, escala.max] : techoDelEje(valores);
  return { lo, hi, marcas: marcasDelRango([lo, hi], 3).map((m) => Math.round(m * 1000) / 1000) };
}

const texto = (v: number, e: EscalaDelIndicador) => (e.tipo === "promedio" ? formatoDecimal(v, 2) : formatoPorcentaje(v));
const corto = (v: number, e: EscalaDelIndicador) => (e.tipo === "promedio" ? formatoDecimal(v, 2) : formatoDecimal(v * 100, 0));

type Eje = ReturnType<typeof marcasDelEje>;

const X = (j: number, n: number) => ((j + 0.5) / Math.max(1, n)) * 100;
const Y = (v: number, eje: Eje) => 100 - ((v - eje.lo) / Math.max(1e-6, eje.hi - eje.lo)) * 100;

/** Los tramos de una línea: se corta donde la cifra no se publica. */
function tramos(celdas: readonly (Celda | undefined)[], eje: Eje): string[] {
  const out: string[] = [];
  let t: string[] = [];
  celdas.forEach((c, j) => {
    if (!dibujable(c)) {
      if (t.length > 1) out.push(t.join(" "));
      t = [];
    } else t.push(`${X(j, celdas.length).toFixed(2)},${Y(c.valor, eje).toFixed(2)}`);
  });
  if (t.length > 1) out.push(t.join(" "));
  return out;
}

/** El plano: las guías del eje y una línea por serie. */
function Plano({ lineas, eje, escala, conGuias, puntos }: { lineas: { clave: string; celdas: (Celda | undefined)[]; clase: string; estilo?: CSSProperties }[]; eje: Eje; escala: EscalaDelIndicador; conGuias: boolean; puntos?: ReactNode }) {
  return (
    <span className="tb-lsup-plano">
      {eje.marcas.map((m) => (
        <span key={m} className="tb-lsup-guia" style={{ top: `${Y(m, eje).toFixed(2)}%` }}>
          {conGuias ? <small>{`${corto(m, escala)}${escala.tipo === "promedio" ? "" : " %"}`}</small> : null}
        </span>
      ))}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {lineas.flatMap((l) => tramos(l.celdas, eje).map((pts, k) => <polyline key={`${l.clave}-${k}`} className={l.clase} style={l.estilo} points={pts} vectorEffect="non-scaling-stroke" />))}
      </svg>
      {puntos}
    </span>
  );
}

export type LineasPorGrupoProps = BloqueProps & { listo: ListoPorPartes; forma: "superpuestas" | "paneles"; ancho: number };

export function LineasPorGrupo({ bloque, contexto, listo, forma, ancho }: LineasPorGrupoProps) {
  const trama = `tb-trama-${useId().replace(/:/g, "")}`;
  const total = listo.total;
  const que = queSeCompara(bloque);
  const columnas = total ? columnasDelCalor(total.partes) : [];
  const conEtiqueta = conEtiquetaDe(total?.partes, ...listo.grupos.map((g) => g.r.partes));
  const nombre = (v: string) => nombreDePregunta(bloque, conEtiqueta(v), contexto.rotulos);
  const datos = datosDePartes(listo);
  const pie = total?.base != null ? `${rotuloDelTotal(total)}, ${formatoCasos(total.base)}` : null;
  if (!total || !que || !columnas.length) {
    return (
      <BloqueMarco bloque={bloque} contexto={contexto} pie={pie}>
        <EstadoVacio titulo="Sin datos" detalle="El gráfico sin comparar no trae sus categorías." />
      </BloqueMarco>
    );
  }
  const escala = escalaDelIndicador([total, ...listo.grupos.map((g) => g.r)].flatMap((r) => r.partes.map((p) => p.resultado)), que);
  const deTotal = seriesDe(total, columnas, que, nombre);
  const deGrupos = listo.grupos.map((g) => ({ g, series: seriesDe(g.r, columnas, que, nombre) }));
  const eje = ejeComun([...deTotal, ...deGrupos.flatMap((x) => x.series)], escala);
  const eq = {
    columnas: ["Serie", ...columnas.map((s) => s.etiqueta)],
    filas: [
      ...deTotal.map((s) => [`${rotuloDelTotal(total)}: ${s.nombre}`, ...s.celdas.map((c) => (dibujable(c) ? texto(c.valor, escala) : SIN_CIFRA))]),
      ...deGrupos.flatMap(({ g, series }) => series.map((s) => [`${g.etiqueta}: ${s.nombre}`, ...s.celdas.map((c) => (dibujable(c) ? texto(c.valor, escala) : SIN_CIFRA))])),
    ],
  };
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={pie} avisos={total.avisos}>
      <DefinicionDeTrama id={trama} />
      {forma === "superpuestas" ? (
        <Superpuestas total={total} deTotal={deTotal[0]} deGrupos={deGrupos.map(({ g, series }) => ({ g, s: series[0] }))} columnas={columnas} eje={eje} escala={escala} contexto={contexto} comparar={listo.pedido.comparar} trama={trama} />
      ) : (
        <EnPaneles total={total} deTotal={deTotal} deGrupos={deGrupos} columnas={columnas} eje={eje} escala={escala} ancho={ancho} />
      )}
      <NotasDelComparado datos={datos} contexto={contexto} trama />
      <TablaEquivalente titulo="Cifras de las líneas comparadas" columnas={eq.columnas} filas={eq.filas} />
    </BloqueMarco>
  );
}

type PropsDeSuperpuestas = {
  total: Resultado;
  deTotal: Serie | undefined;
  deGrupos: { g: ListoPorPartes["grupos"][number]; s: Serie | undefined }[];
  columnas: readonly Segmento[];
  eje: Eje;
  escala: EscalaDelIndicador;
  contexto: ContextoDeBloque;
  comparar: string;
  trama: string;
};

function Superpuestas({ total, deTotal, deGrupos, columnas, eje, escala, contexto, comparar, trama }: PropsDeSuperpuestas) {
  const n = columnas.length;
  const tono = (codigo: string, j: number) => tonoSegmento(contexto, comparar, codigo, j);
  const lineas = [
    ...deGrupos.map(({ g, s }, j) => ({ clave: g.codigo, celdas: s?.celdas ?? [], clase: `tb-lsup-linea${g.chica ? " is-chica" : ""}`, estilo: tono(g.codigo, j) })),
    { clave: "total", celdas: deTotal?.celdas ?? [], clase: "tb-lsup-linea is-total" },
  ];
  const puntos = (
    <>
      {deGrupos.flatMap(({ g, s }, j) =>
        (s?.celdas ?? []).map((c, i) =>
          dibujable(c) ? (
            <span key={`${g.codigo}-${i}`} className="tb-lsup-punto" style={{ ...tono(g.codigo, j), left: `${X(i, n)}%`, top: `${Y(c.valor, eje)}%` }} title={`${g.etiqueta}, ${columnas[i].etiqueta}: ${texto(c.valor, escala)}`}>
              <MarcaDeGrupo forma={formaDeGrupo(j)} trama={g.chica ? trama : null} />
            </span>
          ) : null,
        ),
      )}
      {(deTotal?.celdas ?? []).map((c, i) => (dibujable(c) ? <span key={`t-${i}`} className="tb-lsup-punto is-total" style={{ left: `${X(i, n)}%`, top: `${Y(c.valor, eje)}%` }} /> : null))}
    </>
  );
  return (
    <div className="tb-lsup" style={{ "--tb-n": n, "--tb-filas": deGrupos.length + 1 } as CSSProperties} data-qa-geometry-group="comparado-lineas" data-qa-geometry-contract="intrinsic">
      <span className="tb-lsup-esquina" aria-hidden="true" />
      <Plano lineas={lineas} eje={eje} escala={escala} conGuias puntos={puntos} />
      <span className="tb-lsup-esquina" aria-hidden="true" />
      {columnas.map((s, i) => (
        <span key={s.codigo} className="tb-lsup-x" style={{ "--tb-i": i } as CSSProperties} title={s.etiqueta}>
          {s.etiqueta}
        </span>
      ))}
      <div className="tb-lsup-fila is-total">
        <span className="tb-lsup-nombre">
          <i className="tb-lsup-muestra is-total" aria-hidden="true" />
          <span>Total</span>
          {total.base !== null ? <small>{`, ${formatoCasos(total.base)}`}</small> : null}
        </span>
        {(deTotal?.celdas ?? []).map((c, i) => (
          <span key={i} className="tb-lsup-num is-total">
            <Cifra texto={dibujable(c) ? texto(c.valor, escala) : null} />
          </span>
        ))}
      </div>
      {deGrupos.map(({ g, s }, j) => (
        <div key={g.codigo} className="tb-lsup-fila" style={tono(g.codigo, j)}>
          <span className="tb-lsup-nombre" title={g.etiqueta}>
            <i className={`tb-lsup-muestra${g.chica ? " is-chica" : ""}`} aria-hidden="true" />
            <span className="tb-lsup-etiqueta">{g.etiqueta}</span>
            {g.base !== null ? <small className={g.chica ? "tb-comparado-chica-casos" : undefined}>{`, ${formatoCasos(g.base)}`}</small> : null}
          </span>
          {(s?.celdas ?? []).map((c, i) => (
            <b key={i} className={`tb-lsup-num${g.chica ? " is-chica" : ""}`}>
              <Cifra texto={dibujable(c) ? texto(c.valor, escala) : null} />
            </b>
          ))}
        </div>
      ))}
    </div>
  );
}

type PropsDePaneles = {
  total: Resultado;
  deTotal: Serie[];
  deGrupos: { g: ListoPorPartes["grupos"][number]; series: Serie[] }[];
  columnas: readonly Segmento[];
  eje: Eje;
  escala: EscalaDelIndicador;
  ancho: number;
};

const tonoDeSerie = (i: number) => ({ "--tb-tono": TONOS_CATEGORICOS[tonoCategorico(i)] }) as CSSProperties;

function EnPaneles({ total, deTotal, deGrupos, columnas, eje, escala, ancho }: PropsDePaneles) {
  const n = columnas.length;
  const dibujo = (series: Serie[], conGuias: boolean) => (
    <span className="tb-lpan">
      <Plano
        lineas={series.map((s, i) => ({ clave: s.clave, celdas: s.celdas, clase: "tb-lsup-linea is-serie", estilo: tonoDeSerie(i) }))}
        eje={eje}
        escala={escala}
        conGuias={conGuias}
        puntos={series.flatMap((s, i) =>
          s.celdas.map((c, j) => (dibujable(c) ? <span key={`${s.clave}-${j}`} className="tb-lsup-punto is-serie" style={{ ...tonoDeSerie(i), left: `${X(j, n)}%`, top: `${Y(c.valor, eje)}%` }} title={`${s.nombre}, ${columnas[j].etiqueta}: ${texto(c.valor, escala)}`} /> : null)),
        )}
      />
      <span className="tb-lpan-x" style={{ "--tb-n": n } as CSSProperties}>
        {columnas.map((s) => (
          <span key={s.codigo} title={s.etiqueta}>
            {s.etiqueta}
          </span>
        ))}
      </span>
    </span>
  );
  const paneles: PanelDeGrupo[] = [
    { clave: "total", nombre: rotuloDelTotal(total), base: total.base, chica: false, total: true, contenido: dibujo(deTotal, true) },
    ...deGrupos.map(({ g, series }) => ({ clave: g.codigo, nombre: g.etiqueta, base: g.base, chica: g.chica, contenido: dibujo(series, false) })),
  ];
  return (
    <div className="tb-paneles-marco is-lineas">
      <ul className="tb-escala-ley" aria-hidden="true">
        {deTotal.map((s, i) => (
          <li key={s.clave} style={tonoDeSerie(i)} title={s.nombre}>
            <i />
            {s.nombre}
          </li>
        ))}
      </ul>
      <PanelesPorGrupo paneles={paneles} ancho={ancho} className="is-lineas" />
    </div>
  );
}

/**
 * Las líneas de una serie en mapa de calor (6 grupos o más): las categorías del eje en filas, con la celda del Total,
 * y la celda de cada grupo, por su código; así las dibuja `CruceComparado.tsx`. Solo elige celdas publicadas.
 */
export function calorDeLineas(listo: ListoPorPartes, bloque: BloqueProps["bloque"]): { datos: DatosComparados; r: Resultado } | null {
  const total = listo.total;
  const que = queSeCompara(bloque);
  const primera = total?.partes[0]?.resultado;
  if (!total || !que || !primera) return null;
  const columnas = columnasDelCalor(total.partes);
  const filas: FilaComparada[] = columnas.map((s) => ({ codigo: s.codigo, etiqueta: s.etiqueta, total: celdaDelIndicador(primera, que, s.codigo) ?? null }));
  const celdas = listo.grupos.flatMap((g) => {
    const p = g.r.partes[0]?.resultado;
    return p ? columnas.flatMap((s) => {
      const c = celdaDelIndicador(p, que, s.codigo);
      return c ? [{ ...c, codigo: s.codigo, etiqueta: s.etiqueta, segmento_codigo: g.codigo, segmento_etiqueta: g.etiqueta }] : [];
    }) : [];
  });
  const datos = { ...datosDePartes(listo), filas, escala: escalaDelIndicador([primera], que) };
  return { datos, r: { ...primera, cruce: listo.pedido.comparar, celdas, grupos: [], partes: [] } };
}

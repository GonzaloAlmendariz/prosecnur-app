/**
 * Radar comparado de 4 grupos, en paneles (tanda 6 del diseño de comparar gráficos; prototipo `dibujo-plano.js`,
 * `radarPaneles`, captura `01-hoja-radar`): un radar por grupo, lado a lado, con los mismos ejes y la misma escala;
 * en cada uno, el contorno del grupo y el del Total punteado en tenue; debajo, la tabla de cada eje con el Total en
 * tenue y la cifra del grupo en negrita. Arriba a la derecha, la muestra del Total con su base.
 *
 * Las cifras son las del cruce de cada pregunta por la de comparar (consulta CB o P, `bateria.ts`). Lo que no se
 * afirma: el área, que depende del orden de los ejes. No calcula ninguna cifra.
 */

import type { CSSProperties } from "react";
import type { BloqueProps } from "../../modelo/contratoVista";
import { formatoCasos } from "../../modelo/formato";
import type { Celda, Resultado } from "../../modelo/tipos";
import { BloqueMarco, segunCarga } from "../BloqueMarco";
import { textoDeBase } from "../causas";
import { EstadoVacio } from "../estados";
import { dibujable, posicionEnEscala, type EscalaDelIndicador } from "../indicador";
import { RotulosDeAnillos, tramosDelContorno } from "../Radar";
import { escalaDelRadar } from "../topeDelRadar";
import { TablaEquivalente } from "../Tabla";
import { rotulosDeLasFilas, type BateriaComparada } from "./bateria";
import { celdaDe } from "./comparado";
import { PanelesPorGrupo, type PanelDeGrupo } from "./PanelesPorGrupo";
import { Cifra, NotasDelComparado } from "./piezas";
import { textoDeLaFila } from "./TablaComparada";
import "./radar.css";

const RADIO = 34;
const angulo = (i: number, n: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
const punto = (i: number, n: number, f: number) => ({ x: 50 + Math.cos(angulo(i, n)) * RADIO * f, y: 50 + Math.sin(angulo(i, n)) * RADIO * f });

function Contorno({ vals, clase }: { vals: readonly (number | null)[]; clase: string }) {
  const n = vals.length;
  const { cerrado, tramos } = tramosDelContorno(vals);
  const pts = (idx: readonly number[]) => idx.map((i) => punto(i, n, vals[i] ?? 0)).map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
  return <g className={clase}>{tramos.map((t, k) => (cerrado ? <polygon key={k} points={pts(t)} /> : <polyline key={k} points={pts(t)} />))}</g>;
}

export type RadarPanelesProps = BloqueProps & { bateria: BateriaComparada; ancho: number };

export function RadarPaneles({ bloque, carga, contexto, bateria, ancho }: RadarPanelesProps) {
  const crudo = carga.estado === "listo" ? carga.resultado : null;
  const { datos, r, escala: deLaPregunta } = bateria;
  const n = datos.filas.length;
  // Un solo tope para el Total y todos los paneles (`topeDelRadar.ts`): los radares se comparan sobre la misma escala.
  const todas = [...datos.filas.map((f) => f.total), ...datos.grupos.flatMap((s) => datos.filas.map((f) => celdaDe(r, f.codigo, s.codigo, f.etiqueta)))];
  const escala = escalaDelRadar(deLaPregunta, todas.filter((c): c is Celda => !!c && dibujable(c)).map((c) => c.valor ?? 0));
  const posicion = (c: Celda | null | undefined) => (c && dibujable(c) ? posicionEnEscala(c.valor, escala) : null);
  const total = datos.filas.map((f) => posicion(f.total));
  // El nombre de cada eje y de cada fila es la parte que lo distingue; el enunciado entero queda en su `title`.
  const ejes = rotulosDeLasFilas(datos.filas);
  /** La cifra de un eje como la escribe la tabla comparada: el guion y su causa si no se publica. */
  const cifraDeFila = (c: Celda | null | undefined, de: Resultado) => {
    const t = textoDeLaFila(c, de, datos, contexto);
    return <Cifra texto={t.texto} lector={t.lector} />;
  };
  const paneles: PanelDeGrupo[] = datos.grupos.map((s) => {
    const celdas = datos.filas.map((f) => celdaDe(r, f.codigo, s.codigo, f.etiqueta));
    return {
      clave: s.codigo,
      nombre: s.etiqueta,
      base: s.base,
      chica: s.chica,
      contenido: (
        <span className="tb-rpan">
          <span className="tb-rpan-dibujo">
            <span className="tb-rpan-lienzo">
            <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
              {[0.25, 0.5, 0.75, 1].map((f) => (
                <polygon key={f} className="tb-rsup-anillo" points={datos.filas.map((_x, i) => punto(i, n, f)).map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ")} />
              ))}
              {datos.filas.map((_x, i) => {
                const p = punto(i, n, 1);
                return <line key={i} className="tb-rsup-eje" x1="50" y1="50" x2={p.x.toFixed(2)} y2={p.y.toFixed(2)} />;
              })}
              <Contorno vals={total} clase="tb-rsup-serie is-total is-tenue" />
              <Contorno vals={celdas.map(posicion)} clase={`tb-rsup-serie is-panel${s.chica ? " is-chica" : ""}`} />
            </svg>
            <RotulosDeAnillos escala={escala} porcentaje={deLaPregunta.tipo === "proporcion"} n={n} radio={RADIO} />
            {/* El nombre de cada eje alrededor del dibujo, como en el prototipo (`telar`, con rótulos). */}
            {datos.filas.map((f, i) => {
              const p = punto(i, n, 1.2);
              const c = Math.cos(angulo(i, n));
              const alinear = Math.abs(c) < 0.25 ? "centro" : c > 0 ? "izquierda" : "derecha";
              return (
                <span key={`${f.codigo ?? "x"}-${i}`} className="tb-rsup-rot tb-rpan-rot-eje" data-alinear={alinear} style={{ left: `${p.x}%`, top: `${p.y}%` }} title={f.etiqueta} aria-hidden="true">
                  {ejes[i]}
                </span>
              );
            })}
            </span>
          </span>
          <span className="tb-rpan-tabla">
            {datos.filas.map((f, i) => (
              <span key={`${f.codigo ?? "x"}-${i}`} className="tb-rpan-fila">
                <span className="tb-rpan-rot" title={f.etiqueta}>
                  {ejes[i]}
                </span>
                <span className="tb-rpan-num is-total">{f.total ? cifraDeFila(f.total, datos.resultadoTotal ?? r) : null}</span>
                <b className={`tb-rpan-num${s.chica ? " is-chica" : ""}`}>
                  {cifraDeFila(celdas[i], r)}
                </b>
              </span>
            ))}
          </span>
        </span>
      ),
    };
  });
  const eq = {
    columnas: ["Eje", ...(datos.total ? [datos.total.rotulo] : []), ...datos.grupos.map((s) => s.etiqueta)],
    filas: datos.filas.map((f) => [f.etiqueta, ...(datos.total ? [textoDeLaFila(f.total, datos.resultadoTotal ?? r, datos, contexto).lector] : []), ...datos.grupos.map((s) => textoDeLaFila(celdaDe(r, f.codigo, s.codigo, f.etiqueta), r, datos, contexto).lector)]),
  };
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={crudo ? textoDeBase(crudo) : null} avisos={crudo?.avisos}>
      {segunCarga(
        carga,
        (res) =>
          !res ? (
            <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />
          ) : (
            <div className="tb-paneles-marco is-radar" style={{ "--tb-filas": n } as CSSProperties}>
              {datos.total ? (
                <p className="tb-rpan-total">
                  <i className="tb-rsup-muestra is-total" aria-hidden="true" />
                  {`${datos.total.rotulo}${datos.total.base !== null ? `, ${formatoCasos(datos.total.base)}` : ""}`}
                </p>
              ) : null}
              <PanelesPorGrupo paneles={paneles} ancho={ancho} className="is-radar" />
              <NotasDelComparado datos={datos} contexto={contexto} trama={false} />
              <TablaEquivalente titulo="Cifras del radar comparado" columnas={eq.columnas} filas={eq.filas} />
            </div>
          ),
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}

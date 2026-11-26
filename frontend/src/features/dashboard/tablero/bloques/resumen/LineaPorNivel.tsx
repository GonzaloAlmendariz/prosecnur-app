/**
 * Total y línea por nivel (diseño de gráficos de resumen, ficha "Total y línea por nivel"; motor
 * `dashboard_tablero_lineas_nivel.R`): arriba, la barra del total de cada serie; debajo, una línea por serie a lo largo de
 * los niveles ordenados de la pregunta de comparar, con la geometría del bloque Líneas (`Lineas.tsx`, `bloques.css`).
 *
 * Cada cifra es la del motor (`lineasYCobertura.ts`): aquí no se calcula ninguna. Un punto sin cifra corta la línea; uno
 * de un nivel con pocos casos lleva trama. El dibujo es inerte para el lector de pantalla, que oye la tabla equivalente.
 */

import { useRef, type CSSProperties } from "react";
import type { BloqueProps } from "../../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoEntero } from "../../modelo/formato";
import { BloqueMarco, segunCarga, unirNotas } from "../BloqueMarco";
import { useMedidaDeLaCaja } from "../comparado/reparto/medida";
import { EstadoVacio, LeyendaDeEstados } from "../estados";
import { TONOS_CATEGORICOS, tonoCategorico } from "../partes";
import { TablaEquivalente } from "../Tabla";
import { armarLineasNivel, causaDePuntoDeNivel, textoDePorcentaje, type LineasNivelParaDibujar } from "./lineasYCobertura";
import "./resumen.css";

/** Ancho desde el que el rótulo de cada serie va a la izquierda de su barra del total. */
const ANCHO_ANGOSTO = 520;

const tono = (i: number) => ({ "--tb-tono": TONOS_CATEGORICOS[tonoCategorico(i)] }) as CSSProperties;

export function LineaPorNivel({ bloque, carga, contexto }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const d = r ? armarLineasNivel(r) : null;
  const pie = r && d ? unirNotas([r.base !== null ? `Base: ${formatoCasos(r.base)}; cada punto, con la de su nivel` : null, "Porcentaje de cada respuesta"]) : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={pie} avisos={r?.avisos}>
      {segunCarga(
        carga,
        (crudo) => {
          if (!crudo) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene pregunta elegida." />;
          if (!d) return <EstadoVacio titulo="Sin líneas" detalle="Estas cifras no traen la línea por nivel: vuelve a publicar el tablero." />;
          if (!d.series.length) return <EstadoVacio titulo="Sin series" detalle="La pregunta no tiene las respuestas elegidas." />;
          if (d.niveles.length < 2) return <EstadoVacio titulo="Sin niveles" detalle="La pregunta de comparar necesita al menos dos niveles con casos." />;
          return <DibujoDeLineas d={d} suprimir={contexto.minimo.suprimir} insuficiente={contexto.minimo.insuficiente} />;
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}

function DibujoDeLineas({ d, suprimir, insuficiente }: { d: LineasNivelParaDibujar; suprimir: number; insuficiente: number }) {
  const caja = useRef<HTMLDivElement | null>(null);
  const { ancho } = useMedidaDeLaCaja(caja);
  const angosto = ancho > 0 && ancho < ANCHO_ANGOSTO;
  const n = d.niveles.length;
  const X = (j: number) => ((j + 0.5) / Math.max(1, n)) * 100;
  const Y = (v: number) => 100 - ((v - d.eje.lo) / Math.max(1e-6, d.eje.hi - d.eje.lo)) * 100;
  const tramos = (valores: readonly (number | null)[]) => {
    const out: string[][] = [];
    let t: string[] = [];
    valores.forEach((v, j) => {
      if (v === null) {
        if (t.length) out.push(t);
        t = [];
      } else t.push(`${X(j).toFixed(2)},${Y(v).toFixed(2)}`);
    });
    if (t.length) out.push(t);
    return out;
  };
  const eq = {
    columnas: ["Respuesta", "Total", ...d.niveles.map((nv) => (nv.base !== null ? `${nv.etiqueta} (${formatoCasos(nv.base)})` : nv.etiqueta))],
    filas: d.series.map((s) => [
      s.etiqueta,
      textoDePorcentaje(s.total) ?? "Sin cifra",
      ...s.valores.map((v, j) => textoDePorcentaje(v) ?? causaDePuntoDeNivel(s.estados[j] ?? "error", suprimir, insuficiente)),
    ]),
  };
  const leyenda = unirNotas([
    d.huecos ? `La línea se corta donde la cifra no se publica: un nivel con menos de ${suprimir} casos o una cifra que permitiría deducir otra` : null,
    d.chicos ? `Con trama, un nivel de ${suprimir} a ${insuficiente - 1} casos` : null,
  ]);
  return (
    <>
      <div ref={caja} className={`tb-lnivel${angosto ? " is-angosto" : ""}`} aria-hidden="true">
        {/* La barra del total de cada serie lleva su nombre y su tono: es también la leyenda de las líneas. */}
        <div className="tb-lnivel-total" data-qa-geometry-group="resumen-lineas-total" data-qa-geometry-contract="equal">
          <span className="tb-lnivel-total-tit">Total</span>
          {d.series.map((s, i) => (
            <div key={s.codigo} className="tb-lnivel-total-fila" data-qa-geometry-member="" style={tono(i)}>
              <span className="tb-lnivel-total-rot" title={s.etiqueta}>
                {s.etiqueta}
              </span>
              <span className="tb-lnivel-total-pista">
                {s.total !== null ? <span className="tb-lnivel-total-relleno" style={{ width: `${Math.max(0, Math.min(100, s.total))}%` }} /> : null}
              </span>
              <b className="tb-lnivel-total-cifra">{textoDePorcentaje(s.total) ?? "Sin cifra"}</b>
            </div>
          ))}
        </div>
        <div className="tb-lineas tb-lnivel-lineas">
          <div className="tb-lineas-plot" data-qa-geometry-group="resumen-lineas-puntos" data-qa-geometry-contract="intrinsic">
            {d.eje.marcas.map((m) => (
              <span key={m} className="tb-lineas-guia" style={{ top: `${Y(m).toFixed(2)}%` }}>
                <small>{formatoEntero(m)}</small>
              </span>
            ))}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
              {d.series.flatMap((s, i) =>
                tramos(s.valores).map((t, k) => (
                  <polyline key={`${s.codigo}-${k}-${t.join(" ")}`} className="tb-linea tb-aparece" style={tono(i)} points={t.join(" ")} vectorEffect="non-scaling-stroke" />
                )),
              )}
            </svg>
            {d.series.flatMap((s, i) => {
              const ultimo = s.valores.map((v) => v !== null).lastIndexOf(true);
              return s.valores.map((v, j) =>
                v === null ? null : (
                  <span key={`${s.codigo}-${j}`} className="tb-mueve" style={{ ...tono(i), transform: `translate(${X(j).toFixed(2)}%, ${Y(v).toFixed(2)}%)` }}>
                    <span data-qa-geometry-member="" data-qa-geometry-capacity="owned" className={`tb-lineas-punto${s.chicos[j] ? " is-chica" : ""}`} title={`${s.etiqueta}, ${d.niveles[j]?.etiqueta ?? ""}: ${textoDePorcentaje(v) ?? ""}`}>
                      {/* La cifra del motor, con su decimal: el dibujo no la redondea de nuevo. */}
                      {j === ultimo ? <b>{formatoDecimal(v, 1)}</b> : null}
                    </span>
                  </span>
                ),
              );
            })}
          </div>
          <div className="tb-lineas-x" style={{ "--tb-n": n } as CSSProperties}>
            {d.niveles.map((nv, j) => (
              <span key={nv.codigo} title={nv.etiqueta} style={{ gridColumnStart: j + 1 }}>
                <b>{nv.etiqueta}</b>
                {nv.base !== null ? <small className="tb-lineas-base">{formatoCasos(nv.base)}</small> : null}
              </span>
            ))}
          </div>
        </div>
      </div>
      <TablaEquivalente titulo="Total y línea por nivel" columnas={eq.columnas} filas={eq.filas} />
      <LeyendaDeEstados texto={leyenda || null} />
    </>
  );
}

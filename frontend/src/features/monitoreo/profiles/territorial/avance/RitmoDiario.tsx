import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useState, type CSSProperties } from "react";
import { CalendarRange, Info } from "lucide-react";
import { EstadoVacio } from "../../../../../components/EstadoVacio";
import { CifraQueCuenta } from "../../../../../components/CifraQueCuenta";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { BloqueDeMonitoreo } from "../../../core/BloqueDeMonitoreo";
import { ALTO_DEL_EJE_DE_FECHAS, EjeDeFechas } from "../../../core/ejeDeFechas";
import { RotuloDePestana } from "../navegacion/RotuloDePestana";
import { fmt } from "../rotulos";
import { construirRitmoDiario, escalaDeCuatroTramos, type DiaDelRitmoDiario, type ModeloRitmoDiario } from "./ritmoDiarioModelo";
import "./resumen.css";
import "./ritmoDiario.css";

/**
 * Avance › Resumen › Ritmo diario. El gráfico de la serie con la paleta de
 * "Ritmo del campo" (barras del día en azul claro, acumulado en azul, meta
 * punteada en el tono del módulo), las cifras de la serie al lado y la matriz
 * por día debajo. Al montar, las barras crecen de izquierda a derecha y la
 * línea se traza; con movimiento reducido aparece todo quieto (ritmoDiario.css).
 */
function RitmoDiarioImpl({
  reports,
  umpTotal,
  umpCompletasDelCorte,
}: {
  reports: MonitoreoTerritorialDashboard | null;
  /** UMP de la hoja de ruta de la fase. */
  umpTotal: number;
  /** UMP completas que declara el corte operativo. */
  umpCompletasDelCorte: number;
}) {
  const modelo = useMemo(
    () => construirRitmoDiario(reports, { umpTotal, umpCompletasDelCorte }),
    [reports, umpCompletasDelCorte, umpTotal],
  );

  if (!modelo.dias.length) {
    return (
      <section className="mon-rd mon-rd--vacio" aria-label="Ritmo diario" data-audit-ready="vacio:sin-ritmo">
        <BloqueDeMonitoreo
          marco="kit"
          className="mon-res-panel"
          aria-labelledby="mon-rd-titulo"
          antetitulo={<RotuloDePestana />}
          titulo="Ritmo diario"
          tituloId="mon-rd-titulo"
          data-qa-geometry-empty="legitimo"
        >
          <EstadoVacio
            tamano="normal"
            icono={<CalendarRange size={18} />}
            titulo="Sin días con fecha en el corte"
            descripcion="El ritmo se dibuja cuando las encuestas de la fase traen fecha de envío."
          />
        </BloqueDeMonitoreo>
      </section>
    );
  }

  return (
    <section
      className="mon-rd"
      aria-label="Ritmo diario"
      data-audit-ready="monitoreo-territorial-avance-ritmo"
      data-qa-geometry-group="territorial-ritmo"
      data-qa-geometry-contract="intrinsic"
    >
      <BloqueDeMonitoreo
        marco="kit"
        className="mon-res-panel mon-rd-grafico-panel"
        aria-labelledby="mon-rd-titulo"
        data-qa-geometry-member="grafico"
        antetitulo={<RotuloDePestana />}
        titulo="Ritmo diario"
        tituloId="mon-rd-titulo"
        bajada={`${fmt(modelo.dias.length)} ${modelo.dias.length === 1 ? "día" : "días"} con fecha`}
      >
        <GraficoDelRitmo modelo={modelo} />
        <span className="mon-res-leyenda mon-rd-leyenda">
          <span className="is-acumulado">{rotuloDelAcumulado(modelo)}</span>
          <span className="is-dia">Encuestas del día</span>
          {modelo.meta > 0 ? <span className="is-meta">Meta ({fmt(modelo.meta)})</span> : null}
        </span>
      </BloqueDeMonitoreo>
      <CifrasDeLaSerie modelo={modelo} />
      <BloqueDeMonitoreo
        marco="kit"
        className="mon-res-panel mon-rd-matriz-panel"
        aria-labelledby="mon-rd-matriz-titulo"
        data-qa-geometry-member="matriz"
        titulo="Detalle por día"
        tituloId="mon-rd-matriz-titulo"
      >
        <MatrizPorDia modelo={modelo} />
      </BloqueDeMonitoreo>
    </section>
  );
}

function CifrasDeLaSerie({ modelo }: { modelo: ModeloRitmoDiario }) {
  const proporcion = modelo.meta > 0 ? Math.min(1, modelo.acumulado / modelo.meta) : 0;
  return (
    <BloqueDeMonitoreo
      marco="kit"
      className="mon-res-panel mon-rd-cifras"
      aria-labelledby="mon-rd-cifras-titulo"
      data-qa-geometry-member="cifras"
      titulo={rotuloDelAcumulado(modelo)}
      tituloId="mon-rd-cifras-titulo"
    >
      <p className="mon-res-cifra-numero">
        <CifraQueCuenta as="b" valor={modelo.acumulado} formato={fmt} /> / {modelo.meta > 0 ? fmt(modelo.meta) : "Sin meta"}
      </p>
      <span className="mon-rd-progreso" aria-hidden="true">
        <i data-entra="llena" style={{ width: `${proporcion * 100}%` }} />
      </span>
      {modelo.sinCuota ? (
        <p className="mon-res-nota" role="note">
          <Info size={14} aria-hidden="true" />
          <span>{fmt(modelo.sinCuota)} sin cuota están en el acumulado y no suman a la meta</span>
        </p>
      ) : null}
      {modelo.sinFecha > 0 ? (
        <p className="mon-res-nota" role="note">
          <Info size={14} aria-hidden="true" />
          <span>
            {modelo.sinFecha === 1
              ? "1 encuesta que cuenta no tiene fecha y queda fuera de esta serie"
              : `${fmt(modelo.sinFecha)} encuestas que cuentan no tienen fecha y quedan fuera de esta serie`}
          </span>
        </p>
      ) : null}
      <dl className="mon-rd-datos">
        <div>
          <dt>Faltan para la meta</dt>
          <dd><CifraQueCuenta as="b" valor={modelo.faltan} formato={fmt} /></dd>
        </div>
        <div>
          <dt>Mejor día</dt>
          <dd>
            {modelo.mejorDia
              ? <><b>{fmt(modelo.mejorDia.cuentan)}</b><small>el {modelo.mejorDia.rotulo}</small></>
              : <b className="is-suave">Ningún día con encuestas que cuentan</b>}
          </dd>
        </div>
        <div>
          <dt>UMP completas</dt>
          <dd>
            {modelo.ump.deLaSerie == null ? (
              <>
                <b className="is-suave">Sin dato</b>
                <small>La serie diaria no las trae; el corte declara {fmt(modelo.ump.delCorte)}</small>
              </>
            ) : (
              <>
                <b>{fmt(modelo.ump.deLaSerie)}</b>
                <small>de {fmt(modelo.ump.total)} en la hoja de ruta</small>
              </>
            )}
          </dd>
        </div>
      </dl>
    </BloqueDeMonitoreo>
  );
}

// Fuera del navegador (renderToStaticMarkup) no hay nada que medir ni aviso de useLayoutEffect.
const useEfectoDeNodo = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Ancho y alto reales del lienzo: el gráfico se dibuja en px, sin estirar texto ni trazo. */
function useTamanoMedido<T extends HTMLElement>() {
  const [nodo, setNodo] = useState<T | null>(null);
  const [tamano, setTamano] = useState({ ancho: 0, alto: 0 });
  const ref = useCallback((elemento: T | null) => setNodo(elemento), []);
  useEfectoDeNodo(() => {
    if (!nodo) return undefined;
    const medir = () => {
      const caja = nodo.getBoundingClientRect();
      setTamano((previo) => (Math.abs(previo.ancho - caja.width) < 1 && Math.abs(previo.alto - caja.height) < 1
        ? previo
        : { ancho: caja.width, alto: caja.height }));
    };
    medir();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observador = new ResizeObserver(medir);
    observador.observe(nodo);
    return () => observador.disconnect();
  }, [nodo]);
  return [ref, tamano] as const;
}

const ANCHO_INICIAL = 640;
const ALTO_INICIAL = 240;
const ALTO_MINIMO = 200;
/** El barrido de las barras dura esto de la primera a la última, sea cual sea el número de días. */
const BARRIDO_MS = 240;

function GraficoDelRitmo({ modelo }: { modelo: ModeloRitmoDiario }) {
  const [lienzo, medido] = useTamanoMedido<HTMLDivElement>();
  const ancho = Math.round(medido.ancho || ANCHO_INICIAL);
  const alto = Math.max(ALTO_MINIMO, Math.round(medido.alto || ALTO_INICIAL));
  const margen = { arriba: 26, abajo: ALTO_DEL_EJE_DE_FECHAS, izquierda: 40, derecha: 52 };
  const dias = modelo.dias;
  const anchoUtil = Math.max(1, ancho - margen.izquierda - margen.derecha);
  const altoUtil = Math.max(1, alto - margen.arriba - margen.abajo);
  const paso = anchoUtil / dias.length;
  const anchoDeBarra = Math.max(2, Math.min(28, paso * 0.62));
  const porDia = escalaDeCuatroTramos(Math.max(...dias.map((dia) => dia.cuentan)));
  const acumulada = escalaDeCuatroTramos(Math.max(modelo.meta, ...dias.map((dia) => dia.acumulado)));
  const base = margen.arriba + altoUtil;
  const x = (indice: number) => margen.izquierda + paso * indice + paso / 2;
  const yDia = (valor: number) => base - (valor / porDia.tope) * altoUtil;
  const yAcumulado = (valor: number) => base - (valor / acumulada.tope) * altoUtil;
  const linea = dias.map((dia, indice) => `${indice ? "L" : "M"}${x(indice).toFixed(1)},${yAcumulado(dia.acumulado).toFixed(1)}`).join(" ");
  const conPuntos = paso >= 10;
  return (
    <div className="mon-rd-lienzo" ref={lienzo}>
      <svg
        className="mon-rd-grafico"
        width={ancho}
        height={alto}
        viewBox={`0 0 ${ancho} ${alto}`}
        role="img"
        aria-label={descripcion(modelo)}
      >
        <text className="mon-rd-eje-titulo" x={0} y={12}>Por día</text>
        <text className="mon-rd-eje-titulo is-acumulado" x={ancho} y={12} textAnchor="end">Acumulado</text>
        {porDia.marcas.map((marca, tramo) => {
          const y = base - (tramo / 4) * altoUtil;
          return (
            <g key={tramo}>
              <line className={`mon-rd-guia${tramo === 0 ? " is-base" : ""}`} x1={margen.izquierda} x2={ancho - margen.derecha} y1={y} y2={y} />
              <text className="mon-rd-eje" x={margen.izquierda - 8} y={y} dy="0.32em" textAnchor="end">{fmt(marca)}</text>
              <text className="mon-rd-eje is-acumulado" x={ancho - margen.derecha + 8} y={y} dy="0.32em">{fmt(acumulada.marcas[tramo])}</text>
            </g>
          );
        })}
        {dias.map((dia, indice) => (
          <g key={dia.fecha} className="mon-rd-dia">
            <rect
              className="mon-rd-barra"
              x={x(indice) - anchoDeBarra / 2}
              y={yDia(dia.cuentan)}
              width={anchoDeBarra}
              height={Math.max(0, base - yDia(dia.cuentan))}
              rx={Math.min(3, anchoDeBarra / 3)}
              style={{ "--d": `${Math.round((indice / dias.length) * BARRIDO_MS)}ms` } as CSSProperties}
            />
            <rect className="mon-rd-zona" x={x(indice) - paso / 2} y={margen.arriba} width={paso} height={altoUtil}>
              <title>{tituloDelDia(dia)}</title>
            </rect>
          </g>
        ))}
        {modelo.meta > 0 ? (
          <line className="mon-rd-meta" x1={margen.izquierda} x2={ancho - margen.derecha} y1={yAcumulado(modelo.meta)} y2={yAcumulado(modelo.meta)} />
        ) : null}
        <path className="mon-rd-linea" d={linea} pathLength={1} />
        {dias.map((dia, indice) => (conPuntos || indice === dias.length - 1 ? (
          <circle
            key={dia.fecha}
            className={`mon-rd-punto${indice === dias.length - 1 ? " is-ultimo" : ""}`}
            cx={x(indice)}
            cy={yAcumulado(dia.acumulado)}
            r={indice === dias.length - 1 ? 4 : 2.5}
          />
        ) : null))}
        <EjeDeFechas fechas={dias.map((dia) => dia.fecha)} paso={paso} x={x} alto={alto} />
      </svg>
    </div>
  );
}

/** Con envío por cuotas el acumulado incluye las sin cuota: no es "Cuentan para la meta" de Resumen. */
function rotuloDelAcumulado(modelo: ModeloRitmoDiario): string {
  return modelo.sinCuota == null ? "Acumulado para la meta" : "Acumulado de las que cuentan";
}

function tituloDelDia(dia: DiaDelRitmoDiario): string {
  return `${dia.rotulo}: ${fmt(dia.cuentan)} ${dia.cuentan === 1 ? "cuenta" : "cuentan"}, ${fmt(dia.acumulado)} acumuladas, ${fmt(dia.observacion)} en observación`;
}

function descripcion(modelo: ModeloRitmoDiario): string {
  const meta = modelo.meta > 0 ? ` para la meta de ${fmt(modelo.meta)}` : "";
  return `Ritmo diario: ${fmt(modelo.dias.length)} ${modelo.dias.length === 1 ? "día" : "días"}, ${fmt(modelo.acumulado)} encuestas acumuladas${meta}.`;
}

/** `sumaDeDias` es `null` donde sumar los días no tiene sentido (lo que falta tras cada día). */
type FilaDeMatriz = { clave: string; rotulo: string; sumaDeDias: number | null; valores: number[]; tono?: "acumulado" | "falta" };

function filasDeMatriz(modelo: ModeloRitmoDiario): FilaDeMatriz[] {
  const dias = modelo.dias;
  const suma = (valores: number[]) => valores.reduce((total, valor) => total + valor, 0);
  const cuentan = dias.map((dia) => dia.cuentan);
  const observacion = dias.map((dia) => dia.observacion);
  const noCuentan = dias.map((dia) => dia.noCuentan);
  const ump = dias.map((dia) => dia.umpCompletadas);
  return [
    { clave: "cuentan", rotulo: "Cuentan", sumaDeDias: suma(cuentan), valores: cuentan },
    { clave: "acumulado", rotulo: "Acumulado", sumaDeDias: modelo.acumulado, valores: dias.map((dia) => dia.acumulado), tono: "acumulado" as const },
    { clave: "faltan", rotulo: "Faltan tras el día", sumaDeDias: null, valores: dias.map((dia) => dia.faltan), tono: "falta" as const },
    ...(observacion.some((valor) => valor > 0) ? [{ clave: "observacion", rotulo: "En observación", sumaDeDias: suma(observacion), valores: observacion }] : []),
    ...(noCuentan.some((valor) => valor > 0) ? [{ clave: "no-cuentan", rotulo: "No cuentan", sumaDeDias: suma(noCuentan), valores: noCuentan }] : []),
    ...(modelo.conUmpPorDia ? [{ clave: "ump", rotulo: "UMP completadas", sumaDeDias: suma(ump), valores: ump }] : []),
  ];
}

function MatrizPorDia({ modelo }: { modelo: ModeloRitmoDiario }) {
  const filas = filasDeMatriz(modelo);
  return (
    <div className="mon-rd-matriz-marco" tabIndex={0} aria-label="Detalle por día, con desplazamiento horizontal">
      <table className="mon-rd-matriz" aria-labelledby="mon-rd-matriz-titulo">
        <thead>
          <tr>
            <th scope="col" className="is-rotulo">Encuestas</th>
            <th scope="col" className="is-corte">Suma de días</th>
            {modelo.dias.map((dia) => <th key={dia.fecha} scope="col">{dia.rotulo}</th>)}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila) => (
            <tr key={fila.clave} className={fila.tono ? `is-${fila.tono}` : undefined}>
              <th scope="row" className="is-rotulo">{fila.rotulo}</th>
              <td className="is-corte">{fila.sumaDeDias == null ? "" : fmt(fila.sumaDeDias)}</td>
              {fila.valores.map((valor, indice) => (
                <td key={modelo.dias[indice].fecha} className={valor > 0 ? undefined : "is-cero"}>{fmt(valor)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const RitmoDiario = memo(RitmoDiarioImpl);

// El resultado de un análisis (prototipo, `dibuja`, `resumen` y `tabla`;
// columna central de las capturas 15 a 17): el gráfico o la tabla, el pie, el
// resumen en palabras y, en cuadrantes, los nombres que pone el analista. Las
// cifras son las del motor; una que no se publica dice "Base insuficiente" o
// guion, nunca cero.

import { useId, type CSSProperties, type ReactNode } from "react";

import type { CeldaDeIndicador, Indicador } from "../../../../api/indicadores";
import { Alert } from "../../../../components/Alert";
import { PulsoInput } from "../../../../components/PulsoInput";
import { Skeleton } from "../../../../components/Skeleton";
import { DistribucionDelValor } from "../DistribucionDelValor";
import { CajasDeDistribucion } from "./CajasDeDistribucion";
import { escalaDeBarras, formatoNumero, lista, referenciaConUnidad } from "../modeloDeIndicadores";
import { GraficoDeCuadrantes } from "./GraficoDeCuadrantes";
import {
  brechas,
  cuadrantes,
  diferencias,
  distribucionPorGrupo,
  resumenDeBrechas,
  resumenDeCuadrantes,
  resumenDeDiferencias,
  resumenDeDistribucion,
  type Analisis,
  type BuscarCifra,
  type GrupoDeCorte,
} from "./modeloDeAnalisis";

type Cambiar = (cambio: (a: Analisis) => Analisis) => void;

function Vacio({ children }: { children: ReactNode }) {
  // C3: el vacío de un análisis sin elegir es de su propio contenedor, con su texto.
  return <p className="ind-analisis-vacio">{children}</p>;
}

function Resumen({ frases }: { frases: readonly string[] }) {
  const id = useId();
  if (!frases.length) return null;
  return (
    <section className="ind-ficha-seccion" aria-labelledby={id}>
      <h3 id={id} className="ind-ficha-rotulo">Resumen</h3>
      <ul className="ind-usos">{frases.map((f) => <li key={f}>{f}</li>)}</ul>
    </section>
  );
}

function conSigno(v: number, d: number): string {
  const t = formatoNumero(v, d);
  return v > 0 ? `+${t}` : t;
}

/** La cifra de una celda sin la unidad escrita (va junto al nombre del indicador): "68.6", "59.3 %". */
function ValorCompacto({ ind, celda }: { ind: Indicador; celda: CeldaDeIndicador | null }) {
  if (!celda || celda.estado === "sin" || celda.valor === null) {
    return celda?.estado === "insuf" ? <span className="ind-valor ind-valor--insuf">Base insuficiente</span> : <span className="ind-valor ind-valor--sin">-</span>;
  }
  const t = formatoNumero(celda.valor, ind.decimales ?? 1);
  const signo = ind.tipo === "neto" && celda.valor > 0 ? "+" : "";
  return <span className="ind-valor">{signo}{t}{ind.unidad === "%" || ind.tipo === "porcentaje" ? " %" : ""}</span>;
}

export function ResultadoDeAnalisis({ analisis, porId, grupos, buscar, cargando, errores, cambiar }: {
  analisis: Analisis;
  porId: ReadonlyMap<string, Indicador>;
  grupos: readonly GrupoDeCorte[];
  buscar: BuscarCifra;
  cargando: boolean;
  errores: readonly string[];
  cambiar: Cambiar;
}) {
  const aviso = errores.length ? <Alert kind="warn">No se pudo calcular: {errores.join(" ")}</Alert> : null;
  const espera = cargando ? <div aria-busy="true"><Skeleton forma="fila" /><Skeleton forma="fila" /></div> : null;

  switch (analisis.tipo) {
    case "cuadrantes": {
      const a = analisis;
      const faltaEleccion = a.puntos === "grupos"
        ? (!a.corte ? "Falta la pregunta de los grupos." : !a.indicadorX || !a.indicadorY ? "Faltan los indicadores de los dos ejes." : null)
        : (!a.indicadores.length ? "Falta al menos un indicador." : (a.ejeX === "diferencia_grupos" || a.ejeY === "diferencia_grupos") && !a.corte ? "Falta la pregunta de los grupos de la diferencia." : null);
      if (faltaEleccion) return <Vacio>{faltaEleccion}</Vacio>;
      if (cargando) return espera;
      const r = cuadrantes(a, porId, grupos, buscar);
      const conteo = (k: number) => r.puntos.filter((p) => p.cuadrante === k).length;
      return (
        <>
          {aviso}
          {r.puntos.length ? <GraficoDeCuadrantes r={r} /> : <Vacio>Ningún punto tiene las dos medidas publicadas.</Vacio>}
          <p className="ind-nota">
            {r.corteX !== null && r.corteY !== null ? `Cortes en ${formatoNumero(r.corteX, 1)} y ${formatoNumero(r.corteY, 1)}.` : "Falta el valor de un corte fijo."}
            {r.fuera.length ? ` Fuera por no tener alguna de las dos medidas publicadas: ${lista(r.fuera)}.` : ""}
          </p>
          <Resumen frases={resumenDeCuadrantes(r)} />
          <section className="ind-ficha-seccion" aria-label="Nombres de los cuadrantes">
            <h3 className="ind-ficha-rotulo">Nombres de los cuadrantes</h3>
            <div className="ind-dos" data-qa-geometry-group="analitica/analisis-nombres" data-qa-geometry-contract="equal">
              {([0, 1, 2, 3] as const).map((k) => (
                <div key={k} className="ind-campo" data-qa-geometry-member>
                  <PulsoInput
                    size="sm"
                    aria-label={`Nombre del cuadrante ${k + 1}`}
                    placeholder={r.nombres[k]}
                    value={a.nombres[k]}
                    onChange={(e) => {
                      const v = e.target.value;
                      cambiar((x) => {
                        if (x.tipo !== "cuadrantes") return x;
                        const nombres = [...x.nombres] as [string, string, string, string];
                        nombres[k] = v;
                        return { ...x, nombres };
                      });
                    }}
                  />
                  <span className="ind-tenue-en-linea">{conteo(k) === 1 ? "1 punto" : `${formatoNumero(conteo(k), 0)} puntos`}</span>
                </div>
              ))}
            </div>
          </section>
        </>
      );
    }
    case "brechas": {
      const a = analisis;
      if (!a.indicadores.length) return <Vacio>Falta al menos un indicador.</Vacio>;
      if (a.contra === "grupos" && (!a.corte || !a.grupoA || !a.grupoB)) return <Vacio>Faltan la pregunta de los grupos y los dos grupos que se comparan.</Vacio>;
      if (cargando) return espera;
      const r = brechas(a, porId, grupos, buscar);
      if (!r.filas.length) return <Vacio>{a.contra === "meta" ? "Ningún indicador elegido tiene meta." : "Ningún indicador elegido tiene línea de base."}</Vacio>;
      const umbral = Number(a.umbral.replace(",", ".")) || 0;
      return (
        <>
          {aviso}
          <div className="ind-brechas" role="table" aria-label="Brechas">
            <div className="ind-brecha ind-brecha--cabecera" role="row">
              <span role="columnheader">Indicador</span>
              <span role="columnheader" aria-hidden="true" />
              <span role="columnheader">{r.rotuloA}</span>
              <span role="columnheader">{r.rotuloB}</span>
              <span role="columnheader">{r.rotuloB} menos {r.rotuloA.charAt(0).toLocaleLowerCase("es-PE") + r.rotuloA.slice(1)}</span>
            </div>
            <div role="rowgroup" data-qa-geometry-group="analitica/analisis-brechas" data-qa-geometry-contract="intrinsic">
              {r.filas.map((f) => {
                const escala = escalaDeBarras(f.ind, [f.a, f.b]);
                const pos = (v: number) => Math.max(0, Math.min(100, ((v - escala.lo) / (escala.hi - escala.lo || 1)) * 100));
                const d = f.ind.decimales ?? 1;
                return (
                  <div key={f.ind.id} className="ind-brecha" role="row" data-qa-geometry-member>
                    <span role="rowheader" className="ind-brecha-nombre">
                      {f.ind.nombre}{f.ind.unidad && f.ind.unidad !== "%" ? <small className="ind-tenue-en-linea"> {f.ind.unidad}</small> : null}
                    </span>
                    <span role="cell" className="ind-brecha-pista" aria-hidden="true">
                      {f.a !== null && f.b !== null ? (
                        <>
                          <u style={{ "--ind-izquierda": `${Math.min(pos(f.a), pos(f.b))}%`, "--ind-ancho": `${Math.abs(pos(f.b) - pos(f.a))}%` } as CSSProperties} />
                          <s data-lado="a" style={{ "--ind-izquierda": `${pos(f.a)}%` } as CSSProperties} />
                          <s data-lado="b" style={{ "--ind-izquierda": `${pos(f.b)}%` } as CSSProperties} />
                        </>
                      ) : null}
                    </span>
                    <b role="cell">{a.contra === "grupos" ? <ValorCompacto ind={f.ind} celda={f.celdaA} /> : f.a === null ? "-" : referenciaConUnidad(f.ind, f.a, null)}</b>
                    <b role="cell"><ValorCompacto ind={f.ind} celda={f.celdaB} /></b>
                    <span role="cell" className="ind-brecha-diferencia" data-alta={f.alta ? "" : undefined}>
                      {f.diferencia === null ? (f.celdaB?.estado === "insuf" || f.celdaA?.estado === "insuf" ? "Base insuficiente" : "Sin dato") : conSigno(f.diferencia, d)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="ind-leyenda">
            <span><i data-lado="a" aria-hidden="true" />{r.rotuloA}</span>
            <span><i data-lado="b" aria-hidden="true" />{r.rotuloB}</span>
            <span>Cada fila usa la escala de su indicador.</span>
          </div>
          <p className="ind-nota">
            Resaltadas, las diferencias de {formatoNumero(umbral, 1)} o más.
            {r.sinReferencia.length ? ` Sin ${a.contra === "meta" ? "meta" : "línea de base"} declarada: ${lista(r.sinReferencia)}.` : ""}
          </p>
          <Resumen frases={resumenDeBrechas(r, a.umbral)} />
        </>
      );
    }
    case "diferencias": {
      const a = analisis;
      if (!a.corte) return <Vacio>Falta la pregunta de los grupos.</Vacio>;
      if (!a.indicadores.length) return <Vacio>Falta al menos un indicador.</Vacio>;
      if (cargando) return espera;
      const filas = diferencias(a, porId, grupos, buscar);
      return (
        <>
          {aviso}
          <div className="ind-diferencias" role="table" aria-label="Diferencias entre grupos" style={{ "--ind-columnas": grupos.length + 1 } as CSSProperties}>
            <div className="ind-diferencia ind-diferencia--cabecera" role="row">
              <span role="columnheader"><span className="pulso-sr-only">Indicador</span></span>
              {grupos.map((g) => <span key={g.codigo} role="columnheader">{g.etiqueta}</span>)}
              <span role="columnheader">Total</span>
            </div>
            <div role="rowgroup" data-qa-geometry-group="analitica/analisis-diferencias" data-qa-geometry-contract="equal">
              {filas.map((f) => (
                <div key={f.ind.id} className="ind-diferencia" role="row" data-qa-geometry-member>
                  <span role="rowheader" className="ind-brecha-nombre">
                    {f.ind.nombre}{f.ind.unidad && f.ind.unidad !== "%" ? <small className="ind-tenue-en-linea"> {f.ind.unidad}</small> : null}
                  </span>
                  {f.celdas.map((c) => (
                    <span
                      key={c.grupo.codigo}
                      role="cell"
                      className="ind-diferencia-celda"
                      data-sentido={c.diferencia === null ? undefined : c.diferencia >= 0 ? "arriba" : "abajo"}
                      style={{ "--ind-intensidad": `${c.diferencia === null || !f.mayor ? 0 : Math.round(12 + 48 * Math.min(1, Math.abs(c.diferencia) / f.mayor))}%` } as CSSProperties}
                      title={c.diferencia === null ? undefined : `${conSigno(c.diferencia, f.ind.decimales ?? 1)} frente al total`}
                    >
                      {c.diferencia !== null && a.mostrar === "diferencia" ? conSigno(c.diferencia, f.ind.decimales ?? 1) : <ValorCompacto ind={f.ind} celda={c.celda} />}
                    </span>
                  ))}
                  <span role="cell" className="ind-diferencia-celda"><ValorCompacto ind={f.ind} celda={f.total} /></span>
                </div>
              ))}
            </div>
          </div>
          <div className="ind-leyenda">
            <span><i data-sentido="arriba" aria-hidden="true" />Por encima del total</span>
            <span><i data-sentido="abajo" aria-hidden="true" />Por debajo del total</span>
            <span>El color se gradúa dentro de cada fila.</span>
          </div>
          <Resumen frases={resumenDeDiferencias(filas)} />
        </>
      );
    }
    case "distribucion": {
      const a = analisis;
      const ind = a.indicador ? porId.get(a.indicador) : undefined;
      if (!ind) return <Vacio>Falta el indicador.</Vacio>;
      if (cargando) return espera;
      const { filas, resumen } = distribucionPorGrupo(a, porId, grupos, buscar);
      const d = ind.decimales ?? 1;
      const num = (v: number | null) => (v === null ? "-" : formatoNumero(v, d));
      const total = filas[0];
      const referencias = total && total.estado === "ok"
        ? [
            total.p25 !== null ? { valor: total.p25, nombre: "P25" } : null,
            total.mediana !== null ? { valor: total.mediana, nombre: "Mediana" } : null,
            total.p75 !== null ? { valor: total.p75, nombre: "P75" } : null,
          ].filter((r): r is { valor: number; nombre: string } => r !== null)
        : [];
      return (
        <>
          {aviso}
          <DistribucionDelValor titulo={`Distribución de ${ind.nombre}`} leida={{ fase: "lista", distribucion: resumen?.distribucion ?? null }} referencias={referencias} />
          <CajasDeDistribucion filas={filas} decimales={d} />
          <p className="ind-nota">{ind.nombre}{ind.unidad ? `, en ${ind.unidad}` : ""}. {resumen?.ponderado ? "Con el peso del estudio." : "Sin peso: el estudio no tiene ponderación."}</p>
          <Resumen frases={resumenDeDistribucion(ind, filas)} />
          <h3 className="ind-ficha-rotulo">Datos del análisis</h3>
          <div className="ind-tabla-analisis" role="table" aria-label="Datos de la distribución">
            <div className="ind-dist-fila ind-dist-fila--cabecera" role="row">
              <span role="columnheader">Grupo</span>
              <span role="columnheader">Casos</span>
              <span role="columnheader">Media</span>
              <span role="columnheader">Mediana</span>
              <span role="columnheader">Desviación</span>
              <span role="columnheader">P25</span>
              <span role="columnheader">P75</span>
              <span role="columnheader">Mínimo</span>
              <span role="columnheader">Máximo</span>
            </div>
            <div role="rowgroup" data-qa-geometry-group="analitica/analisis-distribucion" data-qa-geometry-contract="equal">
              {filas.map((f) => (
                <div key={f.clave} className="ind-dist-fila" role="row" data-total={f.clave === "__total__" ? "" : undefined} data-qa-geometry-member>
                  <span role="rowheader">{f.nombre}</span>
                  <span role="cell">{f.n === null ? "Menos de 5" : formatoNumero(f.n, 0)}</span>
                  {f.estado === "ok" ? (
                    <>
                      <span role="cell">{num(f.media)}</span>
                      <span role="cell">{num(f.mediana)}</span>
                      <span role="cell">{num(f.desviacion)}</span>
                      <span role="cell">{num(f.p25)}</span>
                      <span role="cell">{num(f.p75)}</span>
                      <span role="cell">{num(f.minimo)}</span>
                      <span role="cell">{num(f.maximo)}</span>
                    </>
                  ) : (
                    <span role="cell" className="ind-dist-sin">{f.estado === "insuf" ? "Base insuficiente" : "-"}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      );
    }
  }
}

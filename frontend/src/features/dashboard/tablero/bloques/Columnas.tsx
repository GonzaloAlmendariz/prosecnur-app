/**
 * Columnas: las opciones de pie, de izquierda a derecha, con su porcentaje sobre cada columna y el rótulo debajo
 * (enmienda del ADR 0151). Dibuja dos cosas con la misma pieza:
 *
 * - el histograma de una numérica (tipo `histograma`, medida `tramos`): un tramo por columna, en el orden de los tramos
 *   y pegadas, porque los tramos son contiguos. La columna más alta llena el alto del dibujo;
 * - la variante "Columnas" de las barras (`aspecto.variante`, `modelo/varianteDeBloque.ts`), pensada para preguntas
 *   ordinales: las mismas filas que las barras (orden, primeras, residuales al final), con aire entre columnas. Como
 *   las barras, un porcentaje se dibuja sobre 100.
 *
 * En la columna va el porcentaje; en el detalle y para el lector de pantalla, "n (p %)". Una base de 5 a 29 da conteos:
 * no se dibuja ninguna altura (sería una proporción) y la columna dice sus casos. No calcula ninguna cifra.
 */

import type { CSSProperties, ReactNode } from "react";
import type { BloqueProps } from "../modelo/contratoVista";
import { formatoCasos, formatoConteoYPorcentaje } from "../modelo/formato";
import type { Celda } from "../modelo/tipos";
import { filasDeBarras, textoDelValor } from "./Barras";
import { BloqueMarco, formatoDelBloque, segunCarga } from "./BloqueMarco";
import { avisoDeConteos, causaCortaDeFila, causaDelResultado, leyendaDeFilasSinCifra, situacionDelResultado, textoDeBase, tituloSinCifra } from "./causas";
import { colorDeOpcion, conColoresElegidos } from "./colorDeOpcion";
import { atenuada, useDetalleDelBloque } from "./detalleDelBloque";
import { EstadoSinCifra, EstadoVacio, LeyendaDeEstados } from "./estados";
import { esResidual, noSustantivasDe } from "./opcionesResiduales";
import "./variantes.css";

const sinCifra = (c: Celda) => c.estado === "suprimida" || c.estado === "error";

/** Desde cuántas columnas la fila es densa: en una celda angosta la cifra pierde el " %" para no pisar a la vecina. */
const COLUMNAS_DENSAS = 8;

/** "18.1 %" con el " %" (espacio normal o no separable) en su propio span (`tb-columna-unidad`), que la fila densa y angosta oculta. */
function conUnidadAparte(texto: string): ReactNode {
  const corte = /[\s\u00a0]%$/.exec(texto);
  if (!corte) return texto;
  return (
    <>
      {texto.slice(0, corte.index)}
      <span className="tb-columna-unidad">{corte[0]}</span>
    </>
  );
}

export function Columnas({ bloque, carga, contexto, resaltado, alResaltar }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const situacion = situacionDelResultado(r);
  const aviso = r && situacion === "conteos" ? avisoDeConteos(r) : null;
  const formato = formatoDelBloque(bloque, contexto);
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar, formato.decimales);
  const variable = bloque.consulta?.variables[0] ?? null;
  const noSustantivas = noSustantivasDe(contexto, variable);
  const histograma = bloque.tipo === "histograma";
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} datos={r} aviso={aviso} pie={carga.estado === "listo" ? textoDeBase(r) : null} avisos={r?.avisos} flotante={detalle}>
      {segunCarga(
        carga,
        (res) => {
          if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
          if (situacion === "sin_cifra") return <EstadoSinCifra titulo={tituloSinCifra(res)} causa={causaDelResultado(res, contexto.minimo)} />;
          // Los tramos van siempre en su orden; las barras de pie, como las barras.
          const filas = histograma ? res.celdas : filasDeBarras(bloque, res, situacion, formato, noSustantivas);
          if (!filas.length) return <EstadoVacio titulo={histograma ? "Sin valores" : "Sin opciones con casos"} />;
          const publicadas = filas.filter((c) => c.estado === "publicable" && c.valor !== null);
          const maximo = histograma ? Math.max(0, ...publicadas.map((c) => c.valor ?? 0)) : 1;
          return (
            <>
              <ol
                className={`tb-columnas${histograma ? " is-histograma" : ""}${situacion === "conteos" ? " is-conteo" : ""}${filas.length > COLUMNAS_DENSAS ? " is-densa" : ""}`}
                style={{ "--tb-columnas": filas.length } as CSSProperties}
                aria-label={histograma ? "Tramos" : "Opciones"}
                data-qa-geometry-group={`columnas-${bloque.id}`}
                data-qa-geometry-contract="equal"
                data-qa-geometry-capacity="owned"
              >
                {filas.map((c, i) => {
                  const vacia = sinCifra(c);
                  const conteo = situacion === "conteos" && !vacia;
                  const alto = !vacia && !conteo && c.valor !== null && maximo > 0 ? Math.max(0, Math.min(1, c.valor / maximo)) : 0;
                  const deLista = !histograma && !vacia && conColoresElegidos(contexto, variable) ? colorDeOpcion(contexto, variable, c.codigo) : null;
                  const estilo: Record<string, string> = { "--tb-alto": alto.toFixed(4) };
                  if (deLista) estilo["--tb-barra"] = deLista;
                  const lector = vacia ? causaCortaDeFila(c, res, contexto.minimo) : conteo || c.valor === null ? formatoCasos(c.n) : formatoConteoYPorcentaje(c.n, c.valor, formato.decimales);
                  const clases = ["tb-columna"];
                  if (vacia) clases.push("is-sin-cifra");
                  if (!histograma && esResidual(c, noSustantivas)) clases.push("is-residual");
                  if (atenuada(resaltado, variable, c.codigo)) clases.push("is-atenuado");
                  const categoria = variable && c.codigo !== null && alResaltar ? { variable, codigo: c.codigo } : null;
                  return (
                    <li key={`${c.codigo ?? "x"}-${i}`} className={clases.join(" ")} style={estilo as CSSProperties} data-ancla={c.codigo ?? undefined} data-qa-geometry-member {...marca({ celda: c, resultado: res, categoria })}>
                      <span className="tb-columna-pista">
                        {vacia ? null : <span className="tb-columna-relleno" aria-hidden="true" />}
                        <span className={`tb-columna-valor${conteo ? " is-conteo" : ""}`} aria-hidden="true">
                          {vacia ? causaCortaDeFila(c, res, contexto.minimo) : conUnidadAparte(textoDelValor(c, conteo, { ...formato, etiquetas: formato.etiquetas === "ambos" ? "porcentaje" : formato.etiquetas }))}
                        </span>
                      </span>
                      <span className="tb-columna-rot" title={c.etiqueta || undefined}>
                        {c.etiqueta || "Sin rótulo"}
                        <span className="tb-solo-lector">{`: ${lector}`}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
              <LeyendaDeEstados texto={leyendaDeFilasSinCifra(res, contexto.minimo)} />
            </>
          );
        },
        bloque,
        contexto.modo,
      )}
    </BloqueMarco>
  );
}

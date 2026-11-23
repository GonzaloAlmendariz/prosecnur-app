/**
 * Dona: las opciones de una pregunta de una opción como anillo, con la mayor
 * en el centro y la leyenda con todas (prototipo aprobado, `bloques.js`, `dona`).
 *
 * Resultado de siempre, sin partes. Tres situaciones, según lo que R publicó:
 * - publicable: un arco por opción con su porcentaje de R; el largo del arco
 *   es ese porcentaje. Una opción sin cifra no tiene arco y la leyenda lo dice;
 * - conteos (base de 5 a 29): no se dibuja el anillo, que sería una
 *   proporción; la leyenda da el número de casos de cada opción (ADR 0151 §7);
 * - sin cifra: el bloque entero lo dice con su causa.
 *
 * "Otros" ocupa el arco de las opciones que reúne; los extremos van en la
 * leyenda, aparte (`grupos.ts`).
 *
 * El texto del centro es HTML sobre el dibujo, no texto de SVG: así sigue la
 * letra por rol de la superficie. No calcula nada.
 */

import type { CSSProperties } from "react";
import type { BloqueProps, Resaltado } from "../modelo/contratoVista";
import { formatoCasos, formatoPorcentaje } from "../modelo/formato";
import type { Celda, Resultado } from "../modelo/tipos";
import { leerFormato } from "../modelo/formatoBloque";
import { atenuada, useDetalleDelBloque } from "./detalleDelBloque";
import { BloqueMarco, segunCarga } from "./BloqueMarco";
import {
  avisoDeConteos,
  causaCortaDeFila,
  causaDelResultado,
  leyendaDeFilasSinCifra,
  situacionDelResultado,
  textoDeBase,
  tituloSinCifra,
} from "./causas";
import { EstadoSinCifra, EstadoVacio, LeyendaDeEstados } from "./estados";
import { esGrupo, filasConGrupos, ID_OTROS } from "./grupos";
import { porcentajeDeCelda } from "./valorDeCelda";
import { TONOS_CATEGORICOS, tonoCategorico } from "./partes";
import { colorDeOpcion } from "./colorDeOpcion";

const RADIO = 40;
const GROSOR = 16;

/** Color de una opción: el de su lista si la pregunta la trae; si no, el categórico de su posición. */
const tono = (contexto: BloqueProps["contexto"], variable: string | null, c: Celda, i: number) =>
  ({ "--tb-tono": colorDeOpcion(contexto, variable, c.codigo) ?? TONOS_CATEGORICOS[tonoCategorico(i)] }) as CSSProperties;

/** Arcos del anillo: inicio y largo en porcentaje del contorno, solo de las opciones con cifra mayor que cero. */
export function arcosDeLaDona(r: Resultado): { celda: Celda; i: number; desde: number; largo: number }[] {
  let acumulado = 0;
  return filasConGrupos(r).opciones.flatMap((celda, i) => {
    if (celda.estado !== "publicable" || celda.valor === null || celda.valor <= 0) return [];
    const largo = Math.min(100 - acumulado, celda.valor * 100);
    const arco = { celda, i, desde: acumulado, largo };
    acumulado += largo;
    return [arco];
  });
}

export function Dona({ bloque, carga, contexto, resaltado, alResaltar }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const situacion = situacionDelResultado(r);
  const aviso = r && situacion === "conteos" ? avisoDeConteos(r) : null;
  const decimales = leerFormato(bloque.aspecto).decimales;
  const variable = bloque.consulta?.variables[0] ?? null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar, decimales);
  const categoriaDe = (c: Celda): Resaltado => (alResaltar && variable && c.codigo !== null ? { variable, codigo: c.codigo } : null);
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} aviso={aviso} pie={carga.estado === "listo" ? textoDeBase(r) : null} avisos={r?.avisos} flotante={detalle}>
      {segunCarga(carga, (res) => {
        if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
        if (situacion === "sin_cifra") return <EstadoSinCifra titulo={tituloSinCifra(res)} causa={causaDelResultado(res, contexto.minimo)} />;
        const arcos = situacion === "publicable" ? arcosDeLaDona(res) : [];
        const mayor = [...arcos].sort((a, b) => b.largo - a.largo)[0];
        const enFoco = resaltado && variable && resaltado.variable === variable ? arcos.find((a) => a.celda.codigo === resaltado.codigo) : undefined;
        const centro = enFoco ?? mayor;
        return (
          <div className={`tb-dona${situacion === "conteos" ? " is-conteo" : ""}`}>
            {situacion === "publicable" ? (
              // El marco cede ancho y alto; el dibujo conserva su proporción dentro (bloques.css).
              <div className="tb-dona-marco">
              <div className="tb-dona-dibujo">
                <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
                  <circle className="tb-dona-pista" cx="50" cy="50" r={RADIO} fill="none" strokeWidth={GROSOR} />
                  {arcos.map((a) => (
                    <circle
                      key={`${a.celda.codigo ?? "x"}-${a.i}`}
                      className={`tb-dona-arco${enFoco && enFoco !== a ? " is-atenuado" : ""}`}
                      style={tono(contexto, variable, a.celda, a.i)}
                      cx="50"
                      cy="50"
                      r={RADIO}
                      fill="none"
                      strokeWidth={GROSOR}
                      pathLength={100}
                      strokeDasharray={`${a.largo.toFixed(3)} ${(100 - a.largo).toFixed(3)}`}
                      strokeDashoffset={(25 - a.desde).toFixed(3)}
                      {...marca({ celda: a.celda, resultado: res, categoria: categoriaDe(a.celda) }, false)}
                    />
                  ))}
                </svg>
                {centro ? (
                  <span className="tb-dona-centro">
                    <b>{formatoPorcentaje(centro.celda.valor, decimales)}</b>
                    <small title={centro.celda.etiqueta || undefined}>{centro.celda.etiqueta}</small>
                  </span>
                ) : null}
              </div>
              </div>
            ) : null}
            <ul className="tb-dona-ley" aria-label="Opciones" data-tb-lista="">
              {[...filasConGrupos(res).opciones, ...filasConGrupos(res).resumen].map((c, i) => {
                const vacia = c.estado === "suprimida" || c.estado === "error";
                const valor = vacia
                  ? causaCortaDeFila(c, res, contexto.minimo)
                  : situacion === "conteos" || c.valor === null
                    ? formatoCasos(c.n)
                    : porcentajeDeCelda(c, decimales);
                return (
                  <li
                    key={`${c.codigo ?? "x"}-${i}`}
                    className={
                      [vacia ? "is-sin-cifra" : "", esGrupo(c) && c.codigo !== ID_OTROS ? "is-grupo" : "", atenuada(resaltado, variable, c.codigo) ? "is-atenuado" : ""]
                        .filter(Boolean)
                        .join(" ") || undefined
                    }
                    style={tono(contexto, variable, c, i)}
                    {...marca({ celda: c, resultado: res, categoria: categoriaDe(c) })}
                  >
                    <i aria-hidden="true" />
                    <span className="tb-dona-ley-rot" title={c.etiqueta || undefined}>{c.etiqueta || "Sin rótulo"}</span>
                    <b className={situacion === "conteos" || vacia ? "is-conteo" : undefined}>{valor}</b>
                  </li>
                );
              })}
            </ul>
            <LeyendaDeEstados texto={leyendaDeFilasSinCifra(res, contexto.minimo)} />
          </div>
        );
      }, bloque, contexto.modo)}
    </BloqueMarco>
  );
}

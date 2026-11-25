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

import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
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
import { agruparDona, ROTULO_OTRAS } from "./donaConOtras";
import { CAJA_CON_LLAMADAS, GROSOR_CON_LLAMADAS, llamadasDeLaDona, RADIO_CON_LLAMADAS } from "./llamadasDeLaDona";

const RADIO = 40;
const GROSOR = 16;

/** Color de una opción: el de su lista si la pregunta la trae; si no, el categórico que le tocó (`indice`). */
const tono = (contexto: BloqueProps["contexto"], variable: string | null, c: Celda, indice: number) =>
  ({ "--tb-tono": colorDeOpcion(contexto, variable, c.codigo) ?? TONOS_CATEGORICOS[tonoCategorico(indice)] }) as CSSProperties;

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

/**
 * ¿El marco deja sitio para las llamadas? El dibujo con llamadas es 3 a 2: se ponen si con él el anillo conserva al
 * menos el 55 % del tamaño que tendría sin ellas (el del prototipo ocupa algo menos de la mitad de su caja) y el dibujo
 * mide 150 px de alto o más. Sin medida (DOM de pruebas), no.
 */
export function caben(ancho: number, alto: number, tope = 440): boolean {
  if (ancho <= 0 || alto <= 0) return false;
  const sin = Math.min(ancho, alto, tope) * ((RADIO + GROSOR / 2) / 50);
  const lado = Math.min(alto, ancho / 1.5, tope);
  const con = lado * ((RADIO_CON_LLAMADAS + GROSOR_CON_LLAMADAS / 2) / 50);
  return con >= 0.55 * sin && lado >= 150;
}

/** Mide el marco de la dona. */
function useCaja(): [RefObject<HTMLDivElement>, { w: number; h: number }] {
  const ref = useRef<HTMLDivElement>(null);
  const [caja, setCaja] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const medir = () => setCaja((c) => (c.w === el.clientWidth && c.h === el.clientHeight ? c : { w: el.clientWidth, h: el.clientHeight }));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, caja];
}

export function Dona({ bloque, carga, contexto, resaltado, alResaltar }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const situacion = situacionDelResultado(r);
  const aviso = r && situacion === "conteos" ? avisoDeConteos(r) : null;
  const decimales = leerFormato(bloque.aspecto).decimales;
  const variable = bloque.consulta?.variables[0] ?? null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar, decimales);
  // Trama del arco "Otras opciones": un tono neutro con rayas, distinto de todos los de la paleta.
  const trama = `tb-dona-trama-${useId().replace(/:/g, "")}`;
  const [marco, caja] = useCaja();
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
        const { opciones, resumen } = filasConGrupos(res);
        // Más opciones que tonos distintos: las menores se reúnen en un arco (solo el dibujo y su leyenda).
        const grupo = agruparDona(arcos, tonoCategorico, opciones.some((c) => !!colorDeOpcion(contexto, variable, c.codigo)));
        // Reunidas: las del arco "Otras opciones" y, si lo hay, las que no tienen arco (sin cifra o en cero).
        const vaAOtras = (i: number) => grupo.reunidas.has(i) || (grupo.reunidas.size > 0 && !grupo.tonoDe.has(i));
        const conservadas = opciones.map((c, i) => ({ c, i })).filter((o) => !vaAOtras(o.i));
        const reunidas = opciones.map((c, i) => ({ c, i })).filter((o) => vaAOtras(o.i));
        // Llamadas con la cifra de cada porción alrededor del anillo, cuando el marco deja sitio (prototipo).
        const conLlamadas = caben(caja.w, caja.h) && grupo.arcos.length > 1;
        const radio = conLlamadas ? RADIO_CON_LLAMADAS : RADIO;
        const grosor = conLlamadas ? GROSOR_CON_LLAMADAS : GROSOR;
        const llamadas = conLlamadas ? llamadasDeLaDona(grupo.arcos) : [];
        const atenuadaLlamada = (clave: string) => !!enFoco && grupo.arcos.find((x) => x.clave === clave)?.celda !== enFoco.celda;
        const fila = (c: Celda, i: number, clase: string | null, indiceDeTono: number | null) => {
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
                [vacia ? "is-sin-cifra" : "", clase ?? "", esGrupo(c) && c.codigo !== ID_OTROS ? "is-grupo" : "", atenuada(resaltado, variable, c.codigo) ? "is-atenuado" : ""]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
              style={indiceDeTono === null ? undefined : tono(contexto, variable, c, indiceDeTono)}
              {...marca({ celda: c, resultado: res, categoria: categoriaDe(c) })}
            >
              <i aria-hidden="true" />
              <span className="tb-dona-ley-rot" title={c.etiqueta || undefined}>{c.etiqueta || "Sin rótulo"}</span>
              <b className={situacion === "conteos" || vacia ? "is-conteo" : undefined}>{valor}</b>
            </li>
          );
        };
        return (
          <div className={`tb-dona${situacion === "conteos" ? " is-conteo" : ""}`}>
            {situacion === "publicable" ? (
              // El marco cede ancho y alto; el dibujo conserva su proporción dentro (bloques.css).
              <div className="tb-dona-marco" ref={marco}>
              <div className={`tb-dona-dibujo${conLlamadas ? " con-llamadas" : ""}`}>
                <svg viewBox={conLlamadas ? `${CAJA_CON_LLAMADAS.x} 0 ${CAJA_CON_LLAMADAS.ancho} ${CAJA_CON_LLAMADAS.alto}` : "0 0 100 100"} aria-hidden="true" focusable="false">
                  {grupo.reunidas.size ? (
                    <defs>
                      <pattern id={trama} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                        <rect className="tb-dona-trama-fondo" width="3" height="3" />
                        <rect className="tb-dona-trama-raya" width="1.2" height="3" />
                      </pattern>
                    </defs>
                  ) : null}
                  <circle className="tb-dona-pista" cx="50" cy="50" r={radio} fill="none" strokeWidth={grosor} />
                  {grupo.arcos.map((a) =>
                    a.celda ? (
                      <circle
                        key={a.clave}
                        className={`tb-dona-arco${enFoco && enFoco.celda !== a.celda ? " is-atenuado" : ""}`}
                        style={tono(contexto, variable, a.celda, a.tono ?? a.i)}
                        cx="50"
                        cy="50"
                        r={radio}
                        fill="none"
                        strokeWidth={grosor}
                        pathLength={100}
                        strokeDasharray={`${a.largo.toFixed(3)} ${(100 - a.largo).toFixed(3)}`}
                        strokeDashoffset={(25 - a.desde).toFixed(3)}
                        {...marca({ celda: a.celda, resultado: res, categoria: categoriaDe(a.celda) }, false)}
                      />
                    ) : (
                      <circle
                        key={a.clave}
                        className={`tb-dona-arco is-otras${enFoco ? " is-atenuado" : ""}`}
                        style={{ stroke: `url(#${trama})` }}
                        cx="50"
                        cy="50"
                        r={radio}
                        fill="none"
                        strokeWidth={grosor}
                        pathLength={100}
                        strokeDasharray={`${a.largo.toFixed(3)} ${(100 - a.largo).toFixed(3)}`}
                        strokeDashoffset={(25 - a.desde).toFixed(3)}
                      />
                    ),
                  )}
                  {llamadas.map((l) => (
                    <polyline key={l.clave} className={`tb-dona-guia${atenuadaLlamada(l.clave) ? " is-atenuado" : ""}`} points={l.guia.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ")} />
                  ))}
                </svg>
                {llamadas.map((l) => {
                  const a = grupo.arcos.find((x) => x.clave === l.clave);
                  return a ? (
                    <span
                      key={l.clave}
                      className={`tb-dona-llamada${atenuadaLlamada(l.clave) ? " is-atenuado" : ""}`}
                      data-lado={l.lado}
                      aria-hidden="true"
                      style={{ left: `${(((l.x - CAJA_CON_LLAMADAS.x) / CAJA_CON_LLAMADAS.ancho) * 100).toFixed(2)}%`, top: `${l.y.toFixed(2)}%` }}
                    >
                      {formatoPorcentaje(a.largo / 100, decimales)}
                    </span>
                  ) : null;
                })}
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
              {conservadas.map(({ c, i }) => fila(c, i, null, grupo.tonoDe.get(i) ?? i))}
              {reunidas.length ? (
                <li className="tb-dona-otras" key="otras">
                  <i aria-hidden="true" />
                  <span className="tb-dona-ley-rot">{ROTULO_OTRAS}</span>
                  <b>{formatoPorcentaje(grupo.largoReunido / 100, decimales)}</b>
                </li>
              ) : null}
              {reunidas.map(({ c, i }) => fila(c, i, "is-reunida", null))}
              {resumen.map((c, j) => fila(c, opciones.length + j, null, opciones.length + j))}
            </ul>
            <LeyendaDeEstados texto={leyendaDeFilasSinCifra(res, contexto.minimo)} />
          </div>
        );
      }, bloque, contexto.modo)}
    </BloqueMarco>
  );
}

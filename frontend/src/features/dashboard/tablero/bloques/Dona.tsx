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

import { useCallback, useId, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { BloqueProps, Resaltado } from "../modelo/contratoVista";
import { formatoCasos, formatoPorcentaje } from "../modelo/formato";
import type { Celda, Resultado } from "../modelo/tipos";
import { ordenarCeldas, type OrdenDeFilas } from "../modelo/formatoBloque";
import { atenuada, useDetalleDelBloque } from "./detalleDelBloque";
import { BloqueMarco, formatoDelBloque, segunCarga } from "./BloqueMarco";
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
import { agruparDona, ROTULO_OTRAS, type ArcoDibujado } from "./donaConOtras";
import { CAJA_CON_LLAMADAS, GROSOR_CON_LLAMADAS, llamadasDeLaDona, MINIMO_CON_LLAMADA, RADIO_CON_LLAMADAS } from "./llamadasDeLaDona";
import { useValoresQueViajan } from "./animacion/useValoresQueViajan";
import { conCifraPrincipalActiva } from "../modelo/estiloDeBloque";
import { cifraPrincipalDe } from "./cifraPrincipal";
import { CifraPrincipal } from "./CifraPrincipalDelBloque";
import { noSustantivasDe, residualesAlFinal } from "./opcionesResiduales";
import { varianteDelBloque } from "../modelo/varianteDeBloque";

const RADIO = 40;
/** Hueco del anillo, en % del contorno, que solo viene del redondeo de sus porcentajes. */
const MUESCA_DE_REDONDEO = 0.3;
const GROSOR = 16;

/** Color de una opción: el de su lista si la pregunta la trae; si no, el categórico que le tocó (`indice`). */
const tono = (contexto: BloqueProps["contexto"], variable: string | null, c: Celda, indice: number) =>
  ({ "--tb-tono": colorDeOpcion(contexto, variable, c.codigo) ?? TONOS_CATEGORICOS[tonoCategorico(indice)] }) as CSSProperties;

/**
 * Contorno de una porción: el arco de `desde` a `desde + largo` (en % de la vuelta, desde arriba), en dos mitades para que
 * también valga la vuelta entera. Es un arco propio y no un círculo con trazo discontinuo: Chromium cortaba en diagonal el
 * comienzo de algunos trazos y, en la torta, deformaba las porciones chicas.
 */
export function contornoDeArco(desde: number, largo: number, radio: number): string {
  const en = (pct: number) => {
    const a = (pct / 100) * 2 * Math.PI - Math.PI / 2;
    return `${(50 + radio * Math.cos(a)).toFixed(3)} ${(50 + radio * Math.sin(a)).toFixed(3)}`;
  };
  const tramo = `A${radio} ${radio} 0 0 1`;
  return `M${en(desde)} ${tramo} ${en(desde + largo / 2)} ${tramo} ${en(desde + largo)}`;
}

/**
 * Las opciones en el orden del formato del bloque (`leerFormato(...).orden`, como las barras), cada una con su posición
 * en el cuestionario (`i`): de ella salen su color y su clave, así que ordenar no le cambia el color a ninguna.
 */
export function opcionesEnOrden(r: Resultado, orden: OrdenDeFilas = "cuestionario", noSustantivas: ReadonlySet<string> = new Set()): { c: Celda; i: number }[] {
  const opciones = filasConGrupos(r).opciones;
  // Las residuales ("Otros", "No sabe") cierran el anillo y la leyenda en cualquier orden, como en las barras.
  return residualesAlFinal(ordenarCeldas(opciones, orden), noSustantivas, opciones).map((c) => ({ c, i: opciones.indexOf(c) }));
}

/** Arcos del anillo, en el orden del formato: inicio y largo en porcentaje del contorno, de las opciones con cifra mayor que cero. */
export function arcosDeLaDona(r: Resultado, orden: OrdenDeFilas = "cuestionario", noSustantivas: ReadonlySet<string> = new Set()): { celda: Celda; i: number; desde: number; largo: number }[] {
  let acumulado = 0;
  return opcionesEnOrden(r, orden, noSustantivas).flatMap(({ c: celda, i }) => {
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

/**
 * Las cifras van todas en un solo lugar: alrededor del anillo solo si cada fila de la leyenda que dice una cifra lleva su
 * llamada. Si alguna se queda sin ella (una porción chica, las opciones reunidas en "Otras opciones", las respuestas fuera
 * del anillo), todas van en la leyenda: una cifra suelta lejos de su fila no se lee como de ella.
 */
export function cifrasAlrededor(filasConCifra: readonly string[], conLlamada: ReadonlySet<string>): boolean {
  return filasConCifra.length > 1 && filasConCifra.every((k) => conLlamada.has(k));
}

/**
 * Ancho del cuerpo desde el que la leyenda va a la derecha del dibujo, con su cifra (ítem 16 del checklist del
 * 2026-11-26). El mismo corte que la hoja (`bloques.css`, `@container tbcuerpo (max-width: 460px)`): más angosta, la
 * leyenda va en fila debajo y la cifra, si cabe, junto a cada porción.
 */
export const ANCHO_LEYENDA_AL_LADO = 460;

/** ¿La leyenda va a la derecha del dibujo? Sin medida (DOM de pruebas), no. */
export function leyendaAlLado(ancho: number): boolean {
  return ancho > ANCHO_LEYENDA_AL_LADO;
}

/**
 * Mide el marco de la dona. El marco aparece cuando llegan las cifras (mientras carga no se dibuja): se mide desde que
 * existe, no solo al montar el bloque. Medido solo al montar, una dona que se montó cargando nunca se medía y se dibujaba
 * distinta según cómo se llegó a ella.
 */
function useCaja(): [RefObject<HTMLDivElement>, (el: HTMLDivElement | null) => void, { w: number; h: number }] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const poner = useCallback((n: HTMLDivElement | null) => {
    ref.current = n;
    setEl(n);
  }, []);
  const [caja, setCaja] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const medir = () => setCaja((c) => (c.w === el.clientWidth && c.h === el.clientHeight ? c : { w: el.clientWidth, h: el.clientHeight }));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [ref, poner, caja];
}

/** Clave con que una porción viaja de un reparto al siguiente: el código de su opción, nunca su posición. */
export function claveDeViaje(a: Pick<ArcoDibujado, "clave" | "celda">): string {
  if (!a.celda) return "otras";
  return a.celda.codigo !== null ? `c:${a.celda.codigo}` : `e:${a.celda.etiqueta}`;
}

/**
 * Arcos que se dibujan en este cuadro: los del reparto nuevo y los que se van, con el largo que llevan en el viaje y
 * seguidos unos de otros en el anillo. Un arco que ya llegó a cero no se dibuja.
 */
export function arcosDelCuadro(orden: readonly string[], largos: ReadonlyMap<string, number>, conocidos: ReadonlyMap<string, ArcoDibujado>): ArcoDibujado[] {
  let acumulado = 0;
  return orden.flatMap((clave) => {
    const base = conocidos.get(clave);
    const largo = Math.max(0, Math.min(100 - acumulado, largos.get(clave) ?? 0));
    if (!base || largo <= 0.001) return [];
    const arco = { ...base, clave, desde: acumulado, largo };
    acumulado += largo;
    return [arco];
  });
}

/**
 * Lo que falta para cerrar el anillo por el redondeo de los porcentajes (pueden sumar 99.9): se le suma al trazo de la
 * última porción, nunca a su cifra. Con una opción sin cifra el hueco es de ella y se queda, por chico que sea.
 */
export function cierreDelAnillo(arcos: readonly Pick<ArcoDibujado, "largo">[], opciones: readonly Pick<Celda, "estado" | "valor">[]): number {
  if (!arcos.length || opciones.some((c) => c.estado !== "publicable" || c.valor === null)) return 0;
  const falta = 100 - arcos.reduce((t, a) => t + a.largo, 0);
  return falta > 0 && falta <= MUESCA_DE_REDONDEO ? falta : 0;
}

/** El rótulo del centro solo se escribe si cabe entero en sus dos líneas; si no, el centro lleva solo la cifra. */
function useCentroCabe(rotulo: string | null, w: number, h: number): [RefObject<HTMLElement>, boolean] {
  const ref = useRef<HTMLElement>(null);
  const [cabe, setCabe] = useState(true);
  useLayoutEffect(() => {
    setCabe(true);
  }, [rotulo, w, h]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !cabe || el.clientHeight <= 0) return;
    if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) setCabe(false);
  });
  return [ref, cabe];
}

export function Dona({ bloque, carga, contexto, resaltado, alResaltar }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const situacion = situacionDelResultado(r);
  const aviso = r && situacion === "conteos" ? avisoDeConteos(r) : null;
  const { decimales, orden } = formatoDelBloque(bloque, contexto);
  const variable = bloque.consulta?.variables[0] ?? null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar, decimales);
  // Trama del arco "Otras opciones": un tono neutro con rayas, distinto de todos los de la paleta.
  const trama = `tb-dona-trama-${useId().replace(/:/g, "")}`;
  const [marco, ponerMarco, caja] = useCaja();
  const [, ponerRaiz, raiz] = useCaja();
  const categoriaDe = (c: Celda): Resaltado => (alResaltar && variable && c.codigo !== null ? { variable, codigo: c.codigo } : null);
  // El reparto que se dibuja y, con otro filtro, el viaje de cada porción desde su largo anterior (por su código).
  const publicado = r && situacion === "publicable" ? r : null;
  const grupo = publicado
    ? agruparDona(arcosDeLaDona(publicado, orden, noSustantivasDe(contexto, variable)), tonoCategorico, filasConGrupos(publicado).opciones.some((c) => !!colorDeOpcion(contexto, variable, c.codigo)))
    : null;
  const conocidos = useRef(new Map<string, ArcoDibujado>());
  const objetivo = (grupo?.arcos ?? []).map((a) => [claveDeViaje(a), a.largo] as const);
  for (const a of grupo?.arcos ?? []) conocidos.current.set(claveDeViaje(a), a);
  const viaje = useValoresQueViajan(objetivo, contexto.movimientoReducido, marco);
  const finales = new Map(objetivo);
  const centroDe = (res: Resultado) => {
    const arcos = arcosDeLaDona(res, orden, noSustantivasDe(contexto, variable));
    const mayor = [...arcos].sort((a, b) => b.largo - a.largo)[0];
    const enFoco = resaltado && variable && resaltado.variable === variable ? arcos.find((a) => a.celda.codigo === resaltado.codigo) : undefined;
    return { enFoco, centro: enFoco ?? mayor };
  };
  const rotuloDelCentro = publicado ? (centroDe(publicado).centro?.celda.etiqueta ?? null) : null;
  const [centroRef, centroCabe] = useCentroCabe(rotuloDelCentro, caja.w, caja.h);
  const principal = conCifraPrincipalActiva(bloque) && publicado && contexto.modo !== "lamina" ? cifraPrincipalDe(publicado, noSustantivasDe(contexto, variable), decimales) : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} datos={r} aviso={aviso} pie={carga.estado === "listo" ? textoDeBase(r) : null} avisos={r?.avisos} flotante={detalle} principal={principal ? <CifraPrincipal datos={principal} /> : null}>
      {segunCarga(carga, (res) => {
        if (!res) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene una pregunta elegida." />;
        if (situacion === "sin_cifra") return <EstadoSinCifra titulo={tituloSinCifra(res)} causa={causaDelResultado(res, contexto.minimo)} />;
        const { enFoco, centro } = centroDe(res);
        const { resumen } = filasConGrupos(res);
        const enOrden = opcionesEnOrden(res, orden, noSustantivasDe(contexto, variable));
        // Más opciones que tonos distintos: las menores se reúnen en un arco (solo el dibujo y su leyenda).
        const g = grupo ?? agruparDona([], tonoCategorico, false);
        // Reunidas: las del arco "Otras opciones" y, si lo hay, las que no tienen arco (sin cifra o en cero).
        const vaAOtras = (i: number) => g.reunidas.has(i) || (g.reunidas.size > 0 && !g.tonoDe.has(i));
        const conservadas = enOrden.filter((o) => !vaAOtras(o.i));
        const reunidas = enOrden.filter((o) => vaAOtras(o.i));
        // Lo que se ve en este cuadro: el reparto final o, mientras viaja, el largo que lleva cada porción.
        const dibujados = arcosDelCuadro(viaje.orden, viaje.valores, conocidos.current);
        const cierre = cierreDelAnillo(dibujados, enOrden.map((o) => o.c));
        const contorno = (a: ArcoDibujado) => contornoDeArco(a.desde, a.largo + (a === dibujados[dibujados.length - 1] ? cierre : 0), radio);
        // Llamadas con la cifra de cada porción alrededor del anillo, cuando el marco deja sitio (prototipo). Cuáles
        // llevan llamada se decide sobre el reparto final; su lugar y su cifra, sobre el cuadro.
        // El arco reunido no lleva llamada: su cifra sería la suma de las reunidas, que el navegador no escribe.
        const llevaLlamada = (clave: string) => clave !== "otras" && (finales.get(clave) ?? 0) >= MINIMO_CON_LLAMADA;
        const filasConCifra = [...conservadas, ...reunidas].map(({ c }) => claveDeViaje({ clave: "", celda: c })).concat(resumen.map((c) => claveDeViaje({ clave: "", celda: c })));
        // Con la leyenda a la derecha la cifra va en ella: alrededor del anillo se repetiría al lado.
        const conLlamadas = !leyendaAlLado(raiz.w) && caben(caja.w, caja.h) && g.arcos.length > 1 && cifrasAlrededor(filasConCifra, new Set(g.arcos.map(claveDeViaje).filter(llevaLlamada)));
        // La torta (`aspecto.variante`, `modelo/varianteDeBloque.ts`) es la dona sin hueco: el mismo borde exterior, con el
        // trazo que llega al centro. Sin hueco no hay cifra al centro: cada porción la dice en su llamada o en la leyenda.
        const torta = varianteDelBloque(bloque) === "torta";
        const exterior = (conLlamadas ? RADIO_CON_LLAMADAS : RADIO) + (conLlamadas ? GROSOR_CON_LLAMADAS : GROSOR) / 2;
        const radio = torta ? exterior / 2 : conLlamadas ? RADIO_CON_LLAMADAS : RADIO;
        const grosor = torta ? exterior : conLlamadas ? GROSOR_CON_LLAMADAS : GROSOR;
        const llamadas = conLlamadas ? llamadasDeLaDona(dibujados, (a) => llevaLlamada(a.clave)) : [];
        // Se comparan por la clave de su opción: las celdas del cuadro pueden venir de otro objeto del mismo resultado.
        const conCifraAlrededor = new Set(llamadas.map((l) => l.clave));
        const claveEnFoco = enFoco ? claveDeViaje({ clave: "", celda: enFoco.celda }) : null;
        // En foco, el centro dice la cifra de la porción: esa porción no la repite en su llamada ni en su guía.
        const llamadasVisibles = llamadas.filter((l) => l.clave !== claveEnFoco);
        const atenuadaLlamada = (clave: string) => claveEnFoco !== null && clave !== claveEnFoco;
        const fila = (c: Celda, i: number, clase: string | null, indiceDeTono: number | null) => {
          const vacia = c.estado === "suprimida" || c.estado === "error";
          const valor = vacia
            ? causaCortaDeFila(c, res, contexto.minimo)
            : situacion === "conteos" || c.valor === null
              ? formatoCasos(c.n)
              : porcentajeDeCelda(c, decimales);
          // La cifra ya está junto a su porción: la leyenda no la repite a la vista, pero la sigue diciendo al lector.
          const repetida = conCifraAlrededor.has(claveDeViaje({ clave: "", celda: c }));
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
              <b className={[situacion === "conteos" || vacia ? "is-conteo" : "", repetida ? "tb-solo-lector" : ""].filter(Boolean).join(" ") || undefined}>{valor}</b>
            </li>
          );
        };
        const enCentro = centro ? viaje.valores.get(claveDeViaje({ clave: "", celda: centro.celda })) : undefined;
        return (
          <div ref={ponerRaiz} className={`tb-dona${situacion === "conteos" ? " is-conteo" : ""}${llamadas.length ? " con-llamadas" : ""}${torta ? " is-torta" : ""}`}>
            {situacion === "publicable" ? (
              // El marco cede ancho y alto; el dibujo conserva su proporción dentro (bloques.css).
              <div className="tb-dona-marco" ref={ponerMarco}>
              <div className={`tb-dona-dibujo${conLlamadas ? " con-llamadas" : ""}`}>
                <svg viewBox={conLlamadas ? `${CAJA_CON_LLAMADAS.x} 0 ${CAJA_CON_LLAMADAS.ancho} ${CAJA_CON_LLAMADAS.alto}` : "0 0 100 100"} aria-hidden="true" focusable="false">
                  {g.reunidas.size || dibujados.some((a) => !a.celda) ? (
                    <defs>
                      <pattern id={trama} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                        <rect className="tb-dona-trama-fondo" width="3" height="3" />
                        <rect className="tb-dona-trama-raya" width="1.2" height="3" />
                      </pattern>
                    </defs>
                  ) : null}
                  <circle className="tb-dona-pista" cx="50" cy="50" r={radio} fill="none" strokeWidth={grosor} />
                  {dibujados.map((a) =>
                    a.celda ? (
                      <path
                        key={a.clave}
                        className={`tb-dona-arco${claveEnFoco !== null && claveEnFoco !== a.clave ? " is-atenuado" : ""}`}
                        data-clave={a.clave}
                        data-cmp-desde={a.desde.toFixed(3)}
                        style={tono(contexto, variable, a.celda, a.tono ?? a.i)}
                        d={contorno(a)}
                        r={radio}
                        fill="none"
                        strokeWidth={grosor}
                        data-cmp-largo={a.largo.toFixed(3)}
                        {...marca({ celda: a.celda, resultado: res, categoria: categoriaDe(a.celda) }, false)}
                      />
                    ) : (
                      <path
                        key={a.clave}
                        className={`tb-dona-arco is-otras${claveEnFoco !== null ? " is-atenuado" : ""}`}
                        data-clave={a.clave}
                        data-cmp-desde={a.desde.toFixed(3)}
                        style={{ stroke: `url(#${trama})` }}
                        d={contorno(a)}
                        r={radio}
                        fill="none"
                        strokeWidth={grosor}
                        data-cmp-largo={a.largo.toFixed(3)}
                      />
                    ),
                  )}
                  {llamadasVisibles.map((l) => (
                    <polyline key={l.clave} className={`tb-dona-guia${atenuadaLlamada(l.clave) ? " is-atenuado" : ""}`} points={l.guia.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ")} />
                  ))}
                </svg>
                {llamadasVisibles.map((l) => {
                  const a = dibujados.find((x) => x.clave === l.clave);
                  return a ? (
                    <span
                      key={l.clave}
                      className={`tb-dona-llamada${atenuadaLlamada(l.clave) ? " is-atenuado" : ""}`}
                      data-lado={l.lado}
                      data-clave={l.clave}
                      aria-hidden="true"
                      style={{ left: `${(((l.x - CAJA_CON_LLAMADAS.x) / CAJA_CON_LLAMADAS.ancho) * 100).toFixed(2)}%`, top: `${l.y.toFixed(2)}%` }}
                    >
                      {formatoPorcentaje(a.largo / 100, decimales)}
                    </span>
                  ) : null;
                })}
                {centro && !torta ? (
                  <span className="tb-dona-centro">
                    <b>{formatoPorcentaje(viaje.enCurso && enCentro !== undefined ? enCentro / 100 : centro.celda.valor, decimales)}</b>
                    {centroCabe && centro.celda.etiqueta ? (
                      <small ref={centroRef} title={centro.celda.etiqueta || undefined}>{centro.celda.etiqueta}</small>
                    ) : null}
                  </span>
                ) : null}
              </div>
              </div>
            ) : null}
            <ul className="tb-dona-ley" aria-label="Opciones" data-tb-lista="">
              {conservadas.map(({ c, i }) => fila(c, i, null, g.tonoDe.get(i) ?? i))}
              {reunidas.length ? (
                <li className="tb-dona-otras" key="otras">
                  <i aria-hidden="true" />
                  {/* Sin porcentaje: sería una suma hecha en el navegador. Cada opción reunida sigue abajo con su cifra. */}
                  <span className="tb-dona-ley-rot">{`${ROTULO_OTRAS} (${reunidas.length})`}</span>
                </li>
              ) : null}
              {reunidas.map(({ c, i }) => fila(c, i, "is-reunida", null))}
              {resumen.map((c, j) => fila(c, enOrden.length + j, null, enOrden.length + j))}
            </ul>
            <LeyendaDeEstados texto={leyendaDeFilasSinCifra(res, contexto.minimo)} />
          </div>
        );
      }, bloque, contexto.modo)}
    </BloqueMarco>
  );
}

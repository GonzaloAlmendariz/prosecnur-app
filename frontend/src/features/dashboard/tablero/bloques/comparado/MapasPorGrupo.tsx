/**
 * Mapa comparado en paneles (tanda 6 del diseño de comparar gráficos; prototipo `dibujo-plano.js`, `mapaPaneles`,
 * captura `01-hoja-mapa`): el Total primero, más chico y separado por un filete; a su derecha, un mapa por grupo, todos
 * del mismo tamaño, que llenan el ancho y el alto del lugar (un bloque no deja vacío interior). Cada área lleva su
 * nombre y su cifra cuando caben; si no, solo la cifra (el nombre va en el detalle y en la tabla equivalente). Una sola
 * leyenda abajo: las clases de color salen de las cifras de todos los mapas juntos, así un mismo tono es la misma cifra
 * en cualquier panel.
 *
 * Las cifras de cada grupo son las del mapa pedido por id con el grupo como filtro declarado (consulta M); en la
 * cobertura, la parte de la muestra del grupo en cada área. Un área con base pequeña va con trama.
 *
 * Lo que no se afirma (sección 6): diferencias en áreas con base chica; el tamaño del área engaña. Dibuja con la
 * proyección del tablero (`modelo/proyeccion.ts`) y las clases del mapa (`mapaClases.ts`); no calcula ninguna cifra.
 */

import { useId, useMemo, type CSSProperties } from "react";
import type { BloqueProps, ContextoDeBloque } from "../../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoPorcentaje } from "../../modelo/formato";
import { vistaDelEstudio, type AreaDelMapa, type GeoDelTablero } from "../../modelo/geo";
import { cajaDeAnillos, caminoDeAnillos, proyectar, type Proyeccion } from "../../modelo/proyeccion";
import type { AreaDelResultado, TerritorioDelResultado } from "../../modelo/tipos";
import { BloqueMarco } from "../BloqueMarco";
import { EstadoVacio } from "../estados";
import { claseDe, clasesDelMapa, colorDeTono, textoDeClase, type ClaseDelMapa } from "../mapaClases";
import { TablaEquivalente } from "../Tabla";
import { datosDePartes, rotuloDelTotal, type ListoPorPartes } from "./formaPorPartes";
import { PanelesPorGrupo, type PanelDeGrupo } from "./PanelesPorGrupo";
import { DefinicionDeTrama, NotasDelComparado } from "./piezas";
import "./paneles.css";

/** La cifra de un área que se compara: en la cobertura, la parte de la muestra; en un resultado, su cifra publicada. */
export function cifraDelArea(a: AreaDelResultado, t: TerritorioDelResultado): number | null {
  if (a.estado === "sin_casos") return null;
  return a.estado === "publicable" || t.cifra?.tipo === "cobertura" ? a.valor : null;
}

const esPromedio = (t: TerritorioDelResultado) => t.cifra?.tipo === "promedio";
const textoDe = (v: number, t: TerritorioDelResultado) => (esPromedio(t) ? formatoDecimal(v, 2) : formatoPorcentaje(v));
const ANCHO = 600;

/**
 * Letra de los rótulos de un área, en unidades de lámina, como el prototipo (`unMapa`): crece con el mapa entre 14 y 22
 * (la cifra) y entre 14 y 17 (el nombre). `ancho`: lo que mide el mapa en la lámina.
 */
export function letraDelMapa(ancho: number): { cifra: number; nombre: number } {
  const esc = ancho / 534;
  return { cifra: Math.max(14, Math.min(22, 24 * esc)), nombre: Math.max(14, Math.min(17, 20 * esc)) };
}

/** ¿Cabe el nombre del área sobre su cifra? En unidades del dibujo: su ancho y su alto, y la letra de cada rótulo. */
export const cabeElNombre = (nombre: string, area: { w: number; h: number }, letra: { cifra: number; nombre: number }): boolean =>
  nombre.length * 0.56 * letra.nombre <= area.w * 0.86 && area.h >= 2.3 * letra.cifra;

/** Letra mínima, en píxeles, de un rótulo sobre un mapa de panel: por debajo no se lee y el área va sin rótulo. */
export const LETRA_MINIMA_PX = 10;

type Rotulo = { ubigeo: string; titulo: string; nombre: string | null; cifra: string; oscura: string; x: number; yNombre: number; yCifra: number; letra: { cifra: number; nombre: number } };

/**
 * Rótulos de un mapa de panel, legibles y sin pisarse: cada área lleva su cifra (y su nombre si cabe) solo si la letra
 * llega a `LETRA_MINIMA_PX` en pantalla y su caja no pisa la de un rótulo ya puesto. Las áreas grandes van primero. Un
 * área sin rótulo conserva su cifra en el detalle del puntero y en la tabla equivalente.
 */
export function rotulosDelPanel(
  estudio: readonly AreaDelMapa[],
  porUbigeo: ReadonlyMap<string, AreaDelResultado>,
  t: TerritorioDelResultado,
  clases: readonly ClaseDelMapa[],
  p: Proyeccion,
  anchoEnLamina: number,
  conNombres: boolean,
  insuficiente = 0,
): Rotulo[] {
  const porUnidad = ANCHO / Math.max(1, anchoEnLamina);
  const minimo = LETRA_MINIMA_PX * porUnidad;
  const enLamina = letraDelMapa(anchoEnLamina);
  const candidatos = estudio.flatMap((g) => {
    const a = porUbigeo.get(g.ubigeo);
    const c = a ? (a.centro ?? g.centro) : null;
    const k = cajaDeAnillos(g.anillos);
    if (!a || !c || !k) return [];
    const v = cifraDelArea(a, t);
    // Un área con base pequeña no lleva cifra escrita: su porcentaje no se compara (va con trama y en el detalle).
    if (v === null || areaChica(a, t, insuficiente)) return [];
    const area = { w: Math.abs(p.x(k[2]) - p.x(k[0])), h: Math.abs(p.y(k[1]) - p.y(k[3])) };
    const letra = { cifra: Math.min(enLamina.cifra * porUnidad, Math.max(9, area.w * 0.3)), nombre: enLamina.nombre * porUnidad };
    if (letra.cifra < minimo) return [];
    const nombre = (a.etiqueta ?? "").trim() || g.nombre;
    const conNombre = conNombres && letra.nombre >= minimo && cabeElNombre(nombre, area, letra);
    const i = claseDe(v, clases);
    const x = p.x(c[0]);
    const y = p.y(c[1]);
    const cifra = textoDe(v, t);
    const ancho = Math.max(cifra.length * 0.6 * letra.cifra, conNombre ? nombre.length * 0.56 * letra.nombre : 0);
    const alto = conNombre ? letra.cifra * 1.2 + letra.nombre * 1.2 : letra.cifra * 1.2;
    const rotulo: Rotulo = {
      ubigeo: g.ubigeo,
      titulo: `${nombre}: ${cifra}`,
      nombre: conNombre ? nombre : null,
      cifra,
      oscura: i >= 0 && clases[i].tono >= 4 ? " is-oscura" : "",
      x,
      yNombre: y - letra.cifra * 0.55,
      yCifra: conNombre ? y + letra.cifra * 0.6 : y,
      letra,
    };
    return [{ rotulo, tam: area.w * area.h, caja: { x0: x - ancho / 2, x1: x + ancho / 2, y0: y - alto / 2, y1: y + alto / 2 } }];
  });
  const puestos: { x0: number; x1: number; y0: number; y1: number }[] = [];
  const pisa = (b: { x0: number; x1: number; y0: number; y1: number }) => puestos.some((q) => b.x0 < q.x1 && q.x0 < b.x1 && b.y0 < q.y1 && q.y0 < b.y1);
  return [...candidatos]
    .sort((a, b) => b.tam - a.tam)
    .flatMap((c) => {
      if (pisa(c.caja)) return [];
      puestos.push(c.caja);
      return [c.rotulo];
    });
}

/**
 * Un mapa de un panel: las áreas del estudio con el tono de su clase común, su cifra y, si cabe, su nombre encima.
 * `ancho`: lo que mide el mapa en la lámina (para su letra); `conNombres`: el Total chico va solo con cifras.
 */
function MapaDePanel({ t, geo, clases, trama, insuficiente, ancho: anchoEnLamina, conNombres }: { t: TerritorioDelResultado; geo: GeoDelTablero; clases: readonly ClaseDelMapa[]; trama: string; insuficiente: number; ancho: number; conNombres: boolean }) {
  const porUbigeo = useMemo(() => new Map(t.areas.map((a) => [a.ubigeo, a])), [t.areas]);
  const caja = vistaDelEstudio(geo, new Set(porUbigeo.keys()), 0.04) ?? cajaDeAnillos(geo.areas.flatMap((a) => a.anillos));
  if (!caja) return null;
  const kx = Math.cos((((caja[1] + caja[3]) / 2) * Math.PI) / 180);
  const razon = Math.min(2, Math.max(0.6, ((caja[2] - caja[0]) * kx) / Math.max(1e-9, caja[3] - caja[1])));
  const alto = Math.round(ANCHO / razon);
  const p = proyectar(caja, ANCHO, alto);
  const estudio = geo.areas.filter((a) => a.estudio && porUbigeo.has(a.ubigeo));
  return (
    <span className="tb-mpan-marco">
      <span className="tb-mpan-dibujo" style={{ aspectRatio: `${ANCHO} / ${alto}`, "--tb-razon": ANCHO / alto } as CSSProperties}>
        <svg viewBox={`0 0 ${ANCHO} ${alto}`} aria-hidden="true" focusable="false">
          {/* La trama de la base pequeña en la escala del mapa (600 unidades de ancho): la del comparado, pensada para
              un dibujo de 0 a 1, aquí se volvía un gris parejo que se leía como una clase más. */}
          <defs>
            <pattern id={`${trama}-mapa`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="9" height="9" className="tb-mapa-trama-fondo" />
              <line x1="0" y1="0" x2="0" y2="9" className="tb-mapa-trama-raya" />
            </pattern>
          </defs>
          {estudio.map((g) => {
            const a = porUbigeo.get(g.ubigeo);
            if (!a) return null;
            const v = cifraDelArea(a, t);
            const chica = areaChica(a, t, insuficiente);
            const i = v === null || chica ? -1 : claseDe(v, clases);
            const estilo: CSSProperties | undefined = chica ? { fill: `url(#${trama}-mapa)` } : i >= 0 ? { fill: colorDeTono(clases[i].tono) } : undefined;
            return <path key={g.ubigeo} className={`tb-mpan-area${v === null ? " is-sin-dato" : ""}`} d={caminoDeAnillos(g.anillos, p)} style={estilo} vectorEffect="non-scaling-stroke" />;
          })}
          {rotulosDelPanel(estudio, porUbigeo, t, clases, p, anchoEnLamina, conNombres, insuficiente).map((r) => (
            <g key={`c${r.ubigeo}`}>
              <title>{r.titulo}</title>
              {r.nombre ? (
                <text className={`tb-mpan-nombre${r.oscura}`} x={r.x.toFixed(1)} y={r.yNombre.toFixed(1)} fontSize={r.letra.nombre.toFixed(1)} textAnchor="middle" dominantBaseline="central">
                  {r.nombre}
                </text>
              ) : null}
              <text className={`tb-mpan-cifra${r.oscura}`} x={r.x.toFixed(1)} y={r.yCifra.toFixed(1)} fontSize={r.letra.cifra.toFixed(1)} textAnchor="middle" dominantBaseline="central">
                {r.cifra}
              </text>
            </g>
          ))}
        </svg>
      </span>
    </span>
  );
}

export type MapasPorGrupoProps = BloqueProps & { listo: ListoPorPartes; ancho: number; alto?: number };

/**
 * La rejilla de los mapas (tercera pasada, 2026-11-25): con 2 o 3 grupos, el Total y los grupos se reparten el ancho en
 * una fila, todos del mismo tamaño (antes el Total iba más chico y los paneles quedaban chicos con títulos cortados).
 * Con 4 grupos, 2 x 2 y el Total a la izquierda, del ancho de una columna. `total`: la parte del ancho del Total.
 */
export function rejillaDeMapas(grupos: number, _ancho: number): { total: number; columnas: number; filas: number; enFila: boolean } {
  if (grupos === 4) return { total: 1 / 3, columnas: 2, filas: 2, enFila: false };
  const columnas = Math.max(1, Math.min(3, grupos));
  return { total: 1 / (columnas + 1), columnas, filas: 1, enFila: true };
}

/** Lo que ocupan en la lámina, fuera de los mapas: cabecera de cada panel, leyenda, notas y márgenes del bloque. */
const RESTO_DEL_ALTO = 118;
const CABECERA_DE_PANEL = 46;

/** Las clases comunes: las de las cifras de todos los mapas (Total y grupos), sin las de base pequeña. */
/** ¿El área tiene base pequeña? En la cobertura no aplica: su cifra es la parte de la muestra. */
export const areaChica = (a: AreaDelResultado, t: TerritorioDelResultado, insuficiente: number): boolean =>
  t.cifra?.tipo !== "cobertura" && cifraDelArea(a, t) !== null && a.base !== null && a.base > 0 && (a.base_pequena || a.base < insuficiente);

export function clasesComunes(territorios: readonly TerritorioDelResultado[], insuficiente: number): ClaseDelMapa[] {
  const valores = territorios.flatMap((t) =>
    t.areas.flatMap((a) => {
      const v = cifraDelArea(a, t);
      return v === null || areaChica(a, t, insuficiente) ? [] : [v];
    }),
  );
  const promedio = territorios[0]?.cifra?.tipo === "promedio";
  return clasesDelMapa(valores, 5, !promedio, promedio ? "promedio" : "porcentaje");
}

export function MapasPorGrupo({ bloque, contexto, listo, ancho, alto = 0 }: MapasPorGrupoProps) {
  const trama = `tb-trama-${useId().replace(/:/g, "")}`;
  const geo = contexto.geo ?? null;
  const total = listo.total;
  const tTotal = total?.territorio ?? null;
  const territorios = [tTotal, ...listo.grupos.map((g) => g.r.territorio ?? null)].filter((t): t is TerritorioDelResultado => t !== null);
  const clases = clasesComunes(territorios, contexto.minimo.insuficiente);
  const datos = datosDePartes(listo);
  const pie = total?.base != null ? `${rotuloDelTotal(total)}, ${formatoCasos(total.base)}` : null;
  const rejilla = rejillaDeMapas(listo.grupos.length, ancho);
  // Lo que mide cada mapa en la lámina, para su letra: el ancho de su columna o lo que deja el alto, el menor.
  const altoDeMapa = Math.max(120, (alto - RESTO_DEL_ALTO) / rejilla.filas - CABECERA_DE_PANEL);
  // Con el Total en la fila, todos los paneles miden lo mismo: el ancho entre las columnas, o lo que deja el alto.
  const anchoDePanel = rejilla.enFila ? (ancho - 24 * rejilla.columnas) / (rejilla.columnas + 1) : (ancho * (1 - rejilla.total) - 36 - 24 * (rejilla.columnas - 1)) / rejilla.columnas;
  const anchoDeGrupo = Math.min(anchoDePanel, alto > 0 ? altoDeMapa * 1.43 : Infinity);
  const anchoDelTotal = rejilla.enFila ? anchoDeGrupo : ancho * rejilla.total - 18;
  const panel = (t: TerritorioDelResultado | null | undefined, anchoDelMapa: number, conNombres: boolean) =>
    t && geo ? <MapaDePanel t={t} geo={geo} clases={clases} trama={trama} insuficiente={contexto.minimo.insuficiente} ancho={anchoDelMapa} conNombres={conNombres} /> : <EstadoVacio titulo="Sin mapa" detalle="Este grupo no trae sus áreas." />;
  const delTotal: PanelDeGrupo | null = total && tTotal ? { clave: "total", nombre: rotuloDelTotal(total), base: total.base, chica: false, total: true, contenido: panel(tTotal, anchoDelTotal, rejilla.enFila || rejilla.filas > 1) } : null;
  const paneles: PanelDeGrupo[] = listo.grupos.map((g) => ({ clave: g.codigo, nombre: g.etiqueta, base: g.base, chica: g.chica, contenido: panel(g.r.territorio, anchoDeGrupo, true) }));
  // ¿Algún título pide dos líneas? (unos 7.6 px por carácter en semibold de cuerpo): entonces todos reservan dos.
  const dosLineas = [delTotal?.nombre ?? "", ...paneles.map((x) => x.nombre)].some((n) => n.length * 7.6 > anchoDeGrupo - 8);
  const promedio = tTotal ? esPromedio(tTotal) : false;
  const areas = tTotal?.areas ?? [];
  const eq = {
    columnas: ["Área", ...(tTotal && total ? [rotuloDelTotal(total)] : []), ...listo.grupos.map((g) => g.etiqueta)],
    filas: areas.map((a) => {
      const de = (t: TerritorioDelResultado | null | undefined) => {
        const x = t?.areas.find((y) => y.codigo === a.codigo);
        const v = x && t ? cifraDelArea(x, t) : null;
        return v === null || !t ? "sin cifra" : textoDe(v, t);
      };
      return [(a.etiqueta ?? "").trim() || a.codigo, ...(tTotal ? [de(tTotal)] : []), ...listo.grupos.map((g) => de(g.r.territorio))];
    }),
  };
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={pie} avisos={total?.avisos}>
      {!geo ? (
        <EstadoVacio titulo="Sin mapa" detalle={contexto.errorDeGeo ?? "Faltan los contornos del territorio."} />
      ) : (
        <div className="tb-paneles-marco is-mapas" style={alto > 0 ? ({ "--tb-mpan-alto": `${alto - RESTO_DEL_ALTO}px` } as CSSProperties) : undefined}>
          <DefinicionDeTrama id={trama} />
          {rejilla.enFila ? (
            // El Total y los grupos en una fila, del mismo tamaño; el Total, separado por un filete. Los títulos van en dos
            // líneas antes que cortados, con el mismo alto en todos para que los mapas queden a la misma altura.
            <div className={`tb-mpan is-en-fila${dosLineas ? " is-dos-lineas" : ""}`} data-qa-geometry-group="comparado-mapas" data-qa-geometry-contract="intrinsic">
              <PanelesPorGrupo paneles={delTotal ? [delTotal, ...paneles] : paneles} ancho={ancho} columnas={(delTotal ? 1 : 0) + paneles.length} className="is-mapas" />
            </div>
          ) : (
            <div className={`tb-mpan${dosLineas ? " is-dos-lineas" : ""}`} style={{ "--tb-mpan-total": `${(rejilla.total * 100).toFixed(2)}%` } as CSSProperties} data-qa-geometry-group="comparado-mapas" data-qa-geometry-contract="intrinsic">
              {delTotal ? <PanelDelTotal panel={delTotal} /> : null}
              <PanelesPorGrupo paneles={paneles} ancho={ancho} columnas={rejilla.columnas} className="is-mapas" />
            </div>
          )}
          <Leyenda clases={clases} promedio={promedio} cobertura={tTotal?.cifra?.tipo === "cobertura"} contexto={contexto} conTrama={territorios.some((t) => t.areas.some((a) => areaChica(a, t, contexto.minimo.insuficiente)))} />
          <NotasDelComparado datos={datos} contexto={contexto} trama />
          <TablaEquivalente titulo="Cifras de los mapas comparados" columnas={eq.columnas} filas={eq.filas} />
        </div>
      )}
    </BloqueMarco>
  );
}

/** El Total, a la izquierda y más chico, centrado en el alto de los grupos. */
function PanelDelTotal({ panel }: { panel: PanelDeGrupo }) {
  return (
    <section className="tb-paneles-panel is-total tb-mpan-total" aria-label={panel.base !== null ? `${panel.nombre}, ${formatoCasos(panel.base)}` : panel.nombre} data-cmp-panel="total">
      <header className="tb-paneles-cab">
        <b className="tb-paneles-nombre" title={panel.nombre}>
          {panel.nombre}
        </b>
        {panel.base !== null ? <small className="tb-paneles-casos">{formatoCasos(panel.base)}</small> : null}
      </header>
      <div className="tb-paneles-cuerpo">{panel.contenido}</div>
    </section>
  );
}

function Leyenda({ clases, promedio, cobertura, contexto, conTrama }: { clases: readonly ClaseDelMapa[]; promedio: boolean; cobertura: boolean; contexto: ContextoDeBloque; conTrama: boolean }) {
  if (!clases.length) return null;
  return (
    <ul className="tb-mpan-ley" aria-label="Clases de color, comunes a todos los mapas">
      {clases.map((c) => (
        <li key={`${c.desde}-${c.hasta}`}>
          <i style={{ background: colorDeTono(c.tono) }} />
          {textoDeClase(c, false, promedio, cobertura)}
        </li>
      ))}
      {conTrama ? <li className="is-trama">{`Área con menos de ${contexto.minimo.insuficiente} casos`}</li> : null}
    </ul>
  );
}

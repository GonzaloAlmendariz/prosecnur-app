/**
 * Mapa comparado en paneles (tanda 6 del diseño de comparar gráficos; prototipo `dibujo-plano.js`, `mapaPaneles`,
 * captura `01-hoja-mapa`): el Total primero, separado por un filete; a su derecha, un mapa por grupo, todos del mismo
 * tamaño, con la cifra de cada área (su nombre, en el detalle y en la tabla equivalente: en un panel no cabe junto a
 * la cifra). Una sola leyenda abajo: las clases de color salen de las cifras de todos los mapas juntos, así un mismo
 * tono es la misma cifra en cualquier panel.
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
import { vistaDelEstudio, type GeoDelTablero } from "../../modelo/geo";
import { cajaDeAnillos, caminoDeAnillos, proyectar } from "../../modelo/proyeccion";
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

/** Un mapa de un panel: las áreas del estudio con el tono de su clase común y su cifra; el nombre, en el detalle. */
function MapaDePanel({ t, geo, clases, trama, insuficiente }: { t: TerritorioDelResultado; geo: GeoDelTablero; clases: readonly ClaseDelMapa[]; trama: string; insuficiente: number }) {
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
          {estudio.map((g) => {
            const a = porUbigeo.get(g.ubigeo);
            if (!a) return null;
            const v = cifraDelArea(a, t);
            const chica = areaChica(a, t, insuficiente);
            const i = v === null || chica ? -1 : claseDe(v, clases);
            const estilo: CSSProperties | undefined = chica ? { fill: `url(#${trama})` } : i >= 0 ? { fill: colorDeTono(clases[i].tono) } : undefined;
            return <path key={g.ubigeo} className={`tb-mpan-area${v === null ? " is-sin-dato" : ""}`} d={caminoDeAnillos(g.anillos, p)} style={estilo} vectorEffect="non-scaling-stroke" />;
          })}
          {estudio.map((g) => {
            const a = porUbigeo.get(g.ubigeo);
            const c = a ? (a.centro ?? g.centro) : null;
            const k = cajaDeAnillos(g.anillos);
            if (!a || !c || !k) return null;
            const v = cifraDelArea(a, t);
            if (v === null) return null;
            const i = claseDe(v, clases);
            // La cifra en unidades del dibujo: crece con el mapa y nunca pasa el ancho de su área.
            const ancho = Math.abs(p.x(k[2]) - p.x(k[0]));
            const letra = Math.max(9, Math.min(30, ancho * 0.24));
            const nombre = (a.etiqueta ?? "").trim() || g.nombre;
            return (
              <text key={`c${g.ubigeo}`} className={`tb-mpan-cifra${i >= 0 && clases[i].tono >= 4 ? " is-oscura" : ""}`} x={p.x(c[0]).toFixed(1)} y={p.y(c[1]).toFixed(1)} fontSize={letra.toFixed(1)} textAnchor="middle" dominantBaseline="central">
                <title>{`${nombre}: ${textoDe(v, t)}`}</title>
                {textoDe(v, t)}
              </text>
            );
          })}
        </svg>
      </span>
    </span>
  );
}

export type MapasPorGrupoProps = BloqueProps & { listo: ListoPorPartes; ancho: number };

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
  return clasesDelMapa(valores, 5, territorios[0]?.cifra?.tipo !== "promedio");
}

export function MapasPorGrupo({ bloque, contexto, listo, ancho }: MapasPorGrupoProps) {
  const trama = `tb-trama-${useId().replace(/:/g, "")}`;
  const geo = contexto.geo ?? null;
  const total = listo.total;
  const tTotal = total?.territorio ?? null;
  const territorios = [tTotal, ...listo.grupos.map((g) => g.r.territorio ?? null)].filter((t): t is TerritorioDelResultado => t !== null);
  const clases = clasesComunes(territorios, contexto.minimo.insuficiente);
  const datos = datosDePartes(listo);
  const pie = total?.base != null ? `${rotuloDelTotal(total)}, ${formatoCasos(total.base)}` : null;
  const panel = (t: TerritorioDelResultado | null | undefined) =>
    t && geo ? <MapaDePanel t={t} geo={geo} clases={clases} trama={trama} insuficiente={contexto.minimo.insuficiente} /> : <EstadoVacio titulo="Sin mapa" detalle="Este grupo no trae sus áreas." />;
  const paneles: PanelDeGrupo[] = [
    ...(total && tTotal ? [{ clave: "total", nombre: rotuloDelTotal(total), base: total.base, chica: false, total: true, contenido: panel(tTotal) }] : []),
    ...listo.grupos.map((g) => ({ clave: g.codigo, nombre: g.etiqueta, base: g.base, chica: g.chica, contenido: panel(g.r.territorio) })),
  ];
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
        <div className="tb-paneles-marco is-mapas">
          <DefinicionDeTrama id={trama} />
          <PanelesPorGrupo paneles={paneles} ancho={ancho} className="is-mapas" />
          <Leyenda clases={clases} promedio={promedio} cobertura={tTotal?.cifra?.tipo === "cobertura"} contexto={contexto} conTrama={territorios.some((t) => t.areas.some((a) => areaChica(a, t, contexto.minimo.insuficiente)))} />
          <NotasDelComparado datos={datos} contexto={contexto} trama />
          <TablaEquivalente titulo="Cifras de los mapas comparados" columnas={eq.columnas} filas={eq.filas} />
        </div>
      )}
    </BloqueMarco>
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

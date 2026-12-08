// La Matriz de indicadores (prototipo, `vMatriz`; captura 14): una fila por
// indicador, agrupada por dimensión, con su tipo, su definición, la unidad, la
// cifra, la lectura (semáforo o meta y línea de base) y los casos con valor,
// como van al informe. Las cifras son las que el catálogo ya pidió al motor.
// Es una rejilla con roles de tabla, como el catálogo: la definición se lee
// entera en varias líneas.

import type { CSSProperties } from "react";
import type { DimensionDeIndicadores, Indicador, ResumenDeIndicador } from "../../../api/indicadores";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PanelDeMesa } from "../../../components/procesamiento/PanelDeMesa";
import { Skeleton } from "../../../components/Skeleton";
import { Table } from "../../../vendor/lucide-react";
import { nombreDeDimension } from "./borradorAlDocumento";
import { ValorDeCifra } from "./CifraDelIndicador";
import {
  NOMBRE_DE_TIPO,
  definicionDe,
  formatoNumero,
  gruposDelCatalogo,
  referenciaConUnidad,
  unidadDe,
  type EtiquetasDeBase,
} from "./modeloDeIndicadores";
import type { CifraLeida } from "./store";
import "./analisis/analisis.css";

function lecturaEnTexto(ind: Indicador, resumen: ResumenDeIndicador | null): string {
  const l = ind.lectura;
  if (!l) return "";
  if (l.tipo === "meta") return "";
  if (l.modo === "bandas") return `Bajo hasta ${formatoNumero(l.cortes[0], 0)}, Alto desde ${formatoNumero(l.cortes[1], 0)}`;
  return `De ${referenciaConUnidad(ind, l.min, resumen)} a ${referenciaConUnidad(ind, l.max, resumen)}`;
}

export function VistaMatriz({ dims, inds, cifras, etiquetas }: {
  dims: readonly DimensionDeIndicadores[];
  inds: readonly Indicador[];
  cifras: Readonly<Record<string, CifraLeida>>;
  etiquetas: EtiquetasDeBase;
}) {
  const porId = new Map(inds.map((i) => [i.id, i]));
  const grupos = gruposDelCatalogo(dims, inds).filter((g) => g.filas.length > 0);
  // P12 (2026-12-08): Semáforo, Meta y Línea de base se muestran solo si algún indicador las declara; vacías eran tres
  // columnas en blanco que empujaban la definición.
  const conSemaforo = inds.some((i) => i.lectura && i.lectura.tipo !== "meta");
  const conMeta = inds.some((i) => i.lectura?.tipo === "meta");
  const columnas = [
    "minmax(84px, 0.8fr)", "minmax(140px, 1.1fr)", "minmax(170px, 2.6fr)", "minmax(70px, 0.6fr)",
    ...(conSemaforo ? ["minmax(88px, 0.9fr)"] : []),
    ...(conMeta ? ["minmax(60px, 0.5fr)", "minmax(72px, 0.6fr)"] : []),
    "52px",
  ].join(" ");
  return (
    <PanelDeMesa zona="indicadores-matriz" titulo="Matriz de indicadores" icono={<Table size={16} aria-hidden="true" />} conteo={inds.length}>
      {!inds.length ? (
        // C5 categoría 1: la base no tiene indicadores que poner en la matriz.
        <EstadoVacio tamano="normal" icono={<Table size={18} />} titulo="La base no tiene indicadores" />
      ) : (
        <div className="ind-matriz" role="table" aria-label="Matriz de indicadores" style={{ "--ind-matriz-columnas": columnas } as CSSProperties}>
          <div className="ind-matriz-fila ind-matriz-cabecera" role="row" data-qa-geometry-group="analitica/indicadores-matriz-cabecera" data-qa-geometry-contract="intrinsic">
            <span role="columnheader">Dimensión</span>
            <span role="columnheader">Indicador</span>
            <span role="columnheader">Definición</span>
            <span role="columnheader" className="ind-matriz-cifra">Valor</span>
            {conSemaforo && <span role="columnheader">Semáforo</span>}
            {conMeta && <span role="columnheader" className="ind-matriz-cifra">Meta</span>}
            {conMeta && <span role="columnheader" className="ind-matriz-cifra">Línea de base</span>}
            <span role="columnheader" className="ind-matriz-cifra">Casos</span>
          </div>
          {grupos.map((g) => (
            <div
              key={g.clave}
              className="ind-matriz-grupo"
              role="rowgroup"
              aria-label={g.dimension ? nombreDeDimension(g.dimension) : "Sin dimensión"}
              // C1: las filas de una dimensión miden su definición; no se igualan.
              data-qa-geometry-group={`analitica/indicadores-matriz-${g.clave}`}
              data-qa-geometry-contract="intrinsic"
            >
              {g.filas.map(({ indicador: ind }, k) => {
                const leida = cifras[ind.id];
                const resumen = leida?.fase === "lista" ? leida.resumen : null;
                const meta = ind.lectura?.tipo === "meta" ? ind.lectura : null;
                const u = unidadDe(ind, resumen);
                return (
                  // C1: cada fila es su propio grupo de celdas, de anchos distintos.
                  <div key={ind.id} className="ind-matriz-fila" role="row" data-qa-geometry-member data-qa-geometry-group={`analitica/indicadores-matriz-fila-${ind.id}`} data-qa-geometry-contract="intrinsic">
                    <span role="rowheader" className="ind-matriz-dimension">{k === 0 ? (g.dimension ? nombreDeDimension(g.dimension) : "Sin dimensión") : ""}</span>
                    <span role="cell" className="ind-matriz-nombre">
                      {ind.nombre}
                      <small className="ind-matriz-tipo">{NOMBRE_DE_TIPO[ind.tipo]}{u && u !== "%" ? `, en ${u}` : ""}</small>
                    </span>
                    <span role="cell" className="ind-matriz-definicion">{definicionDe(ind, porId, etiquetas)}</span>
                    <span role="cell" className="ind-matriz-cifra">
                      {resumen ? <ValorDeCifra ind={ind} celda={resumen.total} resumen={resumen} /> : leida?.fase === "error" ? <span className="ind-valor ind-valor--sin" title={leida.mensaje}>Sin cifra</span> : <Skeleton ancho={48} />}
                    </span>
                    {conSemaforo && <span role="cell" className="ind-tenue-en-linea">{lecturaEnTexto(ind, resumen)}</span>}
                    {conMeta && <span role="cell" className="ind-matriz-cifra">{meta ? referenciaConUnidad(ind, meta.meta, resumen) : ""}</span>}
                    {conMeta && <span role="cell" className="ind-matriz-cifra">{meta ? referenciaConUnidad(ind, meta.linea_base, resumen) : ""}</span>}
                    <span role="cell" className="ind-matriz-cifra">
                      {resumen ? (resumen.total.n === null ? "Menos de 5" : formatoNumero(resumen.total.n, 0)) : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </PanelDeMesa>
  );
}

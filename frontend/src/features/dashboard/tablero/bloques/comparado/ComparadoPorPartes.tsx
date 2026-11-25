/**
 * Un gráfico comparado pedido por partes (tanda 6 del diseño de comparar gráficos), en la forma que le toca
 * (`formaPorPartes.ts`): media y conteo en cifras o lista; fila de cifras en tabla; líneas superpuestas, en paneles o
 * en mapa de calor; dispersión en puntos unidos o paneles; cruce y mapa de calor en paneles; mapas en paneles y, si no
 * caben, mapa de calor; áreas en puntos, barras pegadas o mapa de calor.
 *
 * Las formas que ya leen un cruce (cifras, lista, puntos, pegadas, calor) reciben las cifras de cada grupo juntas como
 * cruce (`porPartes.comoCruce`, `territorioComoCruce`): se ordenan, no se calculan.
 */

import type { BloqueProps } from "../../modelo/contratoVista";
import type { Bloque } from "../../modelo/tipos";
import type { FormaDibujada } from "../../escenas/formaComparada";
import { EstadoVacio } from "../estados";
import { BloquesEnPaneles } from "./BloquesEnPaneles";
import { cifrasDeLaMedia } from "./cifras";
import { CifrasPorGrupo } from "./CifrasPorGrupo";
import { armarComparado } from "./comparado";
import { CruceComparado } from "./CruceComparado";
import { DispersionPorGrupo } from "./DispersionPorGrupo";
import { FilaComparada } from "./FilaComparada";
import { datosDePartes, tipoPorPartes, type ListoPorPartes } from "./formaPorPartes";
import { calorDeLineas, LineasPorGrupo } from "./LineasPorGrupo";
import { MapasPorGrupo } from "./MapasPorGrupo";
import { comoCruce, territorioComoCruce } from "./porPartes";
import { PuntosPorGrupo } from "./PuntosPorGrupo";

export type ComparadoPorPartesProps = BloqueProps & { listo: ListoPorPartes; forma: FormaDibujada; original: Bloque; ancho: number; alto?: number };

const SIN_FORMA = <EstadoVacio titulo="Sin comparar" detalle="Este gráfico no tiene una forma para estos grupos." />;

export function ComparadoPorPartes(props: ComparadoPorPartesProps) {
  const { listo, forma, original, ancho, alto, contexto } = props;
  const tipo = tipoPorPartes(original);
  const base = { bloque: props.bloque, contexto, resaltado: props.resaltado, alResaltar: props.alResaltar };
  if (tipo === "media" && (forma === "cifras" || forma === "lista")) {
    const r = comoCruce(listo.grupos, listo.pedido.comparar, listo.total?.base ?? null);
    if (!r) return SIN_FORMA;
    const datos = datosDePartes(listo);
    return <CifrasPorGrupo {...base} carga={{ estado: "listo", resultado: r }} datos={datos} cifras={cifrasDeLaMedia(r, listo.total, datos.grupos)} original={original} forma={forma} />;
  }
  if (tipo === "fila") return <FilaComparada {...base} carga={props.carga} listo={listo} />;
  if ((tipo === "lineas" || tipo === "lineasVarias") && (forma === "superpuestas" || forma === "paneles")) return <LineasPorGrupo {...base} carga={props.carga} listo={listo} forma={forma} ancho={ancho} />;
  if ((tipo === "lineas" || tipo === "lineasVarias") && (forma === "calor" || forma === "calorGirado")) {
    const c = calorDeLineas(listo, original);
    return c ? <CruceComparado {...base} carga={{ estado: "listo", resultado: c.r }} datos={c.datos} forma={forma} r={c.r} /> : SIN_FORMA;
  }
  if (tipo === "dispersion" && (forma === "emparejados" || forma === "paneles")) return <DispersionPorGrupo {...base} carga={props.carga} listo={listo} forma={forma} ancho={ancho} />;
  if ((tipo === "cruce" || tipo === "mapaCalor") && forma === "paneles") return <BloquesEnPaneles {...base} carga={props.carga} listo={listo} ancho={ancho} />;
  if ((tipo === "mapa" || tipo === "cobertura") && forma === "paneles") return <MapasPorGrupo {...base} carga={props.carga} listo={listo} ancho={ancho} alto={alto} />;
  if (tipo === "mapa" || tipo === "cobertura" || tipo === "areas" || tipo === "areasCobertura") {
    const t = territorioComoCruce(listo.grupos, listo.total, listo.pedido.comparar);
    if (!t) return SIN_FORMA;
    // Las filas, del Total; los grupos, con la base que publicó el mapa de cada uno (no la de un área).
    const datos = { ...armarComparado(t.r, t.total, { ...original, tipo: "barras" }, contexto.minimo), grupos: listo.grupos, sinCasos: listo.sinCasos, fuera: listo.pedido.fuera, conCasos: listo.pedido.conCasos, ...(listo.notas?.length ? { notas: listo.notas } : {}) };
    const carga = { estado: "listo" as const, resultado: t.r };
    if (forma === "puntos") return <PuntosPorGrupo {...base} carga={carga} datos={datos} />;
    if (forma === "pegadas" || forma === "calor" || forma === "calorGirado" || forma === "apiladas") return <CruceComparado {...base} carga={carga} datos={datos} forma={forma} />;
  }
  return SIN_FORMA;
}

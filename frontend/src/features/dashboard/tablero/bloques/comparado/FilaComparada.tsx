/**
 * Fila de cifras comparada (tanda 6 del diseño de comparar gráficos, matriz 2.3, fila "fila_cifras"; prototipo
 * `dibujo-cifras.js`, captura `01-hoja-fila`): una tabla de cifras con los ítems en filas, el Total en tenue y una
 * columna por grupo, del cuerpo de las cifras. Cada cifra se escribe como la del ítem sin comparar (porcentaje,
 * promedio, media o conteo), con el resultado de su propio ítem.
 *
 * De dónde salen (decisión de Gonzalo): porcentajes y promedios, del cruce de cada ítem por la pregunta de comparar
 * (C por ítem); si algún ítem es una media o un conteo, todo el gráfico grupo por grupo (F), una sola vía por gráfico.
 * Con ítems de bases distintas, la cabecera de cada grupo da el rango. No calcula ninguna cifra.
 */

import type { CSSProperties } from "react";
import type { BloqueProps } from "../../modelo/contratoVista";
import { formatoCasos, formatoEntero } from "../../modelo/formato";
import type { Celda, ItemDeCifra, Resultado } from "../../modelo/tipos";
import { casosDelGrupo, tituloDeGrupo } from "../baseDeGrupo";
import { BloqueMarco } from "../BloqueMarco";
import { celdaPorCodigo, decimalesDeLaCifra } from "../Cifra";
import { rotuloDeItem } from "../FilaCifras";
import { columnasDelCalor } from "../MapaCalor";
import { TablaEquivalente } from "../Tabla";
import type { GrupoComparado } from "./comparado";
import { datosDePartes, rotuloDelTotal, type ListoPorPartes } from "./formaPorPartes";
import { Cifra, NotasDelComparado, textoDeCifra } from "./piezas";
import "./tabla.css";

type FilaDeItem = { item: ItemDeCifra; rotulo: string; total: { c: Celda | undefined; r: Resultado } | null; grupos: { c: Celda | undefined; r: Resultado }[] };

const parteDe = (r: Resultado | null | undefined, clave: string): Resultado | null => r?.partes.find((p) => p.clave === clave)?.resultado ?? null;

/** La celda de un grupo en un ítem: la de su segmento en el cruce del ítem (C) o la de su propio resultado (F). */
function celdaDelGrupo(r: Resultado, item: ItemDeCifra, codigo: string | null, segmento: string | null): Celda | undefined {
  const delSeg = (c: Celda) => c.segmento_codigo === segmento;
  if (item.medida === "promedio" || item.medida === "media" || item.medida === "conteo") return r.celdas.find(delSeg) ?? (segmento === null ? r.celdas[0] : undefined);
  return r.celdas.find((c) => c.codigo === codigo && delSeg(c)) ?? r.grupos.find((c) => c.codigo === codigo && delSeg(c));
}

/** Los grupos de una fila por ítem: los del cruce de sus ítems, con el rango de bases si difieren. */
export function gruposDeLosItems(junta: Resultado, insuficiente: number): GrupoComparado[] {
  return columnasDelCalor(junta.partes)
    .filter((s) => s.base !== 0)
    .map((s) => ({ ...s, chica: s.base !== null && s.base > 0 && s.base < insuficiente }));
}

export type FilaComparadaProps = BloqueProps & { listo: ListoPorPartes };

export function FilaComparada({ bloque, contexto, listo }: FilaComparadaProps) {
  const items = bloque.consulta?.items ?? [];
  const total = listo.total;
  const porItem = listo.pedido.via === "items";
  const grupos: GrupoComparado[] = porItem ? gruposDeLosItems(listo.junta, contexto.minimo.insuficiente) : listo.grupos;
  const filas: FilaDeItem[] = items.map((item) => {
    const rt = parteDe(total, item.id);
    const ct = rt ? celdaPorCodigo(rt, item.codigo, contexto.minimo) : undefined;
    const codigo = ct?.codigo ?? item.codigo;
    return {
      item,
      rotulo: rotuloDeItem(bloque, item, rt, contexto.rotulos),
      total: rt ? { c: ct, r: rt } : null,
      grupos: grupos.map((g) => {
        const r = porItem ? parteDe(listo.junta, item.id) : parteDe(listo.grupos.find((x) => x.codigo === g.codigo)?.r, item.id);
        return r ? { c: celdaDelGrupo(r, item, codigo, porItem ? g.codigo : null), r } : { c: undefined, r: rt ?? listo.junta };
      }),
    };
  });
  const datos = { ...datosDePartes(listo), grupos };
  const texto = (x: { c: Celda | undefined; r: Resultado } | null, item: ItemDeCifra) => (x ? textoDeCifra(x.c, x.r, decimalesDeLaCifra(bloque, x.r, item.medida), contexto) : { texto: null, publicada: false, causa: null });
  const eq = {
    columnas: ["Cifra", ...(total ? [rotuloDelTotal(total)] : []), ...grupos.map((g) => g.etiqueta)],
    filas: filas.map((f) => [f.rotulo, ...(total ? [texto(f.total, f.item).texto ?? "sin cifra"] : []), ...f.grupos.map((x) => texto(x, f.item).texto ?? "sin cifra")]),
  };
  const pie = total?.base != null ? `${rotuloDelTotal(total)}, ${formatoCasos(total.base)}` : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={pie} avisos={total?.avisos}>
      <div className={`tb-filacmp${grupos.length >= 5 ? " is-muchos" : ""}`} style={{ "--tb-cols": grupos.length + 1, "--tb-filas": filas.length } as CSSProperties} aria-hidden="true" data-qa-geometry-group="comparado-fila" data-qa-geometry-contract="intrinsic">
        <div className="tb-filacmp-fila is-cab">
          <span />
          <span className="tb-filacmp-col is-total" title={total ? rotuloDelTotal(total) : undefined}>
            <span className="tb-filacmp-nombre">Total</span>
            {total?.base != null ? <small>{formatoEntero(total.base)}</small> : null}
          </span>
          {grupos.map((g) => (
            <span key={g.codigo} className="tb-filacmp-col" title={tituloDeGrupo(g)}>
              <span className="tb-filacmp-nombre">{g.etiqueta}</span>
              {g.base !== null ? <small className={g.chica ? "tb-comparado-chica-casos" : undefined}>{g.chica || g.baseHasta != null ? casosDelGrupo(g.base, g.baseHasta) : formatoEntero(g.base)}</small> : null}
            </span>
          ))}
        </div>
        {filas.map((f) => (
          <div key={f.item.id} className="tb-filacmp-fila">
            <span className="tb-filacmp-rot" title={f.rotulo}>
              {f.rotulo}
            </span>
            <span className="tb-filacmp-num is-total">
              <Cifra texto={texto(f.total, f.item).texto} />
            </span>
            {f.grupos.map((x, j) => {
              const t = texto(x, f.item);
              return (
                <b key={grupos[j].codigo} className={`tb-filacmp-num${grupos[j].chica ? " is-chica" : ""}`} title={t.causa ?? undefined}>
                  <Cifra texto={t.texto} />
                </b>
              );
            })}
          </div>
        ))}
      </div>
      <NotasDelComparado datos={datos} contexto={contexto} trama={false} />
      <TablaEquivalente titulo="Cifras de la fila comparada" columnas={eq.columnas} filas={eq.filas} />
    </BloqueMarco>
  );
}

/**
 * Fila de cifras comparada (tanda 6 del diseño de comparar gráficos, matriz 2.3, fila "fila_cifras"; prototipo
 * `dibujo-cifras.js`, captura `01-hoja-fila`): una tabla de cifras con los ítems en filas, el Total en tenue y una
 * columna por grupo, del cuerpo de las cifras. Cada cifra se escribe como la del ítem sin comparar (porcentaje,
 * promedio, media o conteo), con el resultado de su propio ítem.
 *
 * De dónde salen (decisión de Gonzalo y revisión metodológica del 2026-11-24, M1): porcentajes y promedios, del cruce
 * de cada ítem por la pregunta de comparar; medias y conteos, grupo por grupo, también en una fila que mezcla los dos
 * (`cifrasDeLaFila.ts`). Con ítems de bases distintas, la cabecera de cada grupo da el rango y, si las dos vías no
 * comparten base, una nota lo dice. No calcula ninguna cifra.
 */

import { useRef, type CSSProperties } from "react";
import type { BloqueProps } from "../../modelo/contratoVista";
import { formatoCasos, formatoEntero } from "../../modelo/formato";
import type { Celda, ItemDeCifra, Resultado } from "../../modelo/tipos";
import { casosDelGrupo, tituloDeGrupo } from "../baseDeGrupo";
import { BloqueMarco } from "../BloqueMarco";
import { decimalesDeLaCifra } from "../Cifra";
import { rotuloDeItem } from "../FilaCifras";
import { TablaEquivalente } from "../Tabla";
import { repartirEnBloques, useTablaQueCabe } from "./anchoDeTabla";
import { filaComparada } from "./cifrasDeLaFila";
import { datosDePartes, rotuloDelTotal, type ListoPorPartes } from "./formaPorPartes";
import { Cifra, NotasDelComparado, textoDeCifra } from "./piezas";
import { SIN_CIFRA } from "./escrituraDeCelda";
import "./tabla.css";

export { gruposDeLosItems } from "./cifrasDeLaFila";

export type FilaComparadaProps = BloqueProps & { listo: ListoPorPartes };

export function FilaComparada({ bloque, contexto, listo }: FilaComparadaProps) {
  const total = listo.total;
  const lista = filaComparada(bloque, listo, contexto.minimo);
  // El texto del motor de cada ítem: el de su parte en el Total o, sin él, en el cruce.
  const parteDelItem = (id: string) => total?.partes.find((p) => p.clave === id && p.etiqueta) ?? listo.junta.partes.find((p) => p.clave === id);
  const grupos = lista.grupos;
  const filas = lista.filas.map((f) => ({ ...f, rotulo: rotuloDeItem(bloque, f.item, f.total?.r ?? null, contexto.rotulos, undefined, parteDelItem(f.item.id)) }));
  const datos = { ...datosDePartes(listo), grupos };
  const texto = (x: { c: Celda | undefined; r: Resultado } | null, item: ItemDeCifra) => (x ? textoDeCifra(x.c, x.r, decimalesDeLaCifra(bloque, x.r, item.medida), contexto) : { texto: null, publicada: false, causa: null, lector: SIN_CIFRA });
  const eq = {
    columnas: ["Cifra", ...(total ? [rotuloDelTotal(total)] : []), ...grupos.map((g) => g.etiqueta)],
    filas: filas.map((f) => [f.rotulo, ...(total ? [texto(f.total, f.item).lector] : []), ...f.grupos.map((x) => texto(x, f.item).lector)]),
  };
  const pie = total?.base != null ? `${rotuloDelTotal(total)}, ${formatoCasos(total.base)}` : null;
  // Con muchos grupos: columnas que ceden, letra por escalones y, si no cabe, dos bloques de columnas.
  const caja = useRef<HTMLDivElement | null>(null);
  const ajuste = useTablaQueCabe(caja, `${grupos.map((g) => g.etiqueta).join("|")}#${filas.map((f) => f.rotulo).join("|")}`, grupos.length);
  const bloques = repartirEnBloques(grupos.map((_, j) => j), ajuste.bloques);
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={pie} avisos={total?.avisos}>
      <div ref={caja} className="tb-filacmp-caja" data-bloques={ajuste.bloques}>
        {bloques.map((js, b) => (
          <div
            key={b}
            className={`tb-filacmp${js.length >= 5 ? " is-muchos" : ""}`}
            style={{ "--tb-cols": js.length + 1, "--tb-filas": filas.length } as CSSProperties}
            aria-hidden="true"
            data-qa-geometry-group={b === 0 ? "comparado-fila" : `comparado-fila-${b + 1}`}
            data-qa-geometry-contract="intrinsic"
          >
            <div className="tb-filacmp-fila is-cab">
              <span />
              <span className="tb-filacmp-col is-total" title={total ? rotuloDelTotal(total) : undefined}>
                <span className="tb-filacmp-nombre">Total</span>
                {total?.base != null ? <small>{formatoEntero(total.base)}</small> : null}
              </span>
              {js.map((j) => {
                const g = grupos[j];
                return (
                  <span key={g.codigo} className="tb-filacmp-col" title={tituloDeGrupo(g)}>
                    <span className="tb-filacmp-nombre">{g.etiqueta}</span>
                    {g.base !== null ? <small className={g.chica ? "tb-comparado-chica-casos" : undefined}>{g.chica || g.baseHasta != null ? casosDelGrupo(g.base, g.baseHasta) : formatoEntero(g.base)}</small> : null}
                  </span>
                );
              })}
            </div>
            {filas.map((f) => (
              <div key={f.item.id} className="tb-filacmp-fila">
                <span className="tb-filacmp-rot" title={f.rotulo}>
                  {f.rotulo}
                </span>
                <span className="tb-filacmp-num is-total">
                  <Cifra texto={texto(f.total, f.item).texto} lector={texto(f.total, f.item).lector} />
                </span>
                {js.map((j) => {
                  const t = texto(f.grupos[j], f.item);
                  return (
                    <b key={grupos[j].codigo} className={`tb-filacmp-num${grupos[j].chica ? " is-chica" : ""}`} title={t.causa ?? undefined}>
                      <Cifra texto={t.texto} lector={t.lector} />
                    </b>
                  );
                })}
              </div>
            ))}
          </div>
        ))}
      </div>
      <NotasDelComparado datos={datos} contexto={contexto} trama={false} extras={[lista.notaDeBases]} />
      <TablaEquivalente titulo="Cifras de la fila comparada" columnas={eq.columnas} filas={eq.filas} />
    </BloqueMarco>
  );
}

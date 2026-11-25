/**
 * Dispersión comparada (tanda 6 del diseño de comparar gráficos, matriz 2.3, fila "dispersion"; transición "cada punto
 * se separa en dos y deja su hilo"). Las cifras de cada grupo son las del mismo gráfico pedido con el filtro del grupo
 * (consulta F); cada categoría se empareja por su código, nunca por su rótulo ni su lugar.
 *
 * - **Puntos unidos** (2 grupos, hasta 12 categorías): en un solo plano, cada categoría con el punto de cada grupo, en
 *   su color y su forma, unidos por un hilo, y el del Total en gris; el nombre de la categoría junto a su punto.
 * - **Paneles** (3 a 6 grupos): el plano repetido por grupo, con el Total primero y los mismos ejes en todos.
 *
 * Los dos ejes encierran las cifras del Total y de todos los grupos juntos. Lo que no se afirma: que un hilo largo sea
 * una diferencia probada. No calcula ninguna cifra.
 */

import { useId, type CSSProperties, type ReactNode } from "react";
import type { BloqueProps, ContextoDeBloque } from "../../modelo/contratoVista";
import { formatoCasos, formatoDecimal, formatoPorcentaje } from "../../modelo/formato";
import type { Resultado } from "../../modelo/tipos";
import { BloqueMarco } from "../BloqueMarco";
import { tonoSegmento } from "../Cruce";
import { EstadoVacio } from "../estados";
import { celdaDelIndicador, dibujable, escalaDelIndicador, queSeCompara, type EscalaDelIndicador, type QueSeCompara, type Segmento } from "../indicador";
import { marcasDelEje } from "../Lineas";
import { columnasDelCalor } from "../MapaCalor";
import { nombreDePregunta } from "../partes";
import { TablaEquivalente } from "../Tabla";
import { datosDePartes, rotuloDelTotal, type ListoPorPartes } from "./formaPorPartes";
import { PanelesPorGrupo, type PanelDeGrupo } from "./PanelesPorGrupo";
import { DefinicionDeTrama, MarcaDeGrupo, NotasDelComparado } from "./piezas";
import { SIN_CIFRA } from "./escrituraDeCelda";
import { formaDeGrupo } from "./puntos";
import "./lineas.css";

/** Un punto de una categoría: sus dos cifras publicadas, o `null` si le falta alguna. */
export type PuntoDeDispersion = { codigo: string; etiqueta: string; x: number; y: number } | null;

/** Los puntos de un resultado de dispersión en las categorías dadas, por código. */
export function puntosPorCodigo(r: Resultado, columnas: readonly Segmento[], que: QueSeCompara): PuntoDeDispersion[] {
  const [px, py] = r.partes;
  return columnas.map((s) => {
    const cx = px ? celdaDelIndicador(px.resultado, que, s.codigo) : undefined;
    const cy = py ? celdaDelIndicador(py.resultado, que, s.codigo) : undefined;
    return dibujable(cx) && dibujable(cy) ? { codigo: s.codigo, etiqueta: s.etiqueta, x: cx.valor, y: cy.valor } : null;
  });
}

type Eje = ReturnType<typeof marcasDelEje>;
const pos = (v: number, e: Eje) => ((v - e.lo) / Math.max(1e-6, e.hi - e.lo)) * 100;
const corto = (v: number, e: EscalaDelIndicador) => (e.tipo === "promedio" ? formatoDecimal(v, 1) : formatoDecimal(v * 100, 0));
const texto = (v: number, e: EscalaDelIndicador) => (e.tipo === "promedio" ? formatoDecimal(v, 2) : formatoPorcentaje(v));

/** Las marcas que se escriben: todas en el plano grande; en un panel, la primera y la última. */
const escritas = (e: Eje, pocas: boolean) => (pocas ? e.marcas.filter((_m, i) => i === 0 || i === e.marcas.length - 1) : e.marcas);

function Plano({ ex, ey, escala, children, nombres }: { ex: Eje; ey: Eje; escala: EscalaDelIndicador; children: ReactNode; nombres: { x: string; y: string } | null }) {
  const pocas = nombres === null;
  return (
    <span className="tb-dcmp">
      <span className="tb-dcmp-plano">
        {ey.marcas.map((m) => (
          <span key={`y${m}`} className="tb-dcmp-guia-y" style={{ top: `${100 - pos(m, ey)}%` }}>
            {escritas(ey, pocas).includes(m) ? <small>{corto(m, escala)}</small> : null}
          </span>
        ))}
        {ex.marcas.map((m, i) => (
          // La última marca termina en el borde del plano, no lo cruza: centrada, la mitad quedaba fuera del bloque.
          <span key={`x${m}`} className={`tb-dcmp-guia-x${i === ex.marcas.length - 1 ? " is-fin" : ""}`} style={{ left: `${pos(m, ex)}%` }}>
            {escritas(ex, pocas).includes(m) ? <small>{corto(m, escala)}</small> : null}
          </span>
        ))}
        {children}
      </span>
      {nombres ? <Ejes nombres={nombres} /> : <span className="tb-dcmp-ejes" aria-hidden="true" />}
    </span>
  );
}

function Ejes({ nombres }: { nombres: { x: string; y: string } }) {
  return (
    <span className="tb-dcmp-ejes">
      <span title={nombres.y}>{`Vertical: ${nombres.y}`}</span>
      <span title={nombres.x}>{`Horizontal: ${nombres.x}`}</span>
    </span>
  );
}

export type DispersionPorGrupoProps = BloqueProps & { listo: ListoPorPartes; forma: "emparejados" | "paneles"; ancho: number };

export function DispersionPorGrupo({ bloque, contexto, listo, forma, ancho }: DispersionPorGrupoProps) {
  const trama = `tb-trama-${useId().replace(/:/g, "")}`;
  const total = listo.total;
  const que = queSeCompara(bloque);
  const datos = datosDePartes(listo);
  const pie = total?.base != null ? `${rotuloDelTotal(total)}, ${formatoCasos(total.base)}` : null;
  if (!total || !que || total.partes.length < 2) {
    return (
      <BloqueMarco bloque={bloque} contexto={contexto} pie={pie}>
        <EstadoVacio titulo="Sin datos" detalle="El gráfico sin comparar no trae sus dos preguntas." />
      </BloqueMarco>
    );
  }
  const columnas = columnasDelCalor(total.partes);
  const escala = escalaDelIndicador([total, ...listo.grupos.map((g) => g.r)].flatMap((r) => r.partes.map((p) => p.resultado)), que);
  const deTotal = puntosPorCodigo(total, columnas, que);
  const deGrupos = listo.grupos.map((g) => ({ g, puntos: puntosPorCodigo(g.r, columnas, que) }));
  const todos = [...deTotal, ...deGrupos.flatMap((x) => x.puntos)].filter((p): p is NonNullable<PuntoDeDispersion> => p !== null);
  const ex = marcasDelEje(todos.map((p) => p.x), escala);
  const ey = marcasDelEje(todos.map((p) => p.y), escala);
  const nombres = { x: nombreDePregunta(bloque, total.partes[0], contexto.rotulos), y: nombreDePregunta(bloque, total.partes[1], contexto.rotulos) };
  const comparar = listo.pedido.comparar;
  const eq = {
    columnas: ["Categoría", "Grupo", nombres.x, nombres.y],
    filas: columnas.flatMap((s, i) => [
      [s.etiqueta, rotuloDelTotal(total), ...par(deTotal[i], escala)],
      ...deGrupos.map(({ g, puntos }) => [s.etiqueta, g.etiqueta, ...par(puntos[i], escala)]),
    ]),
  };
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={pie} avisos={total.avisos}>
      <DefinicionDeTrama id={trama} />
      {forma === "emparejados" ? (
        <div className="tb-paneles-marco is-dispersion" data-qa-geometry-group="comparado-dispersion" data-qa-geometry-contract="intrinsic">
          <Leyenda grupos={listo.grupos} contexto={contexto} comparar={comparar} trama={trama} total={total} />
          <Plano ex={ex} ey={ey} escala={escala} nombres={nombres}>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
              {columnas.map((s, i) => {
                const [a, b] = deGrupos.map((x) => x.puntos[i]);
                return a && b ? <line key={s.codigo} className="tb-dcmp-hilo" x1={pos(a.x, ex)} y1={100 - pos(a.y, ey)} x2={pos(b.x, ex)} y2={100 - pos(b.y, ey)} vectorEffect="non-scaling-stroke" /> : null;
              })}
            </svg>
            {deTotal.map((p) => (p ? <span key={`t${p.codigo}`} className="tb-dcmp-punto is-total" style={{ left: `${pos(p.x, ex)}%`, top: `${100 - pos(p.y, ey)}%` }} title={`${rotuloDelTotal(total)}, ${p.etiqueta}`} /> : null))}
            {deGrupos.flatMap(({ g, puntos }, j) =>
              puntos.map((p) =>
                p ? (
                  <span key={`${g.codigo}-${p.codigo}`} className="tb-dcmp-punto" style={{ ...tonoSegmento(contexto, comparar, g.codigo, j), left: `${pos(p.x, ex)}%`, top: `${100 - pos(p.y, ey)}%` }} title={`${g.etiqueta}, ${p.etiqueta}: ${texto(p.x, escala)} y ${texto(p.y, escala)}`}>
                    <MarcaDeGrupo forma={formaDeGrupo(j)} trama={g.chica ? trama : null} />
                  </span>
                ) : null,
              ),
            )}
            {columnas.map((s, i) => {
              const ref = deGrupos.map((x) => x.puntos[i]).find((p) => p !== null) ?? deTotal[i];
              return ref ? (
                <span key={`n${s.codigo}`} className="tb-dcmp-nombre" style={{ left: `${Math.max(...[...deGrupos.map((x) => x.puntos[i]), deTotal[i]].flatMap((p) => (p ? [pos(p.x, ex)] : [])))}%`, top: `${100 - pos(ref.y, ey)}%` }}>
                  {s.etiqueta}
                </span>
              ) : null;
            })}
          </Plano>
        </div>
      ) : (
        <div className="tb-paneles-marco is-dispersion">
        <Ejes nombres={nombres} />
        <PanelesPorGrupo
          ancho={ancho}
          className="is-dispersion"
          paneles={[
            { clave: "total", nombre: rotuloDelTotal(total), base: total.base, chica: false, total: true, contenido: <Panel puntos={deTotal} ex={ex} ey={ey} escala={escala} total /> },
            ...deGrupos.map(({ g, puntos }): PanelDeGrupo => ({ clave: g.codigo, nombre: g.etiqueta, base: g.base, chica: g.chica, contenido: <Panel puntos={puntos} ex={ex} ey={ey} escala={escala} /> })),
          ]}
        />
        </div>
      )}
      <NotasDelComparado datos={datos} contexto={contexto} trama />
      <TablaEquivalente titulo="Cifras de la dispersión comparada" columnas={eq.columnas} filas={eq.filas} />
    </BloqueMarco>
  );
}

const par = (p: PuntoDeDispersion, e: EscalaDelIndicador): string[] => (p ? [texto(p.x, e), texto(p.y, e)] : [SIN_CIFRA, SIN_CIFRA]);

function Panel({ puntos, ex, ey, escala, total = false }: { puntos: PuntoDeDispersion[]; ex: Eje; ey: Eje; escala: EscalaDelIndicador; total?: boolean }) {
  return (
    <Plano ex={ex} ey={ey} escala={escala} nombres={null}>
      {puntos.map((p) =>
        p ? (
          <span key={p.codigo} className={`tb-dcmp-punto${total ? " is-total" : ""}`} style={{ "--tb-tono": "var(--pulso-data-seq-4)", left: `${pos(p.x, ex)}%`, top: `${100 - pos(p.y, ey)}%` } as CSSProperties} title={`${p.etiqueta}: ${texto(p.x, escala)} y ${texto(p.y, escala)}`}>
            {total ? null : <MarcaDeGrupo forma="circulo" trama={null} />}
          </span>
        ) : null,
      )}
    </Plano>
  );
}

function Leyenda({ grupos, contexto, comparar, trama, total }: { grupos: ListoPorPartes["grupos"]; contexto: ContextoDeBloque; comparar: string; trama: string; total: Resultado }) {
  return (
    <ul className="tb-dcmp-ley">
      <li>
        <span className="tb-dcmp-punto is-total" style={{ position: "static", transform: "none" }} aria-hidden="true" />
        Total
        {total.base !== null ? <small>{formatoCasos(total.base)}</small> : null}
      </li>
      {grupos.map((g, j) => (
        <li key={g.codigo} style={tonoSegmento(contexto, comparar, g.codigo, j)}>
          <MarcaDeGrupo forma={formaDeGrupo(j)} trama={g.chica ? trama : null} />
          {g.etiqueta}
          {g.base !== null ? <small className={g.chica ? "tb-comparado-chica-casos" : undefined}>{formatoCasos(g.base)}</small> : null}
        </li>
      ))}
    </ul>
  );
}

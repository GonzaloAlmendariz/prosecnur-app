/**
 * Fila de cifras: de dos a seis cifras destacadas, una al lado de otra
 * (prototipo aprobado, `bloques.js`, `cifras`).
 *
 * Cada cifra es un ítem de la consulta (`consulta.items`) y su resultado es la
 * parte con la misma clave (`partes.ts`). La celda se elige por el código del
 * ítem, igual que en la Cifra destacada (`vistaDeCelda`): elegir no es
 * calcular. Una cifra de la misma pregunta que el filtro activo la calcula R
 * sin ese filtro y aquí se dice "Total del estudio".
 *
 * Las cifras comparten marco (C2): el mismo ancho y el mismo alto aunque una
 * no tenga cifra, y el vacío queda dentro de su celda (C3).
 */

import type { BloqueProps, ContextoDeBloque } from "../modelo/contratoVista";
import type { Bloque, ItemDeCifra, Resultado } from "../modelo/tipos";
import { BloqueMarco, enteroDelAspecto, segunCarga } from "./BloqueMarco";
import { celdaPorCodigo, vistaDeCelda } from "./Cifra";
import { EstadoVacio, GuionSinCifra } from "./estados";
import { NOTA_SIN_SU_FILTRO, nombreDePregunta, partesDe, rotuloPropioDeItem, sinSuFiltro } from "./partes";

/** Rótulo bajo la cifra: el que escribió el analista, "Casos" en un conteo, o la pregunta y la opción. */
export function rotuloDeItem(bloque: Bloque, item: ItemDeCifra, r: Resultado | null, rotulos: Readonly<Record<string, string>>): string {
  const propio = rotuloPropioDeItem(bloque, item.id);
  if (propio) return propio;
  if (item.medida === "conteo" || !item.variables.length) return "Casos";
  const pregunta = nombreDePregunta(bloque, item.variables[0], rotulos);
  if (item.medida === "media" || item.medida === "promedio") return `${pregunta}, promedio`;
  const celda = r ? celdaPorCodigo(r, item.codigo) : undefined;
  if (!celda?.etiqueta || r?.base === null) return pregunta;
  // "¿Cuál es su sexo? Mujer" y "Confía en las normas: De acuerdo", sin dos signos seguidos.
  if (/[?!]$/.test(pregunta)) return `${pregunta} ${celda.etiqueta}`;
  return `${pregunta.replace(/[.:;,]+$/, "")}: ${celda.etiqueta}`;
}

type CifraDeFilaProps = { bloque: Bloque; item: ItemDeCifra; r: Resultado | undefined; contexto: ContextoDeBloque; decimales: number };

function CifraDeFila({ bloque, item, r, contexto, decimales }: CifraDeFilaProps) {
  const rotulo = rotuloDeItem(bloque, item, r ?? null, contexto.rotulos);
  if (item.medida === "promedio") {
    return (
      <div className="tb-cifra" data-estado="sin" data-qa-geometry-member>
        <span className="tb-cifra-num is-sin">
          <GuionSinCifra />
        </span>
        <span className="tb-cifra-rot">{rotulo}</span>
        <span className="tb-cifra-base">Todavía no se calcula</span>
        <span className="tb-cifra-causa">El promedio de una escala todavía no se calcula en el tablero.</span>
      </div>
    );
  }
  if (!r) {
    return (
      <div className="tb-cifra" data-estado="sin" data-qa-geometry-member>
        <span className="tb-cifra-num is-sin">
          <GuionSinCifra />
        </span>
        <span className="tb-cifra-rot">{rotulo}</span>
        <span className="tb-cifra-causa">El resultado no trae esta cifra.</span>
      </div>
    );
  }
  const vista = vistaDeCelda(celdaPorCodigo(r, item.codigo), r, decimales, contexto);
  const total = sinSuFiltro(r);
  const base = vista.tipo === "sin" ? "" : vista.base;
  return (
    <div className="tb-cifra" data-estado={vista.tipo} data-qa-geometry-member>
      {vista.tipo === "cifra" ? (
        <b className="tb-cifra-num">{vista.texto}</b>
      ) : vista.tipo === "conteo" ? (
        <b className="tb-cifra-num is-conteo">
          {vista.n}
          <small> {vista.de}</small>
        </b>
      ) : (
        <span className="tb-cifra-num is-sin">
          <GuionSinCifra />
        </span>
      )}
      {vista.tipo === "cifra" && vista.proporcion !== null ? (
        <span className="tb-cifra-mini" aria-hidden="true">
          <i style={{ width: `${Math.max(0, Math.min(100, vista.proporcion * 100))}%` }} />
        </span>
      ) : null}
      <span className="tb-cifra-rot" title={rotulo}>
        {rotulo}
      </span>
      {vista.tipo === "sin" ? (
        <>
          <span className="tb-cifra-base">{vista.titulo}</span>
          <span className="tb-cifra-causa">{vista.causa}</span>
        </>
      ) : base ? (
        <span className="tb-cifra-base">{base}</span>
      ) : null}
      {total ? <span className="tb-cifra-nota">{NOTA_SIN_SU_FILTRO}</span> : null}
    </div>
  );
}

export function FilaCifras({ bloque, carga, contexto }: BloqueProps) {
  const items = bloque.consulta?.items ?? [];
  const decimales = enteroDelAspecto(bloque.aspecto, "decimales", 1, 0, 3);
  return (
    <BloqueMarco bloque={bloque} contexto={contexto}>
      {segunCarga(carga, (r) => {
        if (!items.length) return <EstadoVacio titulo="Sin cifras" detalle="Añade de dos a seis cifras desde el panel." />;
        if (!r) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene cifras elegidas." />;
        const lectura = partesDe(bloque, r);
        if (lectura.estado === "sin_partes") {
          return <EstadoVacio titulo="Todavía no se calcula" detalle="Esta versión no calcula una fila de cifras." />;
        }
        const porClave = new Map(lectura.partes.map((p) => [p.clave, p.resultado]));
        return (
          <div className="tb-cifras" data-qa-geometry-group={`cifras-${bloque.id}`} data-qa-geometry-contract="equal" style={{ ["--tb-n" as string]: items.length }}>
            {items.map((it) => (
              <CifraDeFila key={it.id} bloque={bloque} item={it} r={porClave.get(it.id)} contexto={contexto} decimales={decimales} />
            ))}
          </div>
        );
      })}
    </BloqueMarco>
  );
}

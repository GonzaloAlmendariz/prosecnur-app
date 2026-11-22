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
import { leerFormato, type FormatoDeBloque } from "../modelo/formatoBloque";
import { BloqueMarco, etiquetaDeCategoria, rotuloCortoDe, segunCarga } from "./BloqueMarco";
import { celdaPorCodigo, decimalesDeLaCifra, rotuloDePromedio } from "./Cifra";
import { CifraSuelta } from "./CifraSuelta";
import { comparaConTotal } from "./marcas/MarcaTotal";
import { EstadoPorCompletar, EstadoVacio, GuionSinCifra } from "./estados";
import { nombreDePregunta, notaSinSuFiltro, partesDe, rotuloPropioDeItem } from "./partes";
import { formatoCasos } from "../modelo/formato";

/** Rótulo bajo la cifra: el que escribió el analista, "Casos" en un conteo, o la pregunta y la opción. */
export function rotuloDeItem(
  bloque: Bloque,
  item: ItemDeCifra,
  r: Resultado | null,
  rotulos: Readonly<Record<string, string>>,
  enunciadoDeFuente?: (variable: string) => string | undefined,
): string {
  const propio = rotuloPropioDeItem(bloque, item.id);
  if (propio) return propio;
  if (item.medida === "conteo" || !item.variables.length) return "Casos";
  const pregunta = nombreDePregunta(bloque, item.variables[0], rotulos, enunciadoDeFuente);
  if (item.medida === "media") return `${pregunta}, promedio`;
  if (item.medida === "promedio") return r ? `${pregunta.replace(/[.:;,]+$/, "")}: ${rotuloDePromedio(r).toLocaleLowerCase("es")}` : `${pregunta}, promedio`;
  const celda = r ? celdaPorCodigo(r, item.codigo) : undefined;
  if (!celda?.etiqueta || r?.base === null) return pregunta;
  // "¿Cuál es su sexo? Mujer" y "Confía en las normas: De acuerdo", sin dos signos seguidos.
  if (/[?!]$/.test(pregunta)) return `${pregunta} ${celda.etiqueta}`;
  return `${pregunta.replace(/[.:;,]+$/, "")}: ${celda.etiqueta}`;
}

type CifraDeFilaProps = { bloque: Bloque; item: ItemDeCifra; r: Resultado | undefined; contexto: ContextoDeBloque; formato: FormatoDeBloque };

function CifraDeFila({ bloque, item, r, contexto, formato }: CifraDeFilaProps) {
  const rotulo = rotuloDeItem(bloque, item, r ?? null, contexto.rotulos);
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
  return (
    <CifraSuelta
      celda={celdaPorCodigo(r, item.codigo)}
      r={r}
      decimales={decimalesDeLaCifra(bloque, r, item.medida)}
      contexto={contexto}
      rotulo={rotulo}
      comparar={comparaConTotal(!!bloque.consulta?.comparar_total, r.corte)}
      formato={formato}
      nota={notaSinSuFiltro(
        r,
        item.variables[0] ?? "",
        (v) => rotuloCortoDe(bloque, contexto, v),
        (v, c) => etiquetaDeCategoria(contexto, v, c),
        formatoCasos,
      )}
      enFila
    />
  );
}

/** Avisos de todas las partes, para el pie del bloque (`causas.notasDeAvisos` los redacta y quita repetidos). */
function avisosDePartes(carga: BloqueProps["carga"]) {
  if (carga.estado !== "listo" || !carga.resultado) return [];
  const r = carga.resultado;
  return [...r.avisos, ...r.partes.flatMap((p) => p.resultado.avisos)];
}

export function FilaCifras({ bloque, carga, contexto }: BloqueProps) {
  const items = bloque.consulta?.items ?? [];
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} avisos={avisosDePartes(carga)}>
      {segunCarga(carga, (r) => {
        if (!items.length) return <EstadoPorCompletar titulo="Sin cifras" instruccion="Añade de dos a seis cifras desde el panel." modo={contexto.modo} />;
        if (!r) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene cifras elegidas." />;
        const lectura = partesDe(bloque, r);
        if (lectura.estado === "sin_partes") {
          return <EstadoVacio titulo="Todavía no se calcula" detalle="Esta versión no calcula una fila de cifras." />;
        }
        const porClave = new Map(lectura.partes.map((p) => [p.clave, p.resultado]));
        const formato = leerFormato(bloque.aspecto);
        return (
          <div className="tb-cifras" data-qa-geometry-group={`cifras-${bloque.id}`} data-qa-geometry-contract="equal" style={{ ["--tb-n" as string]: items.length }}>
            {items.map((it) => (
              <CifraDeFila key={it.id} bloque={bloque} item={it} r={porClave.get(it.id)} contexto={contexto} formato={formato} />
            ))}
          </div>
        );
      }, bloque, contexto.modo)}
    </BloqueMarco>
  );
}

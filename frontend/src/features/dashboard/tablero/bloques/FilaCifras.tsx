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

import { useLayoutEffect, useRef, useState } from "react";
import type { BloqueProps, ContextoDeBloque } from "../modelo/contratoVista";
import type { Bloque, ItemDeCifra, ParteDeResultado, Resultado } from "../modelo/tipos";
import { leerFormato, type FormatoDeBloque } from "../modelo/formatoBloque";
import { BloqueMarco, etiquetaDeCategoria, rotuloCortoDe, segunCarga } from "./BloqueMarco";
import { celdaPorCodigo, decimalesDeLaCifra, rotuloDePromedio } from "./Cifra";
import { CifraSuelta } from "./CifraSuelta";
import { comparaConTotal } from "./marcas/MarcaTotal";
import { EstadoPorCompletar, EstadoVacio, GuionSinCifra } from "./estados";
import { conMediana, conPromedio, conSuOpcion, nombreDePregunta, notaSinSuFiltro, partesDe, rotuloPropioDeItem, unidadDeItem } from "./partes";
import { formatoCasos } from "../modelo/formato";
import { cifrasFuera, columnasEnLaFila } from "./columnasDeLaFila";

/**
 * Rótulo bajo la cifra: el que escribió el analista, "Casos" en un conteo, o la pregunta y la opción. La pregunta se
 * nombra en el orden de `nombreDePregunta` (rótulo del documento, enunciado guardado, texto del motor de la `parte`,
 * enunciado de la fuente) y la opción, por la celda o, sin ella, por el texto que el motor entrega con la parte
 * (`rotuloDeCifraDelMotor` sigue la misma regla). Nunca el código de la variable cuando hay texto.
 */
export function rotuloDeItem(
  bloque: Bloque,
  item: ItemDeCifra,
  r: Resultado | null,
  rotulos: Readonly<Record<string, string>>,
  enunciadoDeFuente?: (variable: string) => string | undefined,
  parte?: Pick<ParteDeResultado, "etiqueta" | "etiqueta_opcion"> | null,
): string {
  const propio = rotuloPropioDeItem(bloque, item.id);
  if (propio) return propio;
  if (item.medida === "conteo" || !item.variables.length) return "Casos";
  const pregunta = nombreDePregunta(bloque, { clave: item.variables[0], etiqueta: parte?.etiqueta }, rotulos, enunciadoDeFuente);
  if (item.medida === "media") return conPromedio(pregunta);
  if (item.medida === "mediana") return conMediana(pregunta);
  if (item.medida === "promedio") return r ? `${pregunta.replace(/[.:;,]+$/, "")}: ${rotuloDePromedio(r).toLocaleLowerCase("es")}` : conPromedio(pregunta);
  const celda = r ? celdaPorCodigo(r, item.codigo) : undefined;
  const opcion = r?.base === null ? null : celda?.etiqueta || parte?.etiqueta_opcion?.trim() || null;
  return opcion ? conSuOpcion(pregunta, opcion) : pregunta;
}

type CifraDeFilaProps = {
  bloque: Bloque;
  item: ItemDeCifra;
  parte: ParteDeResultado | undefined;
  contexto: ContextoDeBloque;
  formato: FormatoDeBloque;
  /** La causa del motor si esta cifra no se pudo calcular y las demás sí (`partes_sin_calcular`), con su pregunta. */
  sinCalcular?: { causa: string; etiqueta?: string } | undefined;
};

function CifraDeFila({ bloque, item, parte, contexto, formato, sinCalcular }: CifraDeFilaProps) {
  const r = parte?.resultado;
  const causa = sinCalcular?.causa;
  const rotulo = rotuloDeItem(bloque, item, r ?? null, contexto.rotulos, undefined, parte ?? (sinCalcular?.etiqueta ? { etiqueta: sinCalcular.etiqueta } : null));
  if (!r) {
    // Una cifra que el motor no calcula dice su causa donde iría el número; las demás de la fila se dibujan.
    return (
      <div className="tb-cifra" data-estado={causa ? "error" : "sin"} data-qa-geometry-member>
        {causa ? null : (
          <span className="tb-cifra-num is-sin">
            <GuionSinCifra />
          </span>
        )}
        <span className="tb-cifra-rot" title={rotulo}>{rotulo}</span>
        <span className="tb-cifra-causa">{causa ?? "El resultado no trae esta cifra."}</span>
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
      unidad={unidadDeItem(bloque, item.id)}
    />
  );
}

/** Avisos de todas las partes, para el pie del bloque (`causas.notasDeAvisos` los redacta y quita repetidos). */
function avisosDePartes(carga: BloqueProps["carga"]) {
  if (carga.estado !== "listo" || !carga.resultado) return [];
  const r = carga.resultado;
  return [...r.avisos, ...r.partes.flatMap((p) => p.resultado.avisos)];
}

/**
 * En una celda baja la fila no cabe con rótulos de dos líneas: el cuerpo se desplazaba y la base de cada cifra quedaba
 * bajo un borde desvanecido. Si no cabe, el rótulo va en una línea (entero en `title`) y la causa de una cifra sin
 * calcular en dos (`data-apretada`, `bloques.css`). Se mide sin la marca para no quedarse en ella cuando la celda crece.
 */
function apretarSiNoCabe(fila: HTMLElement) {
  const cuerpo = fila.closest<HTMLElement>(".tb-bloque-cuerpo");
  if (!cuerpo || cuerpo.clientHeight <= 0) return;
  fila.removeAttribute("data-apretada");
  if (cuerpo.scrollHeight > cuerpo.clientHeight + 1) fila.dataset.apretada = "si";
}

/**
 * Cuántas filas de cifras deja ver la celda: el alto del cuerpo entre el alto de una cifra. Solo en una celda de filas
 * fijas (lienzo o página que se lee); en una lámina, una escena o pantalla completa, todas.
 */
function filasQueCaben(fila: HTMLElement): number {
  const cuerpo = fila.closest<HTMLElement>(".tb-bloque-cuerpo");
  const primera = fila.querySelector<HTMLElement>(":scope > .tb-cifra:not([data-fuera])");
  if (!cuerpo || !primera || !fila.closest(".tablero-celda-contenido, .tb-celda") || cuerpo.clientHeight <= 0 || primera.offsetHeight <= 0) return Infinity;
  if (typeof document !== "undefined" && document.fullscreenElement && document.fullscreenElement.contains(fila)) return Infinity;
  const hueco = Number.parseFloat(getComputedStyle(fila).rowGap) || 0;
  const otros = [...cuerpo.children].filter((c) => c !== fila && !c.contains(fila)).reduce((h, c) => h + (c as HTMLElement).offsetHeight, 0);
  return Math.max(1, Math.floor((cuerpo.clientHeight - otros + hueco) / (primera.offsetHeight + hueco)));
}

/**
 * `filasQueCaben` medida con las cifras una debajo de otra y sin apretar. Medida en la fila tal como está, una fila
 * apretada en tres columnas medía el alto de su cifra más alta y nunca volvía a apilarse aunque la celda le diera alto.
 */
function filasQueCabenApiladas(fila: HTMLElement): number {
  const cols = fila.style.getPropertyValue("--tb-cols");
  const compacta = fila.dataset.compacta;
  const apretada = fila.dataset.apretada;
  fila.style.setProperty("--tb-cols", "1");
  delete fila.dataset.compacta;
  delete fila.dataset.apretada;
  const filas = filasQueCaben(fila);
  if (cols) fila.style.setProperty("--tb-cols", cols);
  else fila.style.removeProperty("--tb-cols");
  if (compacta !== undefined) fila.dataset.compacta = compacta;
  if (apretada !== undefined) fila.dataset.apretada = apretada;
  return filas;
}

/** Las cifras de las filas que no se ven salen enteras y el cuerpo dice cuántas (`data-quedan`, nota de `bloques.css`). */
function marcarFuera(fila: HTMLElement, fuera: number) {
  const cuerpo = fila.closest<HTMLElement>(".tb-bloque-cuerpo");
  const cifras = [...fila.querySelectorAll<HTMLElement>(":scope > .tb-cifra")];
  cifras.forEach((c, i) => {
    if (fuera > 0 && i >= cifras.length - fuera) c.dataset.fuera = "si";
    else c.removeAttribute("data-fuera");
  });
  if (!cuerpo) return;
  if (fuera > 0) cuerpo.dataset.quedan = String(fuera);
  else if (fila.querySelector(":scope > .tb-cifra")) cuerpo.removeAttribute("data-quedan");
}

/**
 * Columnas de la fila (`columnasDeLaFila`): todas en una fila si caben, si no filas parejas. Mide el ancho de la fila
 * al montar y cuando cambia; sin medida (antes del primer pintado), la rejilla reparte como siempre.
 */
function useColumnasParejas(n: number) {
  const fila = useRef<HTMLDivElement | null>(null);
  const [columnas, setColumnas] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = fila.current;
    if (!el) return undefined;
    const medir = () => {
      const w = el.clientWidth;
      const filas = filasQueCabenApiladas(el);
      const reparto = w > 0 ? columnasEnLaFila(n, w, filas) : null;
      setColumnas(reparto ? reparto.columnas : null);
      if (reparto?.compacta) el.dataset.compacta = "si";
      else delete el.dataset.compacta;
      apretarSiNoCabe(el);
      marcarFuera(el, reparto ? cifrasFuera(n, reparto.columnas, filasQueCaben(el)) : 0);
    };
    medir();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  });
  return { fila, columnas };
}

export function FilaCifras({ bloque, carga, contexto }: BloqueProps) {
  const items = bloque.consulta?.items ?? [];
  const { fila, columnas } = useColumnasParejas(items.length);
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} datos={carga.estado === "listo" ? carga.resultado : null} avisos={avisosDePartes(carga)}>
      {segunCarga(carga, (r) => {
        if (!items.length) return <EstadoPorCompletar titulo="Sin cifras" instruccion="Se agregan de dos a seis cifras desde el panel." modo={contexto.modo} />;
        if (!r) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene cifras elegidas." />;
        const lectura = partesDe(bloque, r);
        if (lectura.estado === "sin_partes") {
          return <EstadoVacio titulo="Todavía no se calcula" detalle="Esta versión no calcula una fila de cifras." />;
        }
        const porClave = new Map(lectura.partes.map((p) => [p.clave, p]));
        const formato = leerFormato(bloque.aspecto);
        return (
          <div ref={fila} className="tb-cifras" data-qa-geometry-group={`cifras-${bloque.id}`} data-qa-geometry-contract="equal" style={{ ["--tb-n" as string]: items.length, ...(columnas !== null ? { ["--tb-cols" as string]: String(columnas) } : {}) }}>
            {items.map((it) => (
              <CifraDeFila key={it.id} bloque={bloque} item={it} parte={porClave.get(it.id)} contexto={contexto} formato={formato} sinCalcular={r.partes_sin_calcular?.[it.id]} />
            ))}
          </div>
        );
      }, bloque, contexto.modo)}
    </BloqueMarco>
  );
}

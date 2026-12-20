/**
 * Mapa de calor: varias preguntas de escala (filas) por las categorías de un
 * segmento (columnas), con la intensidad del color según la cifra
 * (prototipo aprobado, `bloques.js`, `calor`; `22-v18-maq-hab-completar-calor`).
 *
 * Cada fila es una parte del resultado (una pregunta, con su cruce). La cifra
 * de cada celda es el indicador elegido (`indicador.ts`): el promedio por
 * columna, o el porcentaje de una opción o agrupación. Una celda con base de
 * 5 a 29 o sin cifra no se pinta: queda en blanco con su causa al pie (ADR
 * 0151 §7). El color es geometría del dibujo sobre cifras de R. No calcula nada.
 *
 * La rejilla es una cuadrícula de CSS, oculta al lector de pantalla, que oye la
 * tabla equivalente (`TablaEquivalente`).
 */

import { cifraDePartida, pieDeLaCifra, type Partida } from "./cifraDePartida";
import { faltaEnLaConsulta } from "../modelo/consultaIncompleta";
import { useRef, type CSSProperties } from "react";
import { useBarrasEnLaCelda } from "./BarrasEnLaCelda";
import type { BloqueProps, ContextoDeBloque, Resaltado } from "../modelo/contratoVista";
import { atenuada, useDetalleDelBloque, type MarcaDelDetalle, type PropsDeMarca } from "./detalleDelBloque";
import { formatoCasos, formatoDecimal, formatoPorcentaje } from "../modelo/formato";
import type { Bloque, Celda, ParteDeResultado } from "../modelo/tipos";
import { BloqueMarco, segunCarga } from "./BloqueMarco";
import { causaCortaDeFila } from "./causas";
import { EstadoVacio, LeyendaDeEstados } from "./estados";
import {
  celdaDelIndicador,
  dibujable,
  escalaDelIndicador,
  nombreDelIndicador,
  posicionEnEscala,
  leyendaDeHuecos,
  segmentosDe,
  type EscalaDelIndicador,
  type QueSeCompara,
  type Segmento,
} from "./indicador";
import { baseDeCelda, casosDelGrupo, encabezadoDeGrupo, tituloDeGrupo } from "./baseDeGrupo";
import { baseDePartes, nombreDePregunta, partesDe } from "./partes";
import { TablaEquivalente } from "./Tabla";
import { formatoEntero } from "../modelo/formato";
import { colorDeLaCifra, opcionConColor } from "./colorDeOpcion";
import { LeyendaDelCalor } from "./LeyendaDelCalor";

/**
 * Qué mide el mapa, para el pie: el porcentaje de la opción o agrupación comparada, o el promedio con su
 * escala, y la pregunta de las columnas si tiene rótulo (el nombre interno nunca se muestra).
 */
export function medidaDelCalor(que: QueSeCompara, nombre: string, escala: EscalaDelIndicador, segmento: string | null, partida: Partida = null): string {
  if (!que) return "";
  // Una cifra de partida (sin elegir en el panel) dice de dónde sale, como en el Radar y las Líneas.
  const cifra = que.tipo === "promedio" ? `Promedio, en la escala de ${escala.min} a ${escala.max}` : partida ? pieDeLaCifra(nombre, que, partida) : nombre ? `Porcentaje de "${nombre}"` : "";
  if (!cifra) return "";
  return segmento ? `${cifra}, por ${segmento}` : cifra;
}

export function textoDelIndicador(c: Celda & { valor: number }, escala: EscalaDelIndicador): string {
  return escala.tipo === "promedio" ? formatoDecimal(c.valor, 2) : formatoDecimal(c.valor * 100, 0);
}

function textoAccesible(c: Celda | undefined, escala: EscalaDelIndicador, contextoMinimo: ContextoDeBloque["minimo"], r: ParteDeResultado["resultado"]): string {
  if (dibujable(c)) return escala.tipo === "promedio" ? formatoDecimal(c.valor, 2) : formatoPorcentaje(c.valor);
  if (c?.estado === "base_insuficiente") return `${formatoCasos(c.n)}, sin porcentaje`;
  return c ? causaCortaDeFila(c, r, contextoMinimo) : "Sin cifra";
}

/** El texto de una celda con su base exacta cuando la columna dice un rango ("3.20, 9 casos"). */
export function textoDeCelda(texto: string, s: Segmento, c: Celda | undefined): string {
  const base = c ? baseDeCelda(s, c.denominador) : null;
  return base ? `${texto}, ${base}` : texto;
}

/**
 * Columnas: los segmentos de todas las partes, en el orden en que aparecen. La base de una columna es la que traen
 * las partes; si dos preguntas traen bases distintas para el mismo grupo, `base` es la menor y `baseHasta` la mayor
 * (el rango sale de lo que el resultado ya trae). Sin base queda solo cuando ninguna parte la trae.
 */
export function columnasDelCalor(partes: readonly ParteDeResultado[]): Segmento[] {
  const out = new Map<string, Segmento>();
  const minimos = new Map<string, number>();
  const maximos = new Map<string, number>();
  for (const p of partes) {
    for (const s of segmentosDe(p.resultado)) {
      if (!out.has(s.codigo)) out.set(s.codigo, { codigo: s.codigo, etiqueta: s.etiqueta, base: null });
      if (s.base === null) continue;
      minimos.set(s.codigo, Math.min(minimos.get(s.codigo) ?? s.base, s.base));
      maximos.set(s.codigo, Math.max(maximos.get(s.codigo) ?? s.base, s.base));
    }
  }
  return [...out.values()].map((s) => {
    const min = minimos.get(s.codigo);
    const max = maximos.get(s.codigo);
    if (min === undefined || max === undefined) return s;
    return max === min ? { ...s, base: min } : { ...s, base: min, baseHasta: max };
  });
}

type Cuerpo = {
  bloque: Bloque;
  partes: ParteDeResultado[];
  que: QueSeCompara;
  contexto: ContextoDeBloque;
  resaltado: Resaltado;
  puedeResaltar: boolean;
  marca: (m: MarcaDelDetalle, teclado?: boolean) => PropsDeMarca;
};

/** Lo que dice la fila de una pregunta que llegó sin partir por los grupos de las columnas. */
export const FILA_SIN_GRUPOS = "Sin partir por grupos";

function Rejilla({ bloque, partes, que, contexto, resaltado, puedeResaltar, marca }: Cuerpo) {
  // En una celda de filas fijas, las preguntas que no caben salen enteras y el cuerpo dice "y N más" (`BarrasEnLaCelda.ts`).
  const lista = useRef<HTMLDivElement | null>(null);
  useBarrasEnLaCelda(lista, contexto.modo !== "lamina");
  const segmento = bloque.consulta?.cruce ?? null;
  const lector = contexto.modo === "lector";
  const columnas = columnasDelCalor(partes);
  const escala = escalaDelIndicador(partes.map((p) => p.resultado), que);
  const todas: (Celda | undefined)[] = [];
  const filas = partes.map((p) => {
    // Una pregunta que llegó sin partir por grupos no tiene celdas: su fila lo dice en lugar de quedar en blanco.
    const sinGrupos = segmentosDe(p.resultado).length === 0;
    return {
      nombre: nombreDePregunta(bloque, p, contexto.rotulos),
      sinGrupos,
      celdas: sinGrupos
        ? []
        : columnas.map((s) => {
            const c = celdaDelIndicador(p.resultado, que, s.codigo);
            todas.push(c);
            return { s, c, r: p.resultado };
          }),
    };
  });
  const eq = {
    columnas: ["Pregunta", ...columnas.map(encabezadoDeGrupo)],
    filas: filas.map((f) => [f.nombre, ...(f.sinGrupos ? columnas.map(() => FILA_SIN_GRUPOS) : f.celdas.map(({ s, c, r }) => textoDeCelda(textoAccesible(c, escala, contexto.minimo, r), s, c)))]),
  };
  // Con colores elegidos para la lista, la intensidad va hacia el color de la opción que se compara.
  const variable = partes[0]?.clave ?? null;
  const codigo = que?.tipo === "codigo" ? que.codigo : null;
  const deLista = colorDeLaCifra(contexto, variable, codigo);
  const claroDeLista = deLista ? (opcionConColor(contexto, variable, codigo)?.claro ?? false) : false;
  return (
    <>
      <div ref={lista} className="tb-calor" style={{ "--tb-cols": columnas.length, ...(deLista ? { "--tb-calor-tono": deLista } : {}) } as CSSProperties} aria-hidden="true" data-qa-geometry-group="calor-filas" data-qa-geometry-contract="intrinsic">
        {/* La esquina de la rejilla está vacía a propósito: es suyo ese vacío. */}
        <span className="tb-calor-esquina" data-qa-geometry-capacity="owned" />
        {columnas.map((s) => (
          <span key={s.codigo} className={`tb-calor-col${atenuada(resaltado, segmento, s.codigo) ? " is-atenuado" : ""}`} title={tituloDeGrupo(s)}>
            {s.etiqueta}
            {s.base !== null ? (
              <small className="tb-calor-base" data-rango={s.baseHasta != null ? "si" : undefined}>
                {casosDelGrupo(s.base, s.baseHasta)}
              </small>
            ) : null}
          </span>
        ))}
        {filas.map((f, i) => (
          <div key={i} className="tb-calor-fila">
            <span className="tb-calor-rot" title={f.nombre}>
              {f.nombre}
            </span>
            {f.sinGrupos ? (
              <span className="tb-calor-celda is-vacia is-sin-grupos" style={{ gridColumn: `span ${columnas.length}` }}>
                {FILA_SIN_GRUPOS}
              </span>
            ) : null}
            {f.celdas.map(({ s, c, r }) => {
              if (!dibujable(c)) {
                return (
                  <span key={s.codigo} className="tb-calor-celda is-vacia" title={textoDeCelda(textoAccesible(c, escala, contexto.minimo, r), s, c)}>
                    {c?.estado === "base_insuficiente" ? <small>{formatoEntero(c.n)}</small> : null}
                  </span>
                );
              }
              const t = posicionEnEscala(c.valor, escala);
              const pct = Math.round(12 + t * 88);
              return (
                // La clave lleva el valor: con otro filtro la celda se vuelve a montar y su color nuevo aparece por opacidad.
                <span
                  key={`${s.codigo}-${pct}`}
                  className={`tb-calor-celda tb-aparece${pct > 55 && !claroDeLista ? " is-oscura" : ""}${atenuada(resaltado, segmento, s.codigo) ? " is-atenuado" : ""}`}
                  style={{ "--tb-calor": `${pct}%` } as CSSProperties}
                  title={lector && !baseDeCelda(s, c.denominador) ? undefined : `${f.nombre}, ${s.etiqueta}: ${textoDeCelda(textoAccesible(c, escala, contexto.minimo, r), s, c)}`}
                  {...marca(
                    {
                      celda: { ...c, etiqueta: `${f.nombre.replace(/[.:;,]+$/, "")}, ${s.etiqueta}` },
                      resultado: r,
                      categoria: puedeResaltar && segmento ? { variable: segmento, codigo: s.codigo } : null,
                    },
                    false,
                  )}
                >
                  {textoDelIndicador(c, escala)}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      {todas.some((c) => dibujable(c)) ? <LeyendaDelCalor escala={escala} tono={deLista} /> : null}
      <TablaEquivalente titulo={nombreDelIndicador(partes.map((p) => p.resultado), que)} columnas={eq.columnas} filas={eq.filas} />
      <LeyendaDeEstados
        texto={leyendaDeHuecos(
          todas,
          `Celdas en blanco: menos de ${contexto.minimo.suprimir} casos, base de ${contexto.minimo.suprimir} a ${contexto.minimo.insuficiente - 1} casos (se muestra el conteo) o una cifra que permitiría deducir otra.`,
          "Celdas en blanco: sin casos con este filtro.",
        )}
      />
    </>
  );
}

/**
 * Lo que dice un mapa de calor al que le falta una elección del analista (C3): qué falta, en llano, también en la
 * Vista previa y en el tablero publicado; en el editor, además, dónde se elige.
 */
export function textoDeLoQueFalta(falta: "segmento" | "cifra", modo: ContextoDeBloque["modo"]): { titulo: string; detalle: string } {
  const editor = modo === "editor";
  if (falta === "segmento") {
    return {
      titulo: "Mapa sin columnas",
      detalle: editor ? "La pregunta que forma las columnas se elige en el panel, en Comparar por." : "El bloque no tiene la pregunta que forma las columnas.",
    };
  }
  return {
    titulo: "Mapa sin cifra",
    detalle: editor
      ? "La opción, la agrupación o el promedio que se compara se elige en el panel."
      : "El bloque no tiene elegida la cifra que se compara en cada celda.",
  };
}

export function MapaCalor({ bloque, carga, contexto, resaltado, alResaltar }: BloqueProps) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  const { props: marca, detalle } = useDetalleDelBloque(bloque, contexto, alResaltar);
  const lectura = r ? partesDe(bloque, r) : null;
  // Sin cifra elegida parte de la suma favorable en una escala, o de la primera opción (`cifraDePartida.ts`).
  const { que, partes, partida } = cifraDePartida(bloque, lectura?.estado === "partes" ? lectura.partes : [], contexto);
  const nombre = nombreDelIndicador(partes.map((p) => p.resultado), que);
  const cruce = bloque.consulta?.cruce ?? null;
  const segmento = cruce ? (contexto.rotulos[cruce] ?? null) : null;
  const medida = medidaDelCalor(que, nombre, escalaDelIndicador(partes.map((p) => p.resultado), que), segmento, partida);
  const bases = baseDePartes(
    partes.map((p) => p.resultado.base).filter((b): b is number => b !== null),
    formatoCasos,
    formatoEntero,
  );
  const pie = [medida, bases].filter(Boolean).join(". ");
  // Lo que falta se decide con el documento, antes que la carga: sin la pregunta de las columnas el motor rechaza
  // la consulta, y el bloque diría que no pudo cargar en vez de pedir lo que falta.
  // La misma definición con que `useResultados` decide no pedirla (`faltaEnLaConsulta`); sin pregunta lo dice
  // `segunCarga`.
  const enConsulta = faltaEnLaConsulta(bloque);
  // Sin cifra elegida el bloque parte de una (`cifraDePartida`): solo falta si, ya con sus cifras, no hay ninguna que proponer.
  const falta = enConsulta === "pregunta" ? null : enConsulta === "segmento" ? "segmento" : lectura?.estado === "partes" && !que ? "cifra" : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} datos={r} pie={falta ? null : pie || null} avisos={r ? [...r.avisos, ...r.partes.flatMap((p) => p.resultado.avisos)] : []} flotante={detalle}>
      {falta ? (
        <EstadoVacio {...textoDeLoQueFalta(falta, contexto.modo)} />
      ) : (
        segunCarga(
          carga,
          (res) => {
            if (!res || !lectura || !que) return <EstadoVacio titulo="Sin datos" detalle="El bloque no tiene preguntas elegidas." />;
            if (lectura.estado === "sin_partes") return <EstadoVacio titulo="Todavía no se calcula" detalle="Esta versión no calcula varias preguntas en un bloque." />;
            // Las columnas son los grupos de cada parte: si ninguna llegó partida, se dice en lugar de dibujar una rejilla vacía.
            if (!columnasDelCalor(partes).length) return <EstadoVacio titulo="Mapa sin columnas" detalle="Las preguntas llegaron sin partir por grupos." />;
            return <Rejilla bloque={bloque} partes={partes} que={que} contexto={contexto} resaltado={resaltado} puedeResaltar={!!alResaltar} marca={marca} />;
          },
          bloque,
          contexto.modo,
        )
      )}
    </BloqueMarco>
  );
}

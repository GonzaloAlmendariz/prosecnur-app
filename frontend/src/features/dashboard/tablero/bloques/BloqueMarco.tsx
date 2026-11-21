/**
 * Marco común de los bloques: título, aviso de base insuficiente, ficha del
 * filtro cuando el bloque muestra otra cosa que el resto de la página, cuerpo y
 * base al pie (prototipo aprobado, `tablero.js`, `crearArticulo`).
 *
 * El marco no depende de los datos: con 0, 1 o muchas filas, con o sin cifra,
 * conserva el tamaño que le da la rejilla (C2) y el vacío vive dentro (C3).
 *
 * Sin store: recibe todo por props (`modelo/contratoVista.ts`).
 */

import { useId, type ReactNode } from "react";
import { CATALOGO } from "../modelo/catalogo";
import type { BloqueProps, CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import { corteDelBloque, notaDeFiltros, type CorteDelBloque } from "../modelo/corteDeBloque";
import { esEnunciado, tituloDePregunta } from "../modelo/rotulos";
import type { Aviso, Bloque, ObjetoLibre, Resultado, Tablero } from "../modelo/tipos";
import { notasDeAvisos } from "./causas";
import { enunciadoGuardado } from "./partes";
import { AvisoDeConteos, EstadoCargando, EstadoError, EstadoVacio } from "./estados";

// --- Lecturas del aspecto ---------------------------------------------------------

/** Texto libre del aspecto, o `null` si no es un texto con contenido. */
export function textoDelAspecto(aspecto: ObjetoLibre, clave: string): string | null {
  const v = aspecto[clave];
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}

/** Entero del aspecto dentro de un rango, o el valor de partida. */
export function enteroDelAspecto(aspecto: ObjetoLibre, clave: string, partida: number, min: number, max: number): number {
  const v = aspecto[clave];
  return typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : partida;
}

/**
 * Título del bloque. El que puso el analista, tal cual si es un rótulo; si es
 * el enunciado de la pregunta (lo que la plantilla pone de partida), el rótulo
 * del documento o, sin él, el enunciado completo, que la hoja recorta a dos
 * líneas y deja entero en `title` (`modelo/rotulos.ts`, `tituloDePregunta`).
 * No se recorta por palabras: dos preguntas distintas daban el mismo título.
 * Nunca el nombre del tipo de bloque cuando el bloque tiene pregunta.
 * `completo` es el enunciado cuando el título es otro texto (el rótulo).
 */
export function tituloCompletoDelBloque(bloque: Bloque, rotulos: Tablero["rotulos"]): { titulo: string; completo: string | null } {
  const propio = textoDelAspecto(bloque.aspecto, "titulo");
  const variables = bloque.consulta?.variables ?? [];
  const variable = variables.length === 1 ? variables[0] : null;
  if (propio && !esEnunciado(propio)) return { titulo: propio, completo: null };
  if (propio) return tituloDePregunta(variable, propio, rotulos);
  if (variable) return { titulo: rotulos[variable] ?? variable, completo: null };
  // Una fila reúne varias cifras: su título de partida no es el de la primera ("Casos").
  if (bloque.tipo === "fila_cifras") return { titulo: "Cifras clave", completo: null };
  if (bloque.consulta?.medida === "conteo") return { titulo: "Casos", completo: null };
  return { titulo: CATALOGO[bloque.tipo].nombre, completo: null };
}

export function tituloDelBloque(bloque: Bloque, rotulos: Tablero["rotulos"]): string {
  return tituloCompletoDelBloque(bloque, rotulos).titulo;
}

/** Opción que muestra una cifra destacada (`aspecto.codigo`). Elegir una celda por su código no calcula nada. */
export function codigoDelAspecto(bloque: Bloque): string | null {
  const v = bloque.aspecto.codigo;
  if (typeof v === "string" && v.trim() !== "") return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
}

/** Nombre del filtro que ve el lector: el rótulo corto del documento, o `null` (el nombre interno no se muestra). */
export function rotuloDeVariable(contexto: ContextoDeBloque, variable: string): string | null {
  return contexto.rotulos[variable] ?? null;
}

/** Qué filtro aplica el bloque con el contexto de su página. */
export function corteDesdeContexto(bloque: Bloque, contexto: ContextoDeBloque): CorteDelBloque {
  return corteDelBloque(bloque, { filtro: contexto.filtroDePagina ?? null }, contexto.filtro, contexto.territorio ?? null);
}

// --- Marco -----------------------------------------------------------------------

export type BloqueMarcoProps = {
  bloque: Bloque;
  contexto: ContextoDeBloque;
  /** Aviso junto al título (base insuficiente). */
  aviso?: string | null;
  /** Base y notas del pie, ya escritas. */
  pie?: string | null;
  /** Avisos del resultado: los que se dicen al pie se redactan desde su código (`causas.notasDeAvisos`). */
  avisos?: readonly Aviso[];
  children: ReactNode;
};

export function BloqueMarco({ bloque, contexto, aviso, pie, avisos, children }: BloqueMarcoProps) {
  const idTitulo = useId();
  const { titulo, completo } = tituloCompletoDelBloque(bloque, contexto.rotulos);
  const subtitulo = textoDelAspecto(bloque.aspecto, "subtitulo");
  const corte = corteDesdeContexto(bloque, contexto);
  // La ficha aparece solo cuando el bloque no sigue el filtro del lector: muestra el total del estudio.
  const ficha = corte.aplica.length === 0 && corte.ignorados.some((f) => f.causa === "no_responde") ? "Total del estudio" : null;
  const nota = notaDeFiltros(corte, (v) => rotuloDeVariable(contexto, v) ?? enunciadoGuardado(bloque, v));
  const textoPie = [pie, nota, ...notasDeAvisos(avisos ?? [])].filter((x): x is string => !!x).map((x) => x.replace(/\.$/, "")).join(". ");
  return (
    <article className="tb-bloque" data-tipo={bloque.tipo} aria-labelledby={idTitulo}>
      <header className="tb-bloque-cab">
        <div className="tb-bloque-tits">
          <h3 className="tb-bloque-titulo" id={idTitulo} title={completo ?? titulo} aria-description={completo ?? undefined}>
            {titulo}
          </h3>
          {subtitulo ? <p className="tb-bloque-sub">{subtitulo}</p> : null}
        </div>
        {ficha || aviso ? (
          <div className="tb-bloque-fichas">
            {ficha ? <span className="tb-bloque-corte">{ficha}</span> : null}
            {aviso ? <AvisoDeConteos>{aviso}</AvisoDeConteos> : null}
          </div>
        ) : null}
      </header>
      <div className="tb-bloque-cuerpo">{children}</div>
      {textoPie ? (
        <footer className="tb-bloque-pie">
          <span className="tb-bloque-base">{`${textoPie}.`}</span>
        </footer>
      ) : null}
    </article>
  );
}

/**
 * ¿El bloque todavía no tiene qué pedir a R? Un bloque de datos sin consulta,
 * sin preguntas ni cifras (un conteo de casos no lleva pregunta y sí tiene qué pedir).
 */
export function sinPregunta(bloque: Bloque): boolean {
  if (!CATALOGO[bloque.tipo].conConsulta) return false;
  const c = bloque.consulta;
  if (!c) return true;
  if (bloque.tipo === "fila_cifras") return c.items.length === 0;
  return c.variables.length === 0 && c.items.length === 0 && c.medida !== "conteo";
}

/** Lo que dice un bloque sin pregunta: qué falta y dónde se elige, en su propio marco (C3). */
export function EstadoSinPregunta({ bloque }: { bloque: Bloque }) {
  return bloque.tipo === "fila_cifras" ? (
    <EstadoVacio titulo="Sin cifras" detalle="Añade de dos a seis cifras desde el panel." />
  ) : (
    <EstadoVacio titulo="Sin pregunta" detalle="Elige la pregunta en el panel." />
  );
}

/**
 * Cuerpo según la carga: la espera y el error se dibujan dentro del marco; con
 * el resultado listo, `listo` dibuja el contenido. Con `bloque`, un bloque sin
 * pregunta dice qué falta en lugar de quedarse en la espera.
 */
export function segunCarga(carga: CargaDeBloque, listo: (resultado: Resultado | null) => ReactNode, bloque?: Bloque): ReactNode {
  if (bloque && sinPregunta(bloque)) return <EstadoSinPregunta bloque={bloque} />;
  if (carga.estado === "cargando") return <EstadoCargando />;
  if (carga.estado === "error") return <EstadoError mensaje={carga.mensaje} />;
  return listo(carga.resultado);
}

/** Un tipo que aún no tiene vista: conserva su marco y lo dice. */
export function BloqueSinVista({ bloque, contexto }: BloqueProps) {
  return (
    <BloqueMarco bloque={bloque} contexto={contexto}>
      <EstadoVacio titulo={`${CATALOGO[bloque.tipo].nombre}: sin vista en esta versión`} />
    </BloqueMarco>
  );
}

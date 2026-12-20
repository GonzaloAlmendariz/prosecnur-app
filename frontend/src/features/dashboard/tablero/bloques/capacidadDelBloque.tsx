/**
 * La capacidad de un bloque puesta en su dibujo (`modelo/capacidadDeTipos.ts`; decisión del dueño, 2026-11-25): un
 * bloque que llega con más de lo que su tipo dibuja (un documento anterior, un filtro que cambia las opciones) no hace
 * malabares. Se dibuja su alternativa declarada, con las mismas cifras, o, si no la tiene o ella tampoco alcanza, dice
 * la causa en una frase dentro de su marco (C3).
 *
 * - La cantidad se cuenta en lo que publicó el motor: opciones, preguntas, grupos, series o cifras. No se calcula nada.
 * - Aquí no se mira el tamaño de la celda. La posición que recibe un bloque es la ya reacomodada (en tableta y en
 *   teléfono la página pasa a 6 y a 1 columna), no la que declaró el autor en 12 columnas: compararla con el mínimo
 *   de la tabla apagaría todos los bloques en un teléfono. El mínimo en la rejilla lo aplica el tirador del editor
 *   (`alAchicar`), y una celda físicamente angosta la dice la hoja por su ancho real (`CuerpoDelBloque`).
 * - Un bloque que compara bases no pasa por aquí: lo dibuja `CompararBases` con su propia regla.
 *
 * Sin store: lo comparten la app y el visor publicado.
 */

import type { BloqueProps } from "../modelo/contratoVista";
import { veredictoDeCantidad, type Cantidades } from "../modelo/capacidadDeTipos";
import { CATALOGO } from "../modelo/catalogo";
import type { Bloque, Resultado, TipoBloque } from "../modelo/tipos";
import { BloqueMarco, sinPregunta } from "./BloqueMarco";
import { textoDeBase } from "./causas";
import { EstadoVacio } from "./estados";
import { opcionesDe } from "./indicador";
import { columnasDelCalor } from "./MapaCalor";
import { esPuntoDeLaEscala } from "./topTwoBox";

/**
 * Puntos de una escala: sus opciones sin "No sabe", "Sin información" ni las residuales. Esas van en gris al final de la
 * barra y no cuentan para el tope de respuestas; una escala de 7 con "SIN INF" (código 8) sigue siendo apilada.
 */
const puntosDe = (r: Resultado): number => new Set(r.celdas.filter((c) => c.segmento_codigo === null && esPuntoDeLaEscala(c)).map((c) => c.codigo ?? c.etiqueta)).size;

const sinSegmento = (r: Resultado): number => new Set(r.celdas.filter((c) => c.segmento_codigo === null).map((c) => c.codigo ?? c.etiqueta)).size;

/** Lo que el bloque dibuja en cantidad, leído del resultado. Sin resultado no hay nada que contar. */
export function cantidadesDe(bloque: Pick<Bloque, "tipo" | "consulta" | "aspecto">, r: Resultado | null): Cantidades {
  if (!r) return {};
  switch (bloque.tipo) {
    case "dona":
      return { opciones: sinSegmento(r) };
    case "escala":
      return { opciones: r.partes.length ? Math.max(0, ...r.partes.map((p) => puntosDe(p.resultado))) : puntosDe(r) };
    case "cruce":
      // El tope de respuestas es de las barras apiladas: agrupadas o en mapa de calor, cada respuesta es una fila.
      return bloque.aspecto.modo_cruce === "agrupadas" || bloque.aspecto.modo_cruce === "calor" ? {} : { opciones: opcionesDe(r).length };
    case "radar":
      return { preguntas: r.partes.length };
    case "mapa_calor":
      return { grupos: columnasDelCalor(r.partes).length };
    case "lineas":
      return { series: r.partes.length, grupos: columnasDelCalor(r.partes).length };
    case "fila_cifras":
      return { cifras: bloque.consulta?.items.length ?? r.partes.length };
    default:
      return {};
  }
}

export type DibujoDelBloque = { tipo: TipoBloque | null; causa: string | null };

/**
 * Qué se dibuja en lugar del bloque, si lo que trae no cabe en su tipo: su alternativa (si ella sí lo dibuja; no se
 * encadena más de un paso) o nada. `null` si se dibuja él mismo.
 */
export function dibujoPorCapacidad({ bloque, carga }: Pick<BloqueProps, "bloque" | "carga">): DibujoDelBloque | null {
  if (sinPregunta(bloque) || carga.estado !== "listo") return null;
  const v = veredictoDeCantidad(bloque.tipo, cantidadesDe(bloque, carga.resultado));
  if (v.cabe) return null;
  const otra = v.alternativa;
  // La alternativa cuenta lo suyo sobre el mismo resultado: una escala mira sus respuestas, no las preguntas del radar.
  const cabeLaOtra = !!otra && veredictoDeCantidad(otra, cantidadesDe({ ...bloque, tipo: otra }, carga.resultado)).cabe;
  return { tipo: cabeLaOtra ? otra : null, causa: v.causa };
}

/**
 * El tipo que se ve: el del bloque, su alternativa o `null` si dice la causa. Mientras espera sus cifras, el suyo. Con él
 * sabe quien dibuja que el tipo cambió por un límite y que el gráfico se transforma en lugar de cambiar de golpe
 * (`escenas/usePartida.ts`, metamorfosis).
 */
export function tipoDibujado(p: Pick<BloqueProps, "bloque" | "carga">): TipoBloque | null {
  const d = dibujoPorCapacidad(p);
  return d ? d.tipo : p.bloque.tipo;
}

/**
 * La frase que dice por qué el bloque se ve en su alternativa, en una sola oración: "Se muestra en barras: hasta 5
 * opciones en una dona." Sale de la causa de la tabla, sin frase propia.
 */
export function notaDeAlternativa(tipo: TipoBloque, causa: string): string {
  const c = causa.trim().replace(/\.$/, "");
  return `Se muestra en ${CATALOGO[tipo].nombre.toLowerCase()}: ${c.charAt(0).toLocaleLowerCase("es")}${c.slice(1)}.`;
}

/**
 * El bloque con otro tipo, para dibujarlo con su alternativa. Donde se vea (el lienzo, la vista previa, el tablero
 * publicado y las escenas) el subtítulo dice por qué cambió: el autor eligió una dona y quien lee ve barras. Si el bloque
 * ya tiene subtítulo, la frase va después de él.
 */
export function comoAlternativa(bloque: Bloque, tipo: TipoBloque, causa: string | null): Bloque {
  const propio = typeof bloque.aspecto.subtitulo === "string" ? bloque.aspecto.subtitulo.trim() : "";
  const frase = causa ? notaDeAlternativa(tipo, causa) : "";
  const subtitulo = !frase ? propio : !propio ? frase : `${/[.!?:]$/.test(propio) ? propio : `${propio}.`} ${frase}`;
  return { ...bloque, tipo, aspecto: { ...bloque.aspecto, ...(subtitulo ? { subtitulo } : {}) } };
}

/** El bloque que no cabe y no tiene alternativa: su marco, su título y la causa en una frase. */
export function BloqueSinCapacidad({ bloque, carga, contexto, causa }: Pick<BloqueProps, "bloque" | "carga" | "contexto"> & { causa: string }) {
  const r = carga.estado === "listo" ? carga.resultado : null;
  return (
    <BloqueMarco bloque={bloque} contexto={contexto} pie={r ? textoDeBase(r) : null}>
      <EstadoVacio titulo={causa} />
    </BloqueMarco>
  );
}

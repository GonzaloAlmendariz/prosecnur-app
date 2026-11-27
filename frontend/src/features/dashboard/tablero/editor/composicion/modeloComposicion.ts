/**
 * Página uniforme: todos sus bloques son del mismo tipo, tamaño y estilo. El editor lo señala y ofrece una o dos
 * acciones concretas que rompen la uniformidad de un clic, cada una en un paso de deshacer:
 *
 * - pasar a otro tipo el primer bloque cuya pregunta conviene en otro (`modelo/convenienciaDeTipo.ts`, por la galería);
 * - si ninguno, destacar el primer bloque en orden de lectura (`modelo/estiloDeBloque.ts`);
 * - añadir un título de sección arriba, con el nombre de la página.
 *
 * No arma la página ni propone plantillas: señala un hecho de la composición y deja la decisión al analista. Con
 * cualquiera de las acciones aplicada, o con un bloque de otro tipo, tamaño o estilo, la señal se va.
 *
 * Puro: lo prueba `modeloComposicion.test.ts`.
 */

import { perfilDe } from "../../modelo/compatibles";
import { convenienciaDeTipo } from "../../modelo/convenienciaDeTipo";
import { conEstilo, estiloDelBloque, TAMANO_DE_SECCION } from "../../modelo/estiloDeBloque";
import { actualizarBloque, bloqueNuevo } from "../../modelo/operaciones";
import { ordenDeLectura } from "../../modelo/rejilla";
import type { Bloque, Pagina, Tablero, TipoBloque, VariableDeFuente } from "../../modelo/tipos";
import { galeriaDeTipos } from "../galeria/modeloGaleria";
import { documentoConTipo } from "../inspector/accionesInspector";

/** Desde cuántos bloques iguales se señala la página. */
export const MINIMO_DE_BLOQUES = 3;

export type AccionDeComposicion =
  | { clase: "cambiar_tipo"; bloque: string; tipo: TipoBloque; rotulo: string }
  | { clase: "destacar"; bloque: string; rotulo: string }
  | { clase: "seccion"; rotulo: string };

export type ComposicionDePagina = { plana: boolean; resumen: string | null; acciones: AccionDeComposicion[] };

export type ContextoDeComposicion = {
  tablero: Tablero;
  /** Las preguntas de la base de la página, por nombre: de ellas sale cuántas opciones tiene cada una. */
  variables: ReadonlyMap<string, VariableDeFuente>;
  /** La pregunta territorial de la base de la página. */
  territorial: string | null;
  titulo: (b: Bloque) => string;
  conVista: (tipo: TipoBloque) => boolean;
};

const SIN_SENAL: ComposicionDePagina = { plana: false, resumen: null, acciones: [] };

const firma = (b: Bloque) => `${b.tipo}|${b.posicion.ancho}|${b.posicion.alto}|${estiloDelBloque(b)}`;

/** ¿Todos los bloques de la página, tres o más, son del mismo tipo, tamaño y estilo? */
export function esPaginaUniforme(pagina: Pick<Pagina, "bloques">): boolean {
  const { bloques } = pagina;
  return bloques.length >= MINIMO_DE_BLOQUES && bloques.every((b) => firma(b) === firma(bloques[0]));
}

/** El primer bloque cuya pregunta conviene en otro tipo que se puede elegir, con ese tipo. */
function cambioQueConviene(bloques: readonly Bloque[], ctx: ContextoDeComposicion): AccionDeComposicion | null {
  for (const b of bloques) {
    const nombres = b.consulta?.variables ?? [];
    const v = nombres.length === 1 ? ctx.variables.get(nombres[0]) : undefined;
    if (!v) continue;
    const perfil = perfilDe(v, ctx.territorial);
    // La galería entera solo se arma para el bloque que tiene algo que decir: mira si cada tipo cabe en la página.
    const candidata = convenienciaDeTipo(perfil, v.opciones.length || null);
    if (!candidata || candidata.tipos.includes(b.tipo)) continue;
    const conviene = galeriaDeTipos({ bloque: b, perfil, tablero: ctx.tablero, opciones: v.opciones.length || null, conVista: ctx.conVista }).conviene;
    if (conviene) return { clase: "cambiar_tipo", bloque: b.id, tipo: conviene.tipo, rotulo: `Pasar "${ctx.titulo(b)}" a ${conviene.nombre.toLowerCase()}` };
  }
  return null;
}

export function composicionDePagina(pagina: Pagina, ctx: ContextoDeComposicion): ComposicionDePagina {
  if (!esPaginaUniforme(pagina)) return SIN_SENAL;
  const enOrden = ordenDeLectura(pagina.bloques);
  const primero = enOrden[0];
  const acciones: AccionDeComposicion[] = [
    cambioQueConviene(enOrden, ctx) ?? { clase: "destacar", bloque: primero.id, rotulo: `Destacar "${ctx.titulo(primero)}"` },
    { clase: "seccion", rotulo: "Añadir título de sección" },
  ];
  return { plana: true, resumen: `${pagina.bloques.length} bloques del mismo tipo y tamaño`, acciones };
}

/** El documento con la acción aplicada. La pregunta, el título y el formato del bloque no cambian. */
export function aplicarAccion(doc: Tablero, paginaId: string, accion: AccionDeComposicion, variables?: ReadonlyMap<string, VariableDeFuente>): Tablero {
  const pagina = doc.paginas.find((p) => p.id === paginaId);
  if (!pagina) return doc;
  if (accion.clase === "seccion") {
    const nuevo = bloqueNuevo(doc, "texto");
    const titulo = pagina.nombre.trim();
    const seccion: Bloque = { ...nuevo, posicion: { col: 0, fila: 0, ...TAMANO_DE_SECCION }, aspecto: conEstilo(titulo ? { titulo } : {}, "seccion") };
    const bajados = pagina.bloques.map((b) => ({ ...b, posicion: { ...b.posicion, fila: b.posicion.fila + TAMANO_DE_SECCION.alto } }));
    return { ...doc, paginas: doc.paginas.map((p) => (p.id === paginaId ? { ...p, bloques: [seccion, ...bajados] } : p)) };
  }
  const bloque = pagina.bloques.find((b) => b.id === accion.bloque);
  if (!bloque) return doc;
  if (accion.clase === "destacar") return actualizarBloque(doc, bloque.id, { aspecto: conEstilo(bloque.aspecto, "destacado") });
  const v = variables?.get(bloque.consulta?.variables[0] ?? "");
  return documentoConTipo(doc, bloque, accion.tipo, v?.tipo ?? "unica");
}

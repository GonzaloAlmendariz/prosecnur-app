// La lista "Preguntas" de Frecuencias y Cruces: las preguntas del archivo
// agrupadas por su sección, tal como las devuelve la vista previa del motor, y
// cuál se ve en la tabla del centro.
//
// La lista no inventa nada: las secciones y el orden son los de la hoja que
// devolvió el servicio. Cuando la hoja viene recortada (el servicio devuelve
// las primeras por tandas), las preguntas que faltan salen del catálogo de
// variables del formulario, sin sección, porque el servicio todavía no dijo en
// cuál van: se agrupan aparte y su tabla se pide al elegirlas.

import { formatoConteo } from "../../../lib/formatoNumero";

/** Una pregunta de la lista: su nombre en la base, el código que se lee y su pregunta. */
export type PreguntaDeLaLista = {
  /** La variable que se pide y se escribe en `foco`. */
  variable: string;
  /** El código que se lee junto a la pregunta: el de la pregunta, no el de su recodificación. */
  codigo: string;
  etiqueta: string;
  /** La tabla es de una recodificación: se lee con el código de la pregunta y el distintivo "recodificada". */
  recodificada?: true;
};

export type GrupoDePreguntas = {
  clave: string;
  /** El nombre de la sección; vacío si la hoja no la nombra. */
  nombre: string;
  /** ADR 0157: las preguntas son de un grupo que se repite; se dice junto al nombre ("Grupo que se repite, 868 registros"). */
  nota?: string;
  preguntas: PreguntaDeLaLista[];
};

/** El grupo de las preguntas del catálogo cuya tabla el servicio todavía no devolvió. */
export const GRUPO_DEL_FORMULARIO = "Más preguntas del formulario";

type TablaDeLaHoja = { variable: string; etiqueta: string; seccion: { nombre: string } };
type VariableDelCatalogo = {
  name: string;
  label?: string | null;
  /** ADR 0157: pregunta de un grupo que se repite (catálogo pedido con `conTablas`). */
  tabla?: { clave?: string; n_registros?: number | null } | null;
  seccion?: string;
};

/**
 * Las preguntas de la hoja agrupadas por sección, en el orden en que llegan:
 * un grupo nuevo empieza cuando cambia el nombre. Una pregunta que sale en dos
 * secciones se lista una vez, en la primera. Con la hoja recortada, las del
 * catálogo que la hoja no trae van al final, en su propio grupo.
 */
export function gruposDePreguntas<T extends TablaDeLaHoja>(
  tablas: readonly T[],
  codigoDe: (tabla: T) => string,
  catalogo: readonly VariableDelCatalogo[] = [],
  recortada = false,
): GrupoDePreguntas[] {
  const grupos: GrupoDePreguntas[] = [];
  // Las variables con tabla en la hoja, y los códigos que ya se leen (para no repetir una del catálogo).
  const vistas = new Set<string>();
  const codigos = new Set<string>();
  for (const tabla of tablas) {
    const codigo = codigoDe(tabla);
    if (vistas.has(tabla.variable)) continue;
    vistas.add(tabla.variable);
    codigos.add(codigo);
    const pregunta: PreguntaDeLaLista = { variable: tabla.variable, codigo, etiqueta: tabla.etiqueta || codigo };
    if (codigo !== tabla.variable) pregunta.recodificada = true;
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.nombre === tabla.seccion.nombre) {
      ultimo.preguntas.push(pregunta);
      continue;
    }
    grupos.push({ clave: `${grupos.length}/${tabla.seccion.nombre}`, nombre: tabla.seccion.nombre, preguntas: [pregunta] });
  }
  if (recortada) {
    const resto = catalogo
      .filter((v) => !v.tabla && !vistas.has(v.name) && !codigos.has(v.name))
      .map((v) => ({ variable: v.name, codigo: v.name, etiqueta: v.label?.trim() || v.name }));
    if (resto.length > 0) grupos.push({ clave: `${grupos.length}/catalogo`, nombre: GRUPO_DEL_FORMULARIO, preguntas: resto });
  }
  // ADR 0157: las preguntas de los grupos que se repiten de la encuesta; la hoja no las trae (se calculan en su
  // tabla, por servicio) y se piden al elegirlas. Una sección por grupo, con su nombre del formulario.
  for (const v of catalogo) {
    if (!v.tabla || vistas.has(v.name)) continue;
    vistas.add(v.name);
    const nombre = v.seccion?.trim() || "Grupo que se repite";
    const registros = typeof v.tabla.n_registros === "number" ? v.tabla.n_registros : null;
    const nota = registros === null ? "Grupo que se repite" : `Grupo que se repite, ${formatoConteo(registros)} ${registros === 1 ? "registro" : "registros"}`;
    const pregunta: PreguntaDeLaLista = { variable: v.name, codigo: v.name, etiqueta: v.label?.trim() || v.name };
    // Por tabla, no por rótulo: dos grupos con el mismo nombre no se juntan bajo los registros de uno.
    const claveGrupo = `grupo/${v.tabla.clave ?? nombre}`;
    const grupo = grupos.find((g) => g.clave === claveGrupo);
    if (grupo) grupo.preguntas.push(pregunta);
    else grupos.push({ clave: claveGrupo, nombre, nota, preguntas: [pregunta] });
  }
  return grupos;
}

/** Sin tildes ni mayúsculas, para buscar "edad" en "¿Cuál es su EDAD?". */
function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("es").trim();
}

/** Los grupos con las preguntas cuya pregunta o código contienen lo buscado; los grupos vacíos se van. */
export function filtrarPreguntas(grupos: readonly GrupoDePreguntas[], consulta: string): GrupoDePreguntas[] {
  const q = normalizar(consulta);
  if (!q) return [...grupos];
  return grupos
    .map((g) => ({ ...g, preguntas: g.preguntas.filter((p) => normalizar(p.etiqueta).includes(q) || normalizar(p.codigo).includes(q) || normalizar(p.variable).includes(q)) }))
    .filter((g) => g.preguntas.length > 0);
}

/** El tope del ancho de la columna de códigos, en caracteres; uno más largo parte línea. */
export const CODIGO_MAS_ANCHO = 14;

/** El ancho de la columna de códigos: el del código más largo de la lista, con tope. */
export function anchoDeCodigos(grupos: readonly GrupoDePreguntas[]): string {
  const largo = Math.max(3, ...grupos.flatMap((g) => g.preguntas.filter((p) => p.codigo !== p.etiqueta).map((p) => p.codigo.length)));
  return `${Math.min(CODIGO_MAS_ANCHO, largo)}ch`;
}

/** Algún código pasa de este largo: en la columna angosta, el código va sobre la pregunta. */
export const CODIGO_LARGO = 8;

export function hayCodigosLargos(grupos: readonly GrupoDePreguntas[]): boolean {
  return grupos.some((g) => g.preguntas.some((p) => p.codigo !== p.etiqueta && p.codigo.length > CODIGO_LARGO));
}

/** Cuántas preguntas tiene la lista. */
export function contarPreguntas(grupos: readonly GrupoDePreguntas[]): number {
  return grupos.reduce((suma, g) => suma + g.preguntas.length, 0);
}

/**
 * La pregunta corresponde a la elegida: por su nombre o, si ninguna de la
 * lista se llama así, por el código de la pregunta que recodifica (un enlace
 * a la pregunta cuya tabla es la de su recodificación). Con la original y la
 * recodificada en la lista, solo se marca la que se eligió.
 */
export function esLaElegida(pregunta: PreguntaDeLaLista, elegida: string | null, grupos: readonly GrupoDePreguntas[] = []): boolean {
  if (elegida === null) return false;
  if (pregunta.variable === elegida) return true;
  if (pregunta.codigo !== elegida) return false;
  return !grupos.some((g) => g.preguntas.some((p) => p.variable === elegida));
}

/** Los grupos de una sección sin nombre propio llegan del motor en minúscula ("general"): se lee con mayúscula inicial. */
export function nombreDeSeccion(nombre: string): string {
  const limpio = nombre.trim();
  return limpio ? limpio.charAt(0).toLocaleUpperCase("es") + limpio.slice(1) : limpio;
}

/** "50 de 171" con la lista corta o filtrada; el total solo, si se ven todas. */
export function conteoDeLaLista(visibles: number, total: number): string {
  return visibles < total ? `${formatoConteo(visibles)} de ${formatoConteo(total)}` : formatoConteo(total);
}

/**
 * La pregunta que se ve: la de la dirección (`foco`) o, sin ella, la
 * sustantiva con que abre la pestaña (`primera`, si la da) o la primera de la
 * lista. La de la dirección vale aunque la hoja no la traiga: se pide aparte.
 */
export function preguntaQueSeVe(foco: string | null, grupos: readonly GrupoDePreguntas[], primera: string | null = null): string | null {
  if (foco) return foco;
  return primera ?? grupos[0]?.preguntas[0]?.variable ?? null;
}

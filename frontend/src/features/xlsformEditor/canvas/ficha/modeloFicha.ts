// Modelo puro de la ficha del Constructor (rediseño 2026-10-17, checklist-constructor-rediseno C5–C24).
// Sin React: qué apariencias ofrece cada tipo en la plataforma, qué dice una regla ausente y a qué pestaña lleva, si
// cambiar el tipo deja una lista sin uso y cuántas referencias actualiza renombrar el código.
// Las lecturas de reglas NO viven aquí: salen siempre del motor (reglas/leerRegla.ts).

import { esPreguntaDelFormulario, filasTecnicasDeRanking, preguntasDelFormulario } from "../../shell/editorMetrics";
import type { EditorFormulariosPestanaId } from "../../shell/pestanaEditor";
import { SURVEY_COLUMNS_WITH_VAR_REFS, findVarReferences, rowToRecord } from "../../parsing/sheetUtils";
import type { BuilderNode, BuilderStructure, XlsformEditorSheet } from "../../types";

export const esSeleccion = (base: string) => base === "select_one" || base === "select_multiple";
/** Preguntas que responden con las opciones de una lista: las de selección y la de orden (`rank`). */
export const tieneOpciones = (base: string) => esSeleccion(base) || base === "rank";
export const esBloque = (node: Pick<BuilderNode, "kind">) => node.kind === "section" || node.kind === "repeat";

// ---------------------------------------------------------------------------------------------------------------
// Reglas: qué hace cada una en una línea y dónde se crea
// ---------------------------------------------------------------------------------------------------------------

export type ClaveReglaFicha = "cond" | "regla" | "calc" | "filtro";

export type DestinoRegla = { queHace: string; pestana: EditorFormulariosPestanaId; nombrePestana: string };

export const DESTINO_REGLA: Readonly<Record<ClaveReglaFicha, DestinoRegla>> = {
  cond: { queHace: "Decide cuándo aparece esta pregunta según otra respuesta.", pestana: "logica", nombrePestana: "Mapa de lógica" },
  regla: { queHace: "Limita qué respuestas acepta y muestra un mensaje si no cumple.", pestana: "restricciones", nombrePestana: "Restricciones" },
  calc: { queHace: "Obtiene un valor a partir de otras respuestas.", pestana: "calculos", nombrePestana: "Cálculos" },
  filtro: { queHace: "Muestra solo las opciones que corresponden a otra respuesta.", pestana: "filtros", nombrePestana: "Filtros de opciones" },
};

/** El `foco` con que la pestaña abre el elemento: la Lógica cita una sección como «seccion:<fila>». */
export function focoParaPestana(pestana: EditorFormulariosPestanaId, node: Pick<BuilderNode, "kind" | "name" | "rowIndex">): string | null {
  if (pestana === "logica" && esBloque(node)) return `seccion:${node.rowIndex}`;
  return node.name || null;
}

// ---------------------------------------------------------------------------------------------------------------
// Apariencia en la plataforma (C13): la impresa vive en Impreso
// ---------------------------------------------------------------------------------------------------------------

export type DibujoApariencia =
  | "lista" | "desplegable" | "fila" | "buscador" | "linea" | "lineas" | "fecha" | "mes" | "anio" | "pantalla" | "junta"
  | "likert" | "cabecera" | "filaSinRotulo" | "numero" | "miles" | "coordenadas" | "mapa" | "bateria";

export type OpcionApariencia = {
  /** Token que se escribe en `appearance` ("" = el comportamiento estándar). */
  valor: string;
  nombre: string;
  detalle: string;
  dibujo: DibujoApariencia;
  /** Tokens que se leen como esta opción (variantes que ya trae un formulario importado). */
  reconoce: readonly string[];
};

const SELECCION: readonly OpcionApariencia[] = [
  { valor: "", nombre: "Lista", detalle: "Todas las opciones a la vista", dibujo: "lista", reconoce: [] },
  { valor: "minimal", nombre: "Desplegable", detalle: "Ahorra espacio en listas largas", dibujo: "desplegable", reconoce: ["minimal"] },
  { valor: "columns-pack", nombre: "En una fila", detalle: "Opciones lado a lado, como botones", dibujo: "fila", reconoce: ["columns-pack", "horizontal", "horizontal-compact"] },
  { valor: "autocomplete", nombre: "Con buscador", detalle: "Para listas de muchas opciones", dibujo: "buscador", reconoce: ["autocomplete", "search"] },
];

// Contraste del manual (mejora 5, 2026-12-01): escala tipo Likert en selección única, y la cabecera y las filas de una
// grilla armada a mano (`label` y `list-nolabel`, como la grilla de orden de DCI). `quick` (avance automático) no entra:
// se combina con las demás ("minimal quick") y aquí se elige una sola; la ficha lo conserva si ya viene escrito.
const GRILLA: readonly OpcionApariencia[] = [
  { valor: "label", nombre: "Cabecera de grilla", detalle: "Muestra solo los rótulos de las opciones", dibujo: "cabecera", reconoce: ["label"] },
  { valor: "list-nolabel", nombre: "Fila de grilla", detalle: "Las opciones sin rótulo, bajo una cabecera", dibujo: "filaSinRotulo", reconoce: ["list-nolabel"] },
];

const APARIENCIAS: Readonly<Record<string, readonly OpcionApariencia[]>> = {
  // La escala Likert va segunda, junto a la lista (pedido de Gonzalo, 2026-12-08: "muy usada en ACNUR").
  select_one: [
    SELECCION[0]!,
    { valor: "likert", nombre: "Escala Likert", detalle: "Una fila de puntos con su texto debajo, para acuerdo o satisfacción", dibujo: "likert", reconoce: ["likert"] },
    ...SELECCION.slice(1),
    ...GRILLA,
  ],
  select_multiple: [...SELECCION, ...GRILLA],
  integer: [
    { valor: "", nombre: "Número", detalle: "Sin separador", dibujo: "numero", reconoce: [] },
    { valor: "thousands-sep", nombre: "Con separador de miles", detalle: "Para montos y cantidades grandes", dibujo: "miles", reconoce: ["thousands-sep"] },
  ],
  geopoint: [
    { valor: "", nombre: "Coordenadas del equipo", detalle: "Toma la ubicación del GPS", dibujo: "coordenadas", reconoce: [] },
    { valor: "placement-map", nombre: "Elegir en el mapa", detalle: "Se marca el punto a mano", dibujo: "mapa", reconoce: ["placement-map", "maps"] },
  ],
  text: [
    { valor: "", nombre: "Una línea", detalle: "Respuestas breves", dibujo: "linea", reconoce: [] },
    { valor: "multiline", nombre: "Varias líneas", detalle: "Para respuestas largas", dibujo: "lineas", reconoce: ["multiline"] },
  ],
  decimal: [
    { valor: "", nombre: "Número", detalle: "Sin separador", dibujo: "numero", reconoce: [] },
    { valor: "thousands-sep", nombre: "Con separador de miles", detalle: "Para montos y cantidades grandes", dibujo: "miles", reconoce: ["thousands-sep"] },
  ],
  date: [
    { valor: "", nombre: "Fecha completa", detalle: "Día, mes y año", dibujo: "fecha", reconoce: [] },
    { valor: "month-year", nombre: "Mes y año", detalle: "Sin el día", dibujo: "mes", reconoce: ["month-year"] },
    { valor: "year", nombre: "Solo el año", detalle: "Un año de la lista", dibujo: "anio", reconoce: ["year"] },
  ],
  begin_group: [
    { valor: "", nombre: "Una pregunta por pantalla", detalle: "Avanza de a una", dibujo: "pantalla", reconoce: [] },
    { valor: "field-list", nombre: "Toda la sección junta", detalle: "Todas sus preguntas en una pantalla", dibujo: "junta", reconoce: ["field-list"] },
    // table-list (D7, 2026-12-06): las preguntas de la sección comparten lista y se ven como una tabla.
    { valor: "table-list", nombre: "Batería en tabla", detalle: "Preguntas con la misma lista: una fila por pregunta", dibujo: "bateria", reconoce: ["table-list"] },
  ],
};

/** Opciones de apariencia del tipo; null si el tipo se muestra de una sola forma. */
export function aparienciasDe(base: string): readonly OpcionApariencia[] | null {
  // Una repetición se muestra igual que una sección.
  const clave = base === "begin_repeat" ? "begin_group" : base;
  return APARIENCIAS[clave] ?? null;
}

const tokens = (appearance: string) => (appearance ?? "").split(/\s+/).map((t) => t.trim()).filter(Boolean);

/** El valor de la opción que hoy está activa. */
export function aparienciaActiva(base: string, appearance: string): string {
  const opciones = aparienciasDe(base) ?? [];
  const presentes = tokens(appearance);
  return opciones.find((o) => o.reconoce.some((t) => presentes.includes(t)))?.valor ?? "";
}

/** Tokens que la ficha no maneja: se conservan al elegir otra opción y se muestran tal cual. */
export function aparienciaAjena(base: string, appearance: string): string[] {
  const propios = new Set((aparienciasDe(base) ?? []).flatMap((o) => o.reconoce));
  return tokens(appearance).filter((t) => !propios.has(t));
}

/** `appearance` con la opción elegida y los demás tokens intactos. */
export function conApariencia(base: string, appearance: string, valor: string): string {
  return [...aparienciaAjena(base, appearance), ...(valor ? [valor] : [])].join(" ");
}

// ---------------------------------------------------------------------------------------------------------------
// Cambiar el tipo (C19) y renombrar el código (C23)
// ---------------------------------------------------------------------------------------------------------------

/**
 * Si pasar a `nuevoBase` deja de usar la lista de la pregunta: la lista y si queda sin ninguna pregunta que la use.
 * null cuando no se pierde nada (no tenía lista o sigue respondiendo con opciones).
 */
export function listaQueSePierde(
  node: Pick<BuilderNode, "typeInfo">,
  nuevoBase: string,
  usosDeLaLista: number,
): { lista: string; quedaSinUso: boolean } | null {
  const lista = node.typeInfo.listName;
  // "Ordenar opciones" conserva la lista: pasar a ella o salir de ella hacia una selección no la pierde.
  if (!lista || !tieneOpciones(node.typeInfo.base) || tieneOpciones(nuevoBase)) return null;
  return { lista, quedaSinUso: usosDeLaLista <= 1 };
}

/** Celdas del survey que citan `${name}`: las que se reescriben al renombrar. */
export function contarReferencias(survey: XlsformEditorSheet | null | undefined, name: string): number {
  if (!survey || !name) return 0;
  return findVarReferences(survey, name, SURVEY_COLUMNS_WITH_VAR_REFS).length;
}

const CODIGO_VALIDO = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

export type EstadoCodigo = { limpio: string; cambio: boolean; puedeAplicar: boolean; problema: string | null };

/** El borrador del código frente al aplicado: si cambió, si se puede aplicar y, si no es válido, por qué. */
export function estadoCodigo(borrador: string, aplicado: string): EstadoCodigo {
  const limpio = borrador.trim();
  const cambio = limpio !== aplicado.trim();
  const problema = !limpio || CODIGO_VALIDO.test(limpio)
    ? null
    : /^\d/.test(limpio) ? "No puede empezar con número."
      : /\s/.test(limpio) ? "Sin espacios: usa guion bajo."
        : "Solo letras sin tilde, números y guion bajo.";
  return { limpio, cambio, puedeAplicar: cambio && !!limpio && !problema, problema };
}

/** Lo que pasa al aplicar el código nuevo, en una línea. */
export function notaReferencias(n: number): string {
  if (n <= 0) return "Nadie usa este código.";
  return n === 1 ? "Se actualiza 1 referencia." : `Se actualizan ${n} referencias.`;
}

/** Nombre libre para una lista nueva, derivado del código de la pregunta y sin chocar con las que existen. */
export function nombreListaNueva(codigo: string, ocupados: Iterable<string>): string {
  const usados = new Set(ocupados);
  const base = codigo.trim().replace(/[^a-zA-Z0-9_]+/g, "_").replace(/^_+|_+$/g, "") || "lista";
  const raiz = /^[a-zA-Z_]/.test(base) ? base : `l_${base}`;
  let nombre = `lst_${raiz}`;
  for (let i = 2; usados.has(nombre); i += 1) nombre = `lst_${raiz}_${i}`;
  return nombre;
}

/**
 * Borrador de un campo de texto de la ficha. El nodo publica su texto recortado (y con el código si queda vacío), así
 * que pintar el valor del nodo se comía el espacio recién tecleado al final: la barra espaciadora «no escribía».
 * Mientras el campo tiene el foco manda lo tecleado; fuera de foco, el valor del nodo.
 */
export type BorradorCampo = { texto: string; enFoco: boolean };
export type EventoCampo = { tipo: "tecleo"; texto: string } | { tipo: "valor"; valor: string } | { tipo: "foco" } | { tipo: "desenfoque" };

export function borradorCampo(estado: BorradorCampo, evento: EventoCampo): BorradorCampo {
  switch (evento.tipo) {
    case "tecleo": return { ...estado, texto: evento.texto };
    case "valor": return estado.enFoco || estado.texto === evento.valor ? estado : { ...estado, texto: evento.valor };
    case "foco": return { ...estado, enFoco: true };
    case "desenfoque": return { ...estado, enFoco: false };
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Posición y contenido
// ---------------------------------------------------------------------------------------------------------------

const numerosPorEstructura = new WeakMap<BuilderStructure, ReadonlyMap<number, number>>();

/**
 * Número visible de cada pregunta (por fila), en el orden del formulario: la única numeración de la ficha, su
 * Contenido, la Vista previa y Probar (2026-12-08: el Contenido contaba también los campos automáticos y numeraba 27
 * la pregunta que la cabecera llamaba 23). Mismo criterio que el conteo de la cabecera: sin filas técnicas de un
 * ranking, ocultos ni campos de auditoría.
 */
export function numerosDePreguntas(structure: BuilderStructure | null): ReadonlyMap<number, number> {
  if (!structure) return new Map();
  const hecho = numerosPorEstructura.get(structure);
  if (hecho) return hecho;
  const numeros = new Map(preguntasDelFormulario(structure.outline).map((e, i) => [e.rowIndex, i + 1]));
  numerosPorEstructura.set(structure, numeros);
  return numeros;
}

/** Número visible de la pregunta en el formulario (notas, cálculos y secciones no llevan). */
export function numeroDePregunta(structure: BuilderStructure | null, rowIndex: number): number | null {
  // Antes contaba toda pieza de tipo pregunta y en la Encuesta de medios una pregunta nueva decía "Pregunta 86" con 25.
  return numerosDePreguntas(structure).get(rowIndex) ?? null;
}

/** Preguntas, cálculos y notas de un bloque, también los de sus secciones de adentro (sin las secciones mismas). */
export function piezasDeBloque(structure: BuilderStructure | null, filaBloque: number): BuilderNode[] {
  const span = structure?.spans.get(filaBloque);
  if (!structure || !span) return [];
  const tecnicas = filasTecnicasDeRanking(structure.outline);
  return structure.outline.filter((n) => n.rowIndex > span.start && n.rowIndex <= span.end && !tecnicas.has(n.rowIndex)
    && n.kind !== "section" && n.kind !== "repeat");
}

/**
 * Cómo se cuenta el Contenido de una sección: por clase, igual que la cabecera ("8 preguntas y 1 cálculo", "4
 * cálculos"), en vez de "9 elementos" junto a una cabecera que decía "8 preguntas" (2026-12-08).
 */
export function resumenDeContenido(elementos: readonly Pick<BuilderNode, "kind" | "typeInfo">[]): string {
  const cuenta = { preguntas: 0, automaticos: 0, calculos: 0, notas: 0, secciones: 0 };
  for (const e of elementos) {
    if (e.kind === "section" || e.kind === "repeat") cuenta.secciones += 1;
    else if (e.kind === "calculate") cuenta.calculos += 1;
    else if (e.kind === "note") cuenta.notas += 1;
    else if (e.kind === "question") {
      if (esPreguntaDelFormulario(e)) cuenta.preguntas += 1;
      else cuenta.automaticos += 1;
    }
  }
  const partes = [
    cuenta.preguntas ? plural(cuenta.preguntas, "pregunta", "preguntas") : "",
    cuenta.calculos ? plural(cuenta.calculos, "cálculo", "cálculos") : "",
    cuenta.notas ? plural(cuenta.notas, "nota", "notas") : "",
    cuenta.secciones ? plural(cuenta.secciones, "sección", "secciones") : "",
    cuenta.automaticos ? plural(cuenta.automaticos, "campo automático", "campos automáticos") : "",
  ].filter(Boolean);
  if (!partes.length) return "Vacía";
  return partes.length === 1 ? partes[0]! : `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
}

export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** Avisos que la ficha muestra arriba. En una selección, «sin lista» y «lista sin opciones» ya los dice la tarjeta de
 * Respuesta con sus acciones: repetirlos en rojo encima es ruido (E11b). */
export function avisosDeFicha<T extends { id: string }>(avisos: readonly T[], base: string, textoALaVista = false): readonly T[] {
  // "La pregunta no tiene texto": con el campo de texto vacío en la misma ficha, el recuadro rojo sobra, y en una
  // pregunta recién creada asustaba antes de escribir nada. La Estructura y la revisión del formulario lo siguen diciendo.
  const sinTexto = textoALaVista ? avisos.filter((a) => !/^label-\d+$/.test(a.id)) : avisos;
  return esSeleccion(base) ? sinTexto.filter((a) => !/^catalog-(empty|missing)-/.test(a.id)) : sinTexto;
}

/**
 * La etiqueta tal como está escrita en la fila (vacía si no tiene). `BuilderNode.label` cae al código cuando la etiqueta
 * está vacía, y un campo editable que mostrara ese respaldo haría creer que la fila tiene etiqueta (y al tocarlo la
 * escribiría). Columna `label`, o el primer `label::idioma` si no hay `label`.
 */
export function etiquetaEscrita(survey: XlsformEditorSheet | null | undefined, node: { rowIndex: number; label: string }): string {
  if (!survey) return node.label;
  const r = rowToRecord(survey, node.rowIndex);
  if ("label" in r) return r.label ?? "";
  const otra = Object.keys(r).find((k) => k.toLowerCase().startsWith("label::"));
  return otra ? r[otra] ?? "" : "";
}

// La primera página real del cuestionario para «Así queda» (L36 de la maqueta de Meta B, sin DOC.0). El esquema de
// página dibujaba barras grises: servía para ver columnas y cabecera, no para decidir. Ahora lleva el título y las
// primeras preguntas imprimibles con su número, su enunciado y sus opciones, en baja resolución y al instante. El PDF
// exacto sigue siendo «Previsualizar».

import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { stripMarkdown } from "../helpers/markdown";
import { partirEnBloques } from "../helpers/markdownTabla";
import { esCierre, esMetadato } from "../kit/tiposPregunta";
import { extractChoiceItems } from "../parsing/buildIndex";
import { ENGINE_MAX_OPTIONS_PER_QUESTION } from "../shell/pdfExportPreference";
import type { BuilderStructure } from "../types";

export type PreguntaDePagina = {
  numero: string;
  texto: string;
  /** Variable: el PDF la imprime entre corchetes al final del enunciado. */
  nombre: string;
  /** Banda de sección que el PDF dibuja antes de esta pregunta (la primera pregunta de cada sección). */
  seccion?: string;
  /** Código de cada opción dibujada, en el mismo orden que `opciones`. */
  codigos: string[];
  /** Escala de opinión (acuerdo, satisfacción…): con "Escalas en fila" se dibuja como el PDF, en una fila. */
  escala: boolean;
  /** El PDF imprime `[variable]` solo cuando el número no sale ya de ella (p1 impresa como 1 no la repite). */
  conVariable: boolean;
  /** `circulo` para selección única, `cuadro` para múltiple, `linea` para respuesta escrita. */
  marca: "circulo" | "cuadro" | "linea";
  opciones: string[];
  /** Opciones que no se dibujan: la página dice «y N más». */
  restantes: number;
};

export type PrimeraPagina = { titulo: string; preguntas: PreguntaDePagina[] };

/**
 * Grupos que arma el traductor de SurveyMonkey solo para la plataforma. El motor del papel los omite enteros
 * (L36 · D-L36-1, `.FORM_CAMPOS_GRUPOS_PLATAFORMA` en api/R/reporte_formulario_campos.R): «Así queda» también, o la
 * vista previa numeraría `respondent_id` como pregunta 1 y el documento no.
 */
export const GRUPOS_DE_PLATAFORMA = new Set(["survey_monkey_metadata", "survey_monkey_auxiliary", "MetaSM", "AuxSM"]);

/** Más que esto no cabe en una página A4 ni a una columna angosta. */
const TOPE_PREGUNTAS = 14;
/** De una lista que se imprime entera por pedido ("Todas las opciones"), las que caben en la página dibujada. */
const TOPE_OPCIONES = 24;

/** Valores de `paper_layout` que imprimen la lista entera aunque pase del máximo (reporte_formulario_pdf.R). */
const LISTA_ENTERA = new Set(["choices", "all_choices", "full_choices"]);

/** Lo que el motor del papel omite (api/R/reporte_formulario_campos.R): ubicación y capturas del teléfono. */
const SIN_PAPEL = new Set(["geopoint", "geotrace", "geoshape", "image", "audio", "video", "file", "calculate", "hidden"]);

/** Mismas palabras que reconoce el motor como escala (api/R/reporte_formulario_escala_pdf.R). */
const PATRON_ESCALA = /(acuerdo|desacuerdo|satisf|insatisf|important|probable|improbable|\bmuy\b|\bnada\b|\bpoco\b|\balgo\b|bastante|\bmucho\b|\bnunca\b|siempre|a veces|casi|frecuen|\bbuen[oa]?\b|\bmal[oa]?\b|regular|excelente|pésim|deficiente|útil|seguro|insegur|confian|desconf|\bni\b.*\bni\b|totalmente|mejor|peor|igual|aceptable|adecuad|inadecuad)/u;
const PATRON_ESPECIAL = /(no sabe|no responde|no aplica|ns\/nr|no precisa|prefiero no)/u;

export function esEscala(etiquetas: readonly string[]): boolean {
  if (etiquetas.length < 3 || etiquetas.length > 11) return false;
  const labs = etiquetas.map((e) => e.toLowerCase().trim());
  if (labs.some((l) => !l || l.length > 45)) return false;
  const nucleo = labs.filter((l) => !PATRON_ESPECIAL.test(l));
  if (nucleo.length < 3) return false;
  return nucleo.filter((l) => PATRON_ESCALA.test(l)).length / nucleo.length >= 0.6;
}

/** Lo que decide el motor por pregunta (`.form_pdf_escala_marcar`): "vertical" la deja en lista y "horizontal" la
 * pone en fila aunque las etiquetas no sean de una escala conocida; `appearance = likert` también. */
export function escalaSegunLayout(layout: string | undefined, etiquetas: readonly string[], appearance = ""): boolean {
  const l = (layout ?? "").trim().toLowerCase();
  if (l === "vertical") return false;
  const enRango = etiquetas.length >= 2 && etiquetas.length <= 11;
  // `appearance = likert` es la "Escala Likert" del editor: el motor la imprime en fila con cualquier rótulo.
  if (l === "horizontal" || /\blikert\b/i.test(appearance)) return enRango;
  return esEscala(etiquetas);
}

/**
 * Número que el motor deriva del nombre de la variable (`.form_num_derivar` en api/R/reporte_formulario_numeracion.R):
 * `p1` da "1", `p3_2` da "3.2", `A5b` da "A5b". Vacío si el nombre no sigue el esquema.
 */
export function etiquetaDerivada(nombre: string): string {
  const nm = nombre.trim();
  if (!nm) return "";
  let modulo = "";
  let resto = nm;
  const familia = /^(pregunta|preg|p|q)[_.-]?(?=[0-9])/i.exec(nm);
  if (familia) {
    resto = nm.slice(familia[0].length);
  } else {
    const m = /^([A-Za-z]{1,3})[_.-]?(?=[0-9])/.exec(nm);
    if (m) {
      modulo = m[1]!;
      resto = nm.slice(m[0].length);
    } else if (!/^[0-9]/.test(nm)) {
      return "";
    }
  }
  const p = /^0*([0-9]+)((?:[_.-][0-9]+)*)(?:[_.-]?([A-Za-z]))?$/.exec(resto);
  if (!p) return "";
  const subs = p[2] ? p[2].slice(1).split(/[_.-]/).map((x) => String(Number(x))) : [];
  return `${modulo}${Number(p[1])}${subs.length ? `.${subs.join(".")}` : ""}${(p[3] ?? "").toLowerCase()}`;
}

export function tituloDelFormulario(workbook: Pick<XlsformEditorWorkbook, "settings">): string {
  const i = workbook.settings.columns.indexOf("form_title");
  return i < 0 ? "" : (workbook.settings.rows[0]?.[i] ?? "").trim();
}

export function primeraPagina(
  workbook: Pick<XlsformEditorWorkbook, "settings" | "choices">,
  structure: Pick<BuilderStructure, "outline"> | null,
  maximoDeOpciones: number = ENGINE_MAX_OPTIONS_PER_QUESTION,
): PrimeraPagina {
  const preguntas: PreguntaDePagina[] = [];
  let correlativo = 0;
  // Profundidad del grupo de plataforma abierto: todo lo que cuelga de él se salta.
  let omitidoDesde: number | null = null;
  // La sección abierta que todavía no tiene pregunta impresa: su banda va antes de la primera.
  let seccionPendiente: string | undefined;
  for (const nodo of structure?.outline ?? []) {
    if (preguntas.length >= TOPE_PREGUNTAS) break;
    if (omitidoDesde !== null && nodo.depth > omitidoDesde) continue;
    omitidoDesde = null;
    if ((nodo.kind === "section" || nodo.kind === "repeat") && GRUPOS_DE_PLATAFORMA.has(nodo.name)) {
      omitidoDesde = nodo.depth;
      continue;
    }
    if (nodo.kind === "section" || nodo.kind === "repeat") {
      // El índice rotula con su código una sección sin título; el papel no le pone banda (igual que el motor del PDF).
      const sinTitulo = nodo.label === nodo.name || /^Elemento \d+$/.test(nodo.label);
      const titulo = textoImpreso(nodo.paperLabel || (sinTitulo ? "" : nodo.label));
      if (titulo) seccionPendiente = nodo.kind === "repeat" ? `${titulo} (repetible)` : titulo;
      continue;
    }
    // Lo que no sale en papel: cálculos, metadatos, cierres, ubicación y capturas.
    if (nodo.kind !== "question" && nodo.kind !== "note") continue;
    const base = nodo.typeInfo.base;
    if (esMetadato(base) || esCierre(base) || SIN_PAPEL.has(base)) continue;
    if ((nodo.paperSkip ?? "").trim().toLowerCase() === "yes") continue;
    const texto = textoImpreso(nodo.paperLabel || nodo.label || nodo.name);
    if (!texto) continue;
    const esNota = nodo.kind === "note";
    if (!esNota) correlativo += 1;
    const items = nodo.typeInfo.listName ? extractChoiceItems(workbook.choices, nodo.typeInfo.listName) : [];
    const todas = items
      .map((o) => ({ codigo: o.name, texto: stripMarkdown(o.label || o.name).trim() }))
      .filter((o) => o.texto);
    // Una lista más larga que el máximo va con un recuadro para anotar el código, como en el PDF.
    const lista = todas.length > maximoDeOpciones && !LISTA_ENTERA.has((nodo.paperLayout ?? "").trim()) ? [] : todas;
    preguntas.push({
      numero: esNota ? "" : (nodo.paperNumber || String(correlativo)),
      texto,
      nombre: esNota ? "" : nodo.name,
      ...(seccionPendiente ? { seccion: seccionPendiente } : {}),
      marca: base === "select_multiple" ? "cuadro" : lista.length > 0 ? "circulo" : "linea",
      opciones: lista.slice(0, TOPE_OPCIONES).map((o) => o.texto),
      codigos: lista.slice(0, TOPE_OPCIONES).map((o) => o.codigo),
      restantes: Math.max(0, lista.length - TOPE_OPCIONES),
      escala: base === "select_one" && escalaSegunLayout(nodo.paperLayout, lista.map((o) => o.texto), nodo.appearance),
      conVariable: !esNota && etiquetaDerivada(nodo.name) !== (nodo.paperNumber || String(correlativo)),
    });
    seccionPendiente = undefined;
  }
  return { titulo: tituloDelFormulario(workbook), preguntas };
}

/**
 * Parte un texto en líneas de a lo más `porLinea` caracteres, sin cortar palabras, y lo recorta con «…» si pasa de
 * `maxLineas`. El SVG no envuelve texto: esto es lo que hace que un enunciado largo quepa en su columna.
 */
export function partirEnLineas(texto: string, porLinea: number, maxLineas: number): string[] {
  const palabras = texto.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lineas: string[] = [];
  let actual = "";
  for (const palabra of palabras) {
    const candidata = actual ? `${actual} ${palabra}` : palabra;
    if (candidata.length <= porLinea || !actual) {
      actual = candidata.length > porLinea ? `${candidata.slice(0, porLinea - 1)}…` : candidata;
      continue;
    }
    lineas.push(actual);
    actual = palabra.length > porLinea ? `${palabra.slice(0, porLinea - 1)}…` : palabra;
    if (lineas.length === maxLineas) break;
  }
  if (lineas.length < maxLineas && actual) lineas.push(actual);
  const sobra = lineas.join(" ").replace(/…$/, "").length < palabras.join(" ").length;
  if (sobra && lineas.length) {
    const ultima = lineas[lineas.length - 1]!;
    lineas[lineas.length - 1] = ultima.endsWith("…") ? ultima : `${ultima.slice(0, Math.max(1, porLinea - 1))}…`;
  }
  return lineas.slice(0, maxLineas);
}

/**
 * Texto de una pieza en el esquema de página. Una tabla markdown (los perfiles de un par de conjoint) no se dibuja
 * con sus barras: se resume por sus columnas y filas, que es lo que cabe en el esquema.
 */
export function textoImpreso(label: string): string {
  return partirEnBloques(label)
    .map((b) => {
      if (b.tipo === "texto") return stripMarkdown(b.texto);
      const columnas = b.encabezado.map((c) => stripMarkdown(c).trim()).filter(Boolean);
      return `Tabla: ${columnas.join(", ")} (${b.filas.length} ${b.filas.length === 1 ? "fila" : "filas"})`;
    })
    .join(" ")
    // Como el motor del papel (`.form_pdf_paper_text`): una referencia `${x}` se imprime como línea para escribir.
    .replace(/\$\{[^}]+\}/g, "__________")
    .replace(/\s+/g, " ")
    .trim();
}

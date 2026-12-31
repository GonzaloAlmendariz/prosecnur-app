// Compara un cuestionario del estudio con el archivo que se importa: qué se agrega, qué se elimina y qué cambia.
// Las preguntas se reconocen por su código; una que cambió de código se reconoce por su texto y su tipo.

import type { XlsformEditorSheet, XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { stripMarkdown } from "../helpers/markdown";
import { cloneWorkbook, ensureColumn, getCell, setCell } from "../parsing/sheetUtils";
import { typeLabel } from "../parsing/parseType";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { preguntasDelFormulario } from "../shell/editorMetrics";

export type ClaseDeCambio = "Agregada" | "Eliminada" | "Código" | "Tipo" | "Texto" | "Opciones" | "Condición" | "Reglas" | "Ajustes";
export type CambioDeVersion = { clase: ClaseDeCambio; pregunta: string; codigo: string; detalle: string };
export type Comparacion = {
  cambios: CambioDeVersion[];
  /** Preguntas con algún cambio, contadas como en la barra del editor (sin notas, cálculos ni metadatos). */
  preguntas: number;
  /** Notas, cálculos y otras filas con algún cambio. */
  otras: number;
  /** Preguntas de la versión nueva, la misma cifra que mostrará la barra. */
  total: number;
};

type Fila = { codigo: string; tipo: string; lista: string; texto: string; reglas: Record<string, string>; previa: string };

const SIN_PREGUNTA = /^(begin|end)[ _](group|repeat)$|^(start|end|today|deviceid|username|phonenumber|audit|start-geopoint)$/;
const REGLAS = ["constraint", "required", "calculation", "choice_filter", "appearance", "hint"] as const;

const columnaTexto = (hoja: XlsformEditorSheet) => hoja.columns.find((c) => /^label(::|$)/i.test(c)) ?? "label";
const plano = (t: string) => stripMarkdown(t).replace(/\s+/g, " ").trim();
const corto = (t: string) => (t.length > 90 ? `${t.slice(0, 89).trimEnd()}…` : t);

function filas({ survey }: XlsformEditorWorkbook): Map<string, Fila> {
  const texto = columnaTexto(survey);
  const salida = new Map<string, Fila>();
  let previa = "";
  survey.rows.forEach((_, r) => {
    const tipoCrudo = getCell(survey, r, "type").trim();
    const codigo = getCell(survey, r, "name").trim();
    if (!codigo || !tipoCrudo || SIN_PREGUNTA.test(tipoCrudo.toLowerCase())) return;
    const [tipo, lista] = tipoCrudo.split(/\s+/);
    const enunciado = plano(getCell(survey, r, texto));
    salida.set(codigo, {
      codigo, tipo: tipo!, lista: /^select_|^rank/.test(tipo!) ? lista ?? "" : "", texto: enunciado, previa,
      reglas: Object.fromEntries(["relevant", ...REGLAS].map((c) => [c, getCell(survey, r, c).replace(/\s+/g, " ").trim()])),
    });
    previa = enunciado || codigo;
  });
  return salida;
}

function opciones({ choices }: XlsformEditorWorkbook, lista: string): Map<string, string> {
  const texto = columnaTexto(choices);
  const salida = new Map<string, string>();
  if (lista) choices.rows.forEach((_, r) => {
    if (getCell(choices, r, "list_name").trim() === lista) salida.set(getCell(choices, r, "name").trim(), plano(getCell(choices, r, texto)));
  });
  return salida;
}

function detalleOpciones(antes: Map<string, string>, ahora: Map<string, string>): string {
  const nombre = (t: string, c: string) => `${t || c} (${c})`;
  const mas = [...ahora].filter(([c]) => !antes.has(c)).map(([c, t]) => nombre(t, c));
  const menos = [...antes].filter(([c]) => !ahora.has(c)).map(([c, t]) => nombre(t, c));
  const otras = [...ahora].filter(([c, t]) => antes.has(c) && antes.get(c) !== t).map(([c, t]) => `"${antes.get(c)}" pasa a "${t}" (${c})`);
  const comunes = (de: Map<string, string>, en: Map<string, string>) => [...de.keys()].filter((c) => en.has(c)).join(" ");
  const orden = comunes(antes, ahora) !== comunes(ahora, antes) ? "Cambia el orden." : "";
  const lista = (rotulo: string, xs: string[]) => (xs.length ? `${rotulo} ${xs.slice(0, 4).join(", ")}${xs.length > 4 ? ` y ${xs.length - 4} más` : ""}.` : "");
  return [lista("Se agrega", mas), lista("Se elimina", menos), otras.length ? `${otras.slice(0, 3).join(". ")}${otras.length > 3 ? `. Y ${otras.length - 3} más` : ""}.` : "", orden].filter(Boolean).join(" ");
}

const codigosDePreguntas = (w: XlsformEditorWorkbook) =>
  preguntasDelFormulario(buildXlsformIndex(w).structure.outline).map((n) => n.name ?? "");

export function compararVersiones(antes: XlsformEditorWorkbook, ahora: XlsformEditorWorkbook): Comparacion {
  const a = filas(antes);
  const b = filas(ahora);
  const cambios: CambioDeVersion[] = [];
  const nuevas = [...b.values()].filter((f) => !a.has(f.codigo));
  const quitadas = new Map([...a.values()].filter((f) => !b.has(f.codigo)).map((f) => [f.codigo, f]));
  const parDe = new Map<string, Fila>();
  for (const f of nuevas) {
    const candidatas = [...quitadas.values()].filter((q) => q.texto && q.texto === f.texto && q.tipo === f.tipo);
    if (candidatas.length === 1 && nuevas.filter((n) => n.texto === f.texto && n.tipo === f.tipo).length === 1) {
      parDe.set(f.codigo, candidatas[0]!);
      quitadas.delete(candidatas[0]!.codigo);
    }
  }
  for (const f of b.values()) {
    const previa = a.get(f.codigo) ?? parDe.get(f.codigo);
    const agrega = (clase: ClaseDeCambio, detalle: string) => cambios.push({ clase, pregunta: f.texto || f.codigo, codigo: f.codigo, detalle });
    if (!previa) { agrega("Agregada", f.previa ? `Después de "${corto(f.previa)}"` : "Al inicio"); continue; }
    if (previa.codigo !== f.codigo) agrega("Código", `${previa.codigo} pasa a ${f.codigo}`);
    if (previa.tipo !== f.tipo) agrega("Tipo", `${typeLabel(previa.tipo)} pasa a ${typeLabel(f.tipo).toLowerCase()}`);
    if (previa.texto !== f.texto) agrega("Texto", `"${corto(previa.texto)}" pasa a "${corto(f.texto)}"`);
    if (f.lista && previa.lista) {
      const detalle = detalleOpciones(opciones(antes, previa.lista), opciones(ahora, f.lista));
      if (detalle) agrega("Opciones", detalle);
    }
    if (previa.reglas.relevant !== f.reglas.relevant) {
      agrega("Condición", !f.reglas.relevant ? "Ahora aparece siempre" : !previa.reglas.relevant ? `Aparece si ${corto(f.reglas.relevant!)}` : `${corto(previa.reglas.relevant!)} pasa a ${corto(f.reglas.relevant!)}`);
    }
    const reglas = REGLAS.filter((r) => previa.reglas[r] !== f.reglas[r]);
    if (reglas.length) agrega("Reglas", reglas.map((r) => NOMBRE_REGLA[r]).join(", "));
  }
  for (const q of quitadas.values()) cambios.push({ clase: "Eliminada", pregunta: q.texto || q.codigo, codigo: q.codigo, detalle: "" });
  const cambiadas = [...new Set(cambios.map((c) => c.codigo))];
  const deAhora = codigosDePreguntas(ahora);
  const esPregunta = new Set([...codigosDePreguntas(antes), ...deAhora]);
  const preguntas = cambiadas.filter((c) => esPregunta.has(c)).length;
  for (const [columna, rotulo] of [["form_title", "Título"], ["form_id", "Identificador"], ["default_language", "Idioma principal"]] as const) {
    const [x, y] = [getCell(antes.settings, 0, columna).trim(), getCell(ahora.settings, 0, columna).trim()];
    if (y && x !== y) cambios.push({ clase: "Ajustes", pregunta: rotulo, codigo: "", detalle: x ? `"${x}" pasa a "${y}"` : `"${y}"` });
  }
  return { cambios, preguntas, otras: cambiadas.length - preguntas, total: deAhora.length };
}

const NOMBRE_REGLA: Record<(typeof REGLAS)[number], string> = {
  constraint: "Restricción", required: "Obligatoriedad", calculation: "Cálculo", choice_filter: "Filtro de opciones", appearance: "Apariencia", hint: "Ayuda",
};

/** Qué tan parecidos son dos cuestionarios, de 0 a 1: códigos en común sobre el mayor de los dos. */
export function parecido(a: XlsformEditorWorkbook, b: XlsformEditorWorkbook): number {
  const [x, y] = [filas(a), filas(b)];
  const mayor = Math.max(x.size, y.size);
  return mayor ? [...x.keys()].filter((c) => y.has(c)).length / mayor : 0;
}

/** El archivo es otra versión del cuestionario: tiene su identificador, o la mayoría de sus códigos. */
export function esOtraVersion(actual: XlsformEditorWorkbook, archivo: XlsformEditorWorkbook): { mismoId: boolean; parecido: number } | null {
  const id = (w: XlsformEditorWorkbook) => getCell(w.settings, 0, "form_id").trim();
  const p = parecido(actual, archivo);
  const mismoId = id(actual) !== "" && id(actual) === id(archivo);
  // Un identificador de plantilla ("encuesta") puede repetirse en cuestionarios sin relación.
  return p > 0.5 || (mismoId && p >= 0.2) ? { mismoId, parecido: p } : null;
}

const PROPIA = /^(paper|pulso)_/i;

/** El archivo, con lo que solo la app guarda (impreso, revisiones) tomado de la versión actual por código. */
export function actualizarCon(actual: XlsformEditorWorkbook, archivo: XlsformEditorWorkbook): XlsformEditorWorkbook {
  const salida = cloneWorkbook(archivo);
  const heredar = (de: XlsformEditorSheet, a: XlsformEditorSheet, clave: (h: XlsformEditorSheet, r: number) => string) => {
    const columnas = de.columns.filter((c) => PROPIA.test(c));
    if (!columnas.length) return;
    const origen = new Map(de.rows.map((_, r) => [clave(de, r), r]));
    a.rows.forEach((_, r) => {
      const desde = origen.get(clave(a, r));
      if (desde == null || !clave(a, r)) return;
      for (const c of columnas) {
        const valor = getCell(de, desde, c);
        if (valor && !getCell(a, r, c)) { ensureColumn(a, c); setCell(a, r, c, valor); }
      }
    });
  };
  heredar(actual.survey, salida.survey, (h, r) => getCell(h, r, "name").trim());
  heredar(actual.choices, salida.choices, (h, r) => `${getCell(h, r, "list_name").trim()} ${getCell(h, r, "name").trim()}`.trim());
  heredar(actual.settings, salida.settings, (_, r) => (r === 0 ? "ajustes" : ""));
  return actual.surveyMonkeyLogic && !salida.surveyMonkeyLogic ? { ...salida, surveyMonkeyLogic: actual.surveyMonkeyLogic } : salida;
}

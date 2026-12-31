// Lectura de un cuestionario pegado desde Word o un correo. Parte el texto en piezas: secciones, preguntas con sus
// opciones e instrucciones. Lo que no se reconoce no se descarta ni se adivina: queda como pieza sin tipo.

import { escalaParecida, esEscalaDelBanco } from "../opciones/escalaParecida";
import { leerEnunciado, type Lectura } from "../state/lecturaEnunciado";

export type OpcionPegada = { codigo: string; etiqueta: string };

export type PiezaPegada = {
  /** El texto tal como se pegó. */
  original: string;
  /** "sin_tipo" espera que la persona elija. */
  clase: "pregunta" | "seccion" | "sin_tipo";
  numero: string;
  lectura: Lectura;
  opciones: OpcionPegada[];
  instruccion: string;
};

type Linea = { texto: string; sangria: number; trasBlanco: boolean };

const NUMERO = /^(?:p(?:regunta)?\s*)?(\d{1,3}[a-z]?)\s*(?:[.)\-:]+|\t)\s*(?=\S)/i;
const VINETA = /^(?:[•●○◯□☐▢◻❑▪■\u00b7*–—]|[-o](?=\s)|\(\s*\)|\[\s*\]|_{2,})\s*/;
const LETRA = /^\(?([a-z])[.)]\s+/i;
const SECCION = /^(?:secci[oó]n|m[oó]dulo|bloque|parte|cap[ií]tulo)\s+(?:\d+|[ivx]+|[a-z])\b/i;
const ROMANO = /^[IVX]+\s*[.)]\s+\S/;
const INSTRUCCION = /^\(.*\)$|^\[.*\]$|^(?:marque|marcar|seleccione|elija|lea|leer|mostrar|muestre|encuestador|entrevistador|nota:|instrucci[oó]n|respuesta (?:[uú]nica|m[uú]ltiple|espont[aá]nea))/i;
const MAX_OPCION = 90;
/** Respuestas que suelen llevar un código fuera de la cuenta (75, 88, 99). */
const SIN_RESPUESTA = /^(no (sabe|responde|contesta|aplica|opina|corresponde)|ns\b|prefier[eo] no )/i;

const esPregunta = (t: string) => /[¿?]/.test(t);
/** "DATOS GENERALES": todo en mayúsculas, sin ser una sigla suelta. */
const esMayusculas = (t: string) => /[A-ZÁÉÍÓÚÑ]{4,}/.test(t) && t === t.toUpperCase() && !esPregunta(t) && t.length <= 80;
const sinRelleno = (t: string) => t.replace(/[\s:]*(?:_{2,}|\.{4,}|…{2,}|\(\s*\)|\[\s*\]|[□☐○◯])+\s*$/u, "").replace(/\s+/g, " ").trim();

function lineas(texto: string): Linea[] {
  const crudas = texto.replace(/\r\n?/g, "\n").replace(/[\u00a0\u2007]/g, " ").split("\n");
  const llenas = crudas.filter((l) => l.trim()).length;
  const blancas = crudas.filter((l) => !l.trim()).length;
  // Un documento a doble espacio trae una línea en blanco entre todas: ahí el blanco no separa nada.
  const separa = blancas < llenas * 0.8;
  const out: Linea[] = [];
  let blanco = false;
  for (const l of crudas) {
    if (!l.trim()) { blanco = true; continue; }
    out.push({ texto: l.trim(), sangria: l.length - l.trimStart().length, trasBlanco: blanco && separa });
    blanco = false;
  }
  return out;
}

/** Un cuestionario escrito todo en mayúsculas: ahí una línea en mayúsculas tras la pregunta es una opción. */
const opcionesEnMayusculas = (p: EnCurso) => {
  const otras = [p.enunciado, ...p.opciones.map((o) => o.etiqueta)].filter((t) => /[A-ZÁÉÍÓÚÑa-záéíóúñ]{3,}/.test(t));
  return otras.every((t) => t === t.toUpperCase());
};

type EnCurso = { crudo: string[]; clase: PiezaPegada["clase"]; numero: string; enunciado: string; sangria: number; opciones: { codigo: string; etiqueta: string }[]; instrucciones: string[] };

/** Códigos de la casa para lo que se escribe sin código: 98 y 99 no se confunden con un punto de la escala. */
const codigoEspecial = (t: string) => (/^(?:no sabe|no s[eé]|ns\b)/i.test(t) ? "98" : /^(?:no responde|no contesta|prefiero no|prefiere no|nr\b)/i.test(t) ? "99" : "");

/** Los códigos escritos se conservan. Solo una opción sin código, o con uno repetido, recibe el siguiente libre. */
function conCodigos(opciones: EnCurso["opciones"]): OpcionPegada[] {
  const usados = new Set<string>();
  const propios = opciones.map((o) => {
    if (!o.codigo || usados.has(o.codigo)) return "";
    usados.add(o.codigo);
    return o.codigo;
  });
  let n = 0;
  return opciones.map((o, i) => {
    let codigo = propios[i]!;
    if (!codigo) {
      codigo = codigoEspecial(o.etiqueta);
      if (!codigo || usados.has(codigo)) {
        do n += 1; while (usados.has(String(n)));
        codigo = String(n);
      }
      usados.add(codigo);
    }
    return { codigo, etiqueta: o.etiqueta };
  });
}

function cerrar(p: EnCurso): PiezaPegada {
  // "¿Qué usa? (Marque todas)": la instrucción que cierra el enunciado va a la ayuda, no al texto de la pregunta.
  const alFinal = p.enunciado.match(/\s*(\([^()]*\))$/);
  if (alFinal?.[1] && INSTRUCCION.test(alFinal[1].slice(1))) {
    p.enunciado = p.enunciado.slice(0, alFinal.index);
    p.instrucciones.unshift(alFinal[1]);
  }
  const instruccion = p.instrucciones.map((i) => i.replace(/^[([]\s*|\s*[)\]]$/g, "")).join(" ");
  const lectura = leerEnunciado(p.enunciado);
  const original = p.crudo.join("\n");
  if (p.clase !== "pregunta") return { original, clase: p.clase, numero: p.numero, lectura, opciones: [], instruccion };
  const opciones = conCodigos(p.opciones);
  if (!opciones.length) return { original, clase: "pregunta", numero: p.numero, lectura, opciones, instruccion };
  // Con opciones a la vista mandan ellas: lo leído del enunciado solo decide si se marca una o varias.
  const multiple = lectura.tipo === "select_multiple" || leerEnunciado(instruccion).tipo === "select_multiple";
  const etiquetas = opciones.map((o) => o.etiqueta);
  const likert = !multiple && opciones.length >= 4 && (esEscalaDelBanco(etiquetas) || escalaParecida(etiquetas) !== null);
  return {
    original, clase: "pregunta", numero: p.numero, opciones, instruccion,
    lectura: { ...lectura, tipo: multiple ? "select_multiple" : "select_one", celdas: likert ? { appearance: "likert" } : {}, regla: "", banco: null, motivo: null },
  };
}

export function leerPegado(texto: string): PiezaPegada[] {
  const piezas: PiezaPegada[] = [];
  let actual: EnCurso | null = null;
  let ultimaPregunta = 0;
  let ultimaOpcion = 0;
  const abrir = (clase: EnCurso["clase"], crudo: string, enunciado: string, numero = "", sangria = 0) => {
    if (actual) piezas.push(cerrar(actual));
    actual = { crudo: [crudo], clase, numero, enunciado: sinRelleno(enunciado), sangria, opciones: [], instrucciones: [] };
    ultimaOpcion = 0;
    if (clase === "pregunta" && numero) ultimaPregunta = Number.parseInt(numero, 10);
  };
  const opcion = (linea: string, etiqueta: string, codigo = "") => {
    actual!.crudo.push(linea);
    // Varias opciones en una línea, separadas por tabulaciones o casillas: "Sí ( )   No ( )".
    const partes = codigo ? [etiqueta] : etiqueta.split(/\t+| {3,}|(?<=\(\s*\)|\[\s*\]|□|☐)\s+(?=\S)/).map(sinRelleno).filter(Boolean);
    for (const t of partes) actual!.opciones.push({ codigo, etiqueta: sinRelleno(t) });
    if (codigo) ultimaOpcion = Number(codigo);
  };

  for (const l of lineas(texto)) {
    const num = l.texto.match(NUMERO);
    const resto = num ? l.texto.slice(num[0].length) : l.texto;
    const enPregunta = actual !== null && (actual as EnCurso).clase === "pregunta";
    const cur = actual as EnCurso | null;

    if (SECCION.test(l.texto) || ROMANO.test(l.texto) || (!num && esMayusculas(l.texto) && !(enPregunta && !l.trasBlanco && opcionesEnMayusculas(cur!)))) {
      abrir("seccion", l.texto, l.texto);
      continue;
    }
    if (INSTRUCCION.test(l.texto) && !esPregunta(l.texto) && cur && cur.clase !== "seccion" && !cur.opciones.length) {
      cur.crudo.push(l.texto);
      cur.instrucciones.push(l.texto);
      continue;
    }
    if (num) {
      const n = Number.parseInt(num[1]!, 10);
      const sigueLista = enPregunta && /^\d+$/.test(num[1]!) && (n === ultimaOpcion + 1 || (n === 0 && !cur!.opciones.length)) && !esPregunta(resto)
        && (ultimaOpcion > 0 || n <= 1) && !(n === ultimaPregunta + 1 && l.sangria <= cur!.sangria && ultimaOpcion > 0 && cur!.opciones.length >= 2 && l.trasBlanco);
      // "99. No responde" salta la cuenta, pero sigue siendo una opción.
      const especial = enPregunta && (n >= 90 || SIN_RESPUESTA.test(resto)) && cur!.opciones.length > 0 && !esPregunta(resto);
      if (sigueLista || especial) opcion(l.texto, resto, num[1]);
      else abrir("pregunta", l.texto, resto, num[1], l.sangria);
      continue;
    }
    if (esPregunta(l.texto) && !(enPregunta && VINETA.test(l.texto))) {
      // El enunciado que Word partió en dos líneas sigue siendo uno: abre "¿" y todavía no cierra.
      if (enPregunta && !cur!.opciones.length && /¿[^?]*$/.test(cur!.enunciado) && !l.texto.includes("¿")) {
        cur!.crudo.push(l.texto);
        cur!.enunciado = sinRelleno(`${cur!.enunciado} ${l.texto}`);
        continue;
      }
      abrir("pregunta", l.texto, l.texto, "", l.sangria);
      continue;
    }
    if (enPregunta) {
      const limpia = l.texto.replace(VINETA, "").replace(LETRA, "");
      const marcada = limpia !== l.texto;
      if (marcada || ((!l.trasBlanco || !cur!.opciones.length) && l.texto.length <= MAX_OPCION)) {
        const conCodigo = limpia.match(/^(.+?)[\s.…]*\t+(\d{1,3})$/) ?? null;
        if (conCodigo) opcion(l.texto, conCodigo[1]!, conCodigo[2]);
        else opcion(l.texto, limpia);
        continue;
      }
    }
    abrir("sin_tipo", l.texto, l.texto, "", l.sangria);
  }
  if (actual) piezas.push(cerrar(actual));
  return piezas;
}

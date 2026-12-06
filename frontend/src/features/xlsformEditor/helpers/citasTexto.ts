// Citar la respuesta de otra pregunta en el texto de una pregunta, una nota o su ayuda (mejora tras la capacitación
// del 2026-12-04). En el XLSForm la cita es `${nombre}`; en la ficha se elige de una lista y se ve como una píldora con
// el texto corto de la pregunta citada. Este módulo decide qué se puede citar en cada punto, cómo se nombra cada cita y
// cómo se pinta el texto con sus píldoras. Funciones puras: sin DOM.

import { citasDeDatos } from "../canvas/ficha/modeloListado";
import { calculosDeVuelta } from "../canvas/ficha/modeloRepeticion";
import { tipoPregunta } from "../kit/tiposPregunta";
import { repeticionesDe } from "../logic/repeticiones";
import type { BuilderNode, BuilderStructure } from "../types";
import { renderMarkdownInline, stripMarkdown } from "./markdown";

/** Una respuesta que se puede citar desde la fila en edición. */
export type CitaDisponible = {
  name: string;
  /** Texto con que se reconoce en la lista y en la píldora. */
  texto: string;
  /** Nombre del tipo ("Texto", "Cálculo"…). */
  tipo: string;
  base: string;
  rowIndex: number;
  /** Etiqueta de la repetición más interna que la contiene, si la hay. */
  repeticion?: string;
};

/** Cómo se ve una cita ya escrita: `ok`, `no-existe` (no hay pregunta con ese código) o `fuera` (existe, pero va después
 *  o en una repetición que no contiene esta fila, así que ahí no tiene un valor que mostrar). */
export type CitaResuelta = { name: string; texto: string; estado: "ok" | "no-existe" | "fuera" };

export type ContextoCitas = {
  disponibles: CitaDisponible[];
  resolver: (name: string) => CitaResuelta;
};

/** `${nombre}`, con espacios tolerados adentro. Mismo patrón que lee el motor de referencias (markdownPregunta.ts). */
export const PATRON_CITA = /\$\{\s*([A-Za-z_][\w.:-]*)\s*\}/g;

export const escribirCita = (name: string) => `\${${name}}`;

/** Bases que no dan una respuesta que valga la pena leerle a nadie: estructura, notas y metadatos del equipo. */
function esCitable(n: BuilderNode): boolean {
  if (!n.name || n.kind === "section" || n.kind === "repeat" || n.kind === "note") return false;
  const base = n.typeInfo.base;
  if (base === "acknowledge" || base.startsWith("begin_") || base.startsWith("end_")) return false;
  return tipoPregunta(base).familia !== "metadato";
}

/** El texto de una etiqueta en una línea, sin marcas ni signos de pregunta en los bordes; "" si no tiene. */
export function textoDeEtiqueta(label: string | undefined): string {
  return stripMarkdown((label ?? "").replace(/<br\s*\/?>/gi, " "))
    .replace(/\s+/g, " ")
    .replace(/^[¿¡\s]+/, "")
    .replace(/[?¿:!¡.\s]+$/, "")
    .trim();
}

/** Cómo se nombra cada fila al citarla: su etiqueta, o "Texto de la opción" para el cálculo que la repetición crea. */
function nombresDeCitas(structure: BuilderStructure): Map<string, string> {
  const out = new Map<string, string>();
  for (const meta of structure.sections.values()) {
    if (meta.kind !== "repeat" || meta.rowIndex == null) continue;
    const c = calculosDeVuelta(structure, meta.rowIndex);
    if (c.texto) out.set(c.texto.name, "Texto de la opción");
    if (c.codigo) out.set(c.codigo.name, "Código de la opción");
  }
  // Un dato del listado en cada vuelta se nombra como la pregunta del listado que trae ("Nombre").
  const porNombre = new Map(structure.outline.map((n) => [n.name, n]));
  for (const [calculo, pregunta] of citasDeDatos(structure)) {
    const t = textoDeEtiqueta(porNombre.get(pregunta)?.label);
    if (t && !t.includes("${")) out.set(calculo, t);
  }
  for (const n of structure.outline) {
    if (!n.name || out.has(n.name)) continue;
    const t = textoDeEtiqueta(n.label);
    // El índice rellena una etiqueta vacía con el código; una etiqueta que cita a otra no sirve de nombre corto.
    out.set(n.name, t && !t.includes("${") ? t : n.name);
  }
  return out;
}

/** Nombres de las repeticiones que contienen la fila, de la más externa a la más interna. */
const cadenaDeRepeticiones = (n: Pick<BuilderNode, "rowIndex" | "sectionId">, s: BuilderStructure) =>
  repeticionesDe(n, s).map((r) => r.name);

/** ¿Las repeticiones de `cand` contienen también a la fila? Fuera de su vuelta, una respuesta repetida no tiene un valor. */
function mismaVuelta(cand: string[], fila: string[]): boolean {
  return cand.every((r, i) => fila[i] === r);
}

/**
 * Lo que se puede citar desde `fila`: las respuestas que van antes en el formulario, salvo las de una repetición que no
 * contiene a la fila. Dentro de una repetición entran los cálculos de la opción de cada vuelta, que la ficha de la
 * repetición crea como sus primeras filas.
 */
export function citasDisponibles(structure: BuilderStructure | null, fila: Pick<BuilderNode, "rowIndex" | "sectionId">): CitaDisponible[] {
  if (!structure) return [];
  const nombres = nombresDeCitas(structure);
  const propia = cadenaDeRepeticiones(fila, structure);
  const out: CitaDisponible[] = [];
  const vistos = new Set<string>();
  for (const n of structure.outline) {
    if (n.rowIndex >= fila.rowIndex || !esCitable(n) || vistos.has(n.name)) continue;
    const reps = repeticionesDe(n, structure);
    if (!mismaVuelta(reps.map((r) => r.name), propia)) continue;
    vistos.add(n.name);
    out.push({
      name: n.name,
      texto: nombres.get(n.name) ?? n.name,
      tipo: tipoPregunta(n.typeInfo.base).nombre,
      base: n.typeInfo.base,
      rowIndex: n.rowIndex,
      ...(reps.length ? { repeticion: reps[reps.length - 1]!.etiqueta } : {}),
    });
  }
  return out;
}

/** Contexto de citas de una fila: la lista para elegir y cómo se lee cada cita ya escrita. */
export function contextoDeCitas(structure: BuilderStructure | null, fila: Pick<BuilderNode, "rowIndex" | "sectionId">): ContextoCitas {
  const disponibles = citasDisponibles(structure, fila);
  const porNombre = new Map(disponibles.map((c) => [c.name, c]));
  const nombres = structure ? nombresDeCitas(structure) : new Map<string, string>();
  return {
    disponibles,
    resolver: (name) => {
      const c = porNombre.get(name);
      if (c) return { name, texto: c.texto, estado: "ok" };
      const t = nombres.get(name);
      return t ? { name, texto: t, estado: "fuera" } : { name, texto: name, estado: "no-existe" };
    },
  };
}

/** Busca en la lista por texto o por código, sin distinguir tildes ni mayúsculas. */
export function filtrarCitas(citas: readonly CitaDisponible[], consulta: string): CitaDisponible[] {
  const plano = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const q = plano(consulta.trim());
  if (!q) return [...citas];
  return citas.filter((c) => plano(c.texto).includes(q) || plano(c.name).includes(q));
}

/** Los códigos citados en un texto, en orden y sin repetir. */
export function citasEnTexto(texto: string): string[] {
  const out: string[] = [];
  for (const m of (texto ?? "").matchAll(PATRON_CITA)) if (!out.includes(m[1]!)) out.push(m[1]!);
  return out;
}

const escapar = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Lo que dice el `title` de la píldora: el texto completo y, si no se puede leer ahí, por qué. */
export function ayudaDeCita(c: CitaResuelta): string {
  if (c.estado === "no-existe") return `${escribirCita(c.name)}: no hay ninguna pregunta con este código en el formulario`;
  if (c.estado === "fuera") return `${c.texto} (${escribirCita(c.name)}): esta pregunta va después o en otra repetición, así que aquí no tiene respuesta`;
  return `${c.texto} (${escribirCita(c.name)})`;
}

/** El HTML de una píldora. No editable por dentro: se borra entera y se guarda como `${nombre}`. */
export function htmlDePildora(c: CitaResuelta): string {
  const texto = c.estado === "no-existe" ? escribirCita(c.name) : c.texto;
  return (
    `<span class="pulso-md-cita" contenteditable="false" data-cita="${escapar(c.name)}" data-estado="${c.estado}"` +
    ` title="${escapar(ayudaDeCita(c))}">${escapar(texto)}</span>`
  );
}

// Marcadores del área de uso privado: el markdown no los toca y no aparecen en un texto escrito por una persona.
const ABRE = "";
const CIERRA = "";

/** El texto pintado con su formato y cada `${nombre}` como píldora. Sin `resolver`, igual que renderMarkdownInline. */
export function htmlConCitas(markdown: string, resolver?: (name: string) => CitaResuelta): string {
  if (!resolver) return renderMarkdownInline(markdown);
  const citas: string[] = [];
  const marcado = (markdown ?? "").replace(PATRON_CITA, (_m, name: string) => {
    citas.push(name);
    return `${ABRE}${citas.length - 1}${CIERRA}`;
  });
  return renderMarkdownInline(marcado).replace(new RegExp(`${ABRE}(\\d+)${CIERRA}`, "g"), (_m, i: string) =>
    htmlDePildora(resolver(citas[Number(i)]!)),
  );
}

/** Firma de cómo se ven las citas de un texto: cambia si una pregunta citada cambia de texto o deja de existir. */
export function firmaDeCitas(texto: string, resolver?: (name: string) => CitaResuelta): string {
  if (!resolver) return "";
  return citasEnTexto(texto)
    .map((n) => {
      const c = resolver(n);
      return `${n}=${c.estado}:${c.texto}`;
    })
    .join("|");
}

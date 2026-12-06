// Columnas de la hoja survey que "Probar" aplica además de la lógica (E3, 2026-12-06): la respuesta con que empieza la
// pregunta (`default`), si se puede responder (`read_only`) y el aviso de obligatoria (`required_message`). Y las
// apariencias de fecha "Solo el año" y "Mes y año" (E2). Lógica pura, sin React.

import { appearanceTokens } from "../../canvas/previewInputs";
import { evaluateRelevance, type SimAnswers } from "../../logic/evaluate";
import type { BuilderNode, BuilderStructure } from "../../types";

const dos = (n: number) => String(n).padStart(2, "0");
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`; };

/**
 * La respuesta inicial de cada pregunta con `default`: un valor escrito tal cual (sin comillas) o `today()` en una
 * fecha. Un default con otra expresión no se adivina: la pregunta empieza vacía.
 */
export function respuestasPorDefecto(structure: Pick<BuilderStructure, "outline"> | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const n of structure?.outline ?? []) {
    const d = (n.default ?? "").trim();
    if (!n.name || !d || n.kind !== "question") continue;
    if (/^today\(\s*\)$/.test(d)) { if (n.typeInfo.base === "date") out[n.name] = hoy(); continue; }
    if (/[${}()]/.test(d)) continue;
    out[n.name] = d.replace(/^['"](.*)['"]$/, "$1");
  }
  return out;
}

/** ¿La pregunta es de solo lectura con estas respuestas? `yes`/`true`, o una expresión que se cumple. */
export function esSoloLectura(node: Pick<BuilderNode, "read_only">, respuestas: SimAnswers): boolean {
  const raw = (node.read_only ?? "").trim().toLowerCase();
  if (!raw || ["no", "false", "false()", "0"].includes(raw)) return false;
  if (["yes", "true", "true()", "1", "si", "sí"].includes(raw)) return true;
  const r = evaluateRelevance(node.read_only, respuestas);
  return !r.advanced && r.visible;
}

/** El aviso de una obligatoria sin responder: el de la columna `required_message` o el de Probar. */
export function avisoObligatoria(node: Pick<BuilderNode, "required_message">): string {
  return (node.required_message ?? "").trim() || "Falta esta respuesta para finalizar.";
}

export type AparienciaFecha = "year" | "month-year" | null;

/** "Solo el año" (`year`) o "Mes y año" (`month-year`) en una fecha. */
export function aparienciaFecha(node: Pick<BuilderNode, "typeInfo" | "appearance">): AparienciaFecha {
  if (node.typeInfo.base !== "date") return null;
  const t = appearanceTokens(node);
  return t.includes("year") ? "year" : t.includes("month-year") ? "month-year" : null;
}

/**
 * La fecha completa que guarda la plataforma para un año o un mes y año: el primer día. Mientras el año está a medio
 * escribir se guarda lo escrito, para que el campo no se borre.
 */
export function fechaDeParcial(apariencia: Exclude<AparienciaFecha, null>, texto: string): string {
  if (apariencia === "year") return /^\d{4}$/.test(texto) ? `${texto}-01-01` : texto;
  return /^\d{4}-\d{2}$/.test(texto) ? `${texto}-01` : texto;
}

/** Un número con separador de miles, como lo muestra la apariencia `thousands-sep`. */
export function conMiles(valor: string): string {
  const [ent, dec] = valor.split(".");
  if (!ent || !/^-?\d+$/.test(ent)) return valor;
  const con = ent.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return dec !== undefined ? `${con}.${dec}` : con;
}

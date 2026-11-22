/**
 * Causa en llano de un error del motor al calcular un bloque. Ningún código `E_*`
 * ni nombre interno (de variable o de lista) llega a la pantalla: se traduce por el
 * código y, a falta de `details` en el error de la API, por la forma conocida del
 * mensaje de R. Lo no previsto dice un texto general; el detalle técnico queda en la
 * consola. Puro salvo ese aviso: lo prueba `causaDeError.test.ts`.
 */

import type { EnlaceDeCausa } from "../modelo/contratoVista";

export type CausaDeError = { mensaje: string; enlace?: EnlaceDeCausa };

const A_PREGUNTAS: EnlaceDeCausa = { texto: "Ir a Datos", href: "/tablero?seccion=datos&pestana=preguntas" };
const A_AGRUPACIONES: EnlaceDeCausa = { texto: "Ir a Datos", href: "/tablero?seccion=datos&pestana=agrupaciones" };
export const CAUSA_GENERAL = "Esta cifra no se pudo calcular.";

function codigoDe(error: unknown): string | null {
  const c = typeof error === "object" && error !== null ? (error as { code?: unknown }).code : null;
  return typeof c === "string" ? c : null;
}

/** Nombres entre comillas simples del mensaje de R, en orden ('A7_trust', 'likert'). */
function citados(mensaje: string): string[] {
  return [...mensaje.matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

export function causaEnLlano(error: unknown, rotulo: (variable: string) => string): CausaDeError {
  const codigo = codigoDe(error);
  const mensaje = error instanceof Error ? error.message : String(error ?? "");
  const texto = mensaje.toLowerCase();
  if (typeof console !== "undefined") console.warn("[tablero] el motor no calculó un bloque:", mensaje);
  if (codigo === "E_TABLERO_CONSULTA") {
    if (/escala|favorable|desfavorable|extremo/.test(texto)) {
      return { mensaje: "Los extremos de esta pregunta necesitan que su lista esté confirmada como escala en Datos.", enlace: A_PREGUNTAS };
    }
    if (/c[oó]digo|no tiene|no existe/.test(texto)) {
      // Las agrupaciones nombran primero el grupo y después la pregunta: la pregunta es la que tiene rótulo.
      const pregunta = citados(mensaje).map((x) => ({ x, r: rotulo(x) })).find((p) => p.r !== p.x)?.r;
      return {
        mensaje: pregunta ? `Una agrupación de ${pregunta} suma una opción que la pregunta no tiene.` : "Una agrupación suma una opción que la pregunta no tiene.",
        enlace: A_AGRUPACIONES,
      };
    }
  }
  if (codigo === "E_TABLERO_CORTE") return { mensaje: "Esta cifra sumaría más de dos preguntas entre filtros y cruce." };
  if (codigo === "E_TABLERO_MEDIDA" && /promedio|escala/.test(texto)) {
    return { mensaje: "El promedio solo se calcula en una pregunta confirmada como escala en Datos.", enlace: A_PREGUNTAS };
  }
  if (codigo === "E_TABLERO_SIN_BASE") return { mensaje: "El estudio todavía no tiene base preparada." };
  return { mensaje: CAUSA_GENERAL };
}

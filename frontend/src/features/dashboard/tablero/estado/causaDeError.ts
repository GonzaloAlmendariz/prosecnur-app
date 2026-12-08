/**
 * Causa en llano de un error del motor al calcular un bloque. Ningún código `E_*`
 * ni nombre interno (de variable o de lista) llega a la pantalla: se traduce por el
 * código y, a falta de `details` en el error de la API, por la forma conocida del
 * mensaje de R. Lo no previsto dice un texto general; el detalle técnico queda en la
 * consola. Puro salvo ese aviso: lo prueba `causaDeError.test.ts`.
 */

import { causaDeMedidaSinSegmento } from "../bloques/causas";
import { rotuloDeNombre } from "../modelo/bases";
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

const A_ANALITICA: EnlaceDeCausa = { texto: "Ir a Analítica", href: "/analitica" };

/** `motivo` y `details` de un error de bases (`ErrorDeBase` de la API, o el de un bloque en `errores`). */
function detalleDe(error: unknown): { motivo: string | null; detalles: Record<string, unknown> } {
  const e = typeof error === "object" && error !== null ? (error as { motivo?: unknown; detalles?: unknown }) : {};
  const detalles = typeof e.detalles === "object" && e.detalles !== null ? (e.detalles as Record<string, unknown>) : {};
  const motivo = typeof e.motivo === "string" ? e.motivo : typeof detalles.motivo === "string" ? detalles.motivo : null;
  return { motivo, detalles };
}

const A_TERRITORIO: EnlaceDeCausa = { texto: "Ir a Datos", href: "/tablero?seccion=datos&pestana=territorio" };

/**
 * Por qué el motor no arma el mapa (`E_TABLERO_TERRITORIO`, `dashboard_tablero_geo.R`), por su motivo. La dicen igual
 * Datos > Territorio (`causaDelMapa`) y los bloques de mapa y de áreas. `null` con un motivo que no se conoce.
 */
export function causaDeTerritorio(motivo: string | null, detalles: Record<string, unknown>): string | null {
  const lista = (k: string) => (Array.isArray(detalles[k]) ? (detalles[k] as unknown[]).map(String) : null);
  if (motivo === "sin_territorio") return "El estudio no declara su pregunta territorial.";
  if (motivo === "variable") return "La pregunta territorial no está en la base del estudio.";
  if (motivo === "codigo") return `Hay áreas para opciones que la pregunta no tiene: ${(lista("codigos") ?? []).join(", ")}.`;
  if (motivo === "ubigeo") return `Estos códigos no están en el catálogo del INEI para el nivel elegido: ${(lista("ubigeos") ?? []).join(", ")}.`;
  // Sin ningún código declarado el motor dice lo mismo que sin contornos: lo distingue la lista vacía de códigos.
  if (motivo === "sin_cartografia") return lista("ubigeos")?.length === 0 ? "Ninguna opción de la pregunta territorial tiene su código de área." : "Ninguna opción tiene contorno en la cartografía disponible para este nivel.";
  if (motivo === "nivel") return "El nivel pedido no existe o es más fino que el declarado.";
  return null;
}

const texto = (x: unknown): string | null => (typeof x === "string" && x.trim() ? x : Array.isArray(x) && typeof x[0] === "string" ? x[0] : null);
const primerTexto = texto;

/**
 * Causa de un error sobre las bases del tablero (contrato E3, 15.4, 15.5 y 15.7). Cada base se nombra con su
 * rótulo (`base`); el nombre interno nunca llega a la pantalla.
 */
function causaDeBase(codigo: string, error: unknown, base: (nombre: string) => string): CausaDeError | null {
  const { motivo, detalles } = detalleDe(error);
  const nombrar = (x: unknown) => {
    const n = texto(x);
    return n ? base(n) : null;
  };
  if (codigo === "E_TABLERO_BASE_SIN_FIJAR") return { mensaje: "El estudio tiene varias bases y el tablero todavía no fija la suya." };
  if (codigo === "E_TABLERO_COMPARAR_BASES") {
    if (motivo === "sin_lista") {
      const cual = nombrar(detalles.base_datos);
      return { mensaje: cual ? `La pregunta comparada no tiene lista de opciones en la base ${cual}.` : "Una de las preguntas comparadas no tiene lista de opciones." };
    }
    return { mensaje: "Las preguntas comparadas no tienen las mismas opciones en todas las bases." };
  }
  if (codigo !== "E_TABLERO_BASE") return null;
  if (motivo === "cruce_fuera_de_la_activa") {
    const activa = nombrar(detalles.activa);
    const propia = nombrar(detalles.base_datos);
    return {
      mensaje: activa && propia
        ? `Los cruces se calculan solo en la base activa de Analítica (${activa}). Para cruzar una cifra de ${propia}, activa esa base en Analítica.`
        : "Los cruces se calculan solo en la base activa de Analítica.",
      enlace: A_ANALITICA,
    };
  }
  const cual = nombrar(detalles.bases) ?? nombrar(detalles.base_datos);
  return { mensaje: cual ? `La base ${cual} ya no está en el estudio.` : "La base de esta cifra ya no está en el estudio." };
}

export function causaEnLlano(error: unknown, rotulo: (variable: string) => string, base: (nombre: string) => string = rotuloDeNombre): CausaDeError {
  const codigo = codigoDe(error);
  const deBase = codigo ? causaDeBase(codigo, error, base) : null;
  if (deBase) {
    if (typeof console !== "undefined") console.warn("[tablero] el motor no calculó un bloque:", error instanceof Error ? error.message : codigo);
    return deBase;
  }
  const mensaje = error instanceof Error ? error.message : String(error ?? "");
  const texto = mensaje.toLowerCase();
  if (typeof console !== "undefined") console.warn("[tablero] el motor no calculó un bloque:", mensaje);
  if (codigo === "E_TABLERO_CONSULTA") {
    // Un promedio o un conteo con una pregunta de segmento: el motor no lo parte y lo dice con su motivo.
    const { motivo, detalles } = detalleDe(error);
    if (motivo === "medida_sin_segmento") return { mensaje: causaDeMedidaSinSegmento(detalles) };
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
  if (codigo === "E_TABLERO_TERRITORIO") {
    const { motivo, detalles } = detalleDe(error);
    return { mensaje: causaDeTerritorio(motivo, detalles) ?? "El mapa no se puede armar con la pregunta territorial declarada.", enlace: A_TERRITORIO };
  }
  if (codigo === "E_TABLERO_CORTE") return { mensaje: "Esta cifra sumaría más de dos preguntas entre filtros y cruce." };
  if (codigo === "E_TABLERO_MEDIDA" && /no respuesta/.test(texto)) {
    // Un código que parece no respuesta (99, 98) sin declarar como especial: el promedio lo sumaría como un valor más. La
    // pregunta la nombra el bloque (su título o el rótulo de la cifra): la causa dice solo el código y dónde se arregla.
    const cod = primerTexto(detalleDe(error).detalles.codigos) ?? mensaje.match(/c[oó]digo (\d+)/i)?.[1] ?? null;
    return {
      mensaje: `${cod ? `El código ${cod}` : "Un código"} parece una no respuesta: márcalo como código especial en Analítica.`,
      enlace: A_ANALITICA,
    };
  }
  if (codigo === "E_TABLERO_MEDIDA" && /promedio|escala/.test(texto)) {
    return { mensaje: "El promedio solo se calcula en una pregunta confirmada como escala en Datos.", enlace: A_PREGUNTAS };
  }
  if (codigo === "E_TABLERO_VARIABLE") return { mensaje: "La pregunta de este gráfico no está en su base. Elige otra pregunta o cambia la base." };
  if (codigo === "E_TABLERO_SIN_BASE") return { mensaje: "El estudio todavía no tiene base preparada." };
  return { mensaje: CAUSA_GENERAL };
}

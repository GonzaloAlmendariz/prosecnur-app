// Analítica › Categorías: unir opciones y "Otras respuestas" (api/R/analitica_uniones_opciones.R).
//
// La declaración se guarda con la configuración de Analítica (`uniones_opciones`, por lista de
// opciones). Este módulo solo pide la vista: qué queda en cada pregunta de la lista con una
// declaración dada, antes de guardarla.

import { apiFetch, handle, headers } from "./core";

export type UnidadDelUmbral = "porcentaje" | "casos";

export type UnionDeOpciones = { etiqueta: string; codigos: string[] };

export type OtrasRespuestas = { activo: boolean; umbral: number; unidad: UnidadDelUmbral };

/** Lo que se declara para una lista de opciones. */
export type UnionesDeLista = { uniones: UnionDeOpciones[]; otras: OtrasRespuestas };

export type GrupoDeLaVista = {
  clase: "union" | "otras";
  etiqueta: string;
  /** El código que queda: el de la primera opción del grupo en el orden de la lista. */
  codigo: string;
  codigos: string[];
  /** Casos sin ponderar; en una múltiple, personas. */
  n: number;
};

export type PreguntaDeLaVista = {
  variable: string;
  etiqueta: string;
  tipo: "one" | "multiple";
  /** Casos que respondieron la pregunta, sin ponderar. */
  base: number;
  grupos: GrupoDeLaVista[];
};

export type AvisoDeUniones = { codigo: string; mensaje: string; lista: string; variable?: string };

export type VistaDeUniones = {
  lista: string;
  ordinal: boolean;
  preguntas: PreguntaDeLaVista[];
  avisos: AvisoDeUniones[];
};

const lista = <T>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);

/** Normalizador defensivo: la vista alimenta la pantalla aunque el motor mande listas vacías como `{}`. */
export function normalizarVistaDeUniones(raw: unknown): VistaDeUniones {
  const r = (raw ?? {}) as Partial<VistaDeUniones>;
  return {
    lista: String(r.lista ?? ""),
    ordinal: r.ordinal === true,
    preguntas: lista<PreguntaDeLaVista>(r.preguntas).map((p) => ({
      variable: String(p.variable ?? ""),
      etiqueta: String(p.etiqueta ?? p.variable ?? ""),
      tipo: p.tipo === "multiple" ? "multiple" : "one",
      base: Number(p.base ?? 0),
      grupos: lista<GrupoDeLaVista>(p.grupos).map((g) => ({
        clase: g.clase === "otras" ? "otras" : "union",
        etiqueta: String(g.etiqueta ?? ""),
        codigo: String(g.codigo ?? ""),
        codigos: lista<unknown>(g.codigos).map(String),
        n: Number(g.n ?? 0),
      })),
    })),
    avisos: lista<AvisoDeUniones>(r.avisos).map((a) => ({
      codigo: String(a.codigo ?? ""),
      mensaje: String(a.mensaje ?? ""),
      lista: String(a.lista ?? ""),
      ...(a.variable ? { variable: String(a.variable) } : {}),
    })),
  };
}

export async function apiAnaliticaUnionesVista(lista: string, declaracion: UnionesDeLista | null) {
  const res = await handle<{ ok: true } & Record<string, unknown>>(
    await apiFetch("/api/analitica/uniones/vista", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ lista, declaracion }),
    }),
  );
  return normalizarVistaDeUniones(res);
}

// Las fichas de la campaña de aulas con lo que permite elegir cuáles imprimir (`/api/recopiladores/materials/fichas`,
// collection_materials_seleccion.R). La agenda y el reparto por aplicador son de Monitoreo: aquí solo se leen. ADR 0170.

import { apiFetch, handle, headers } from "./core";

/** `cambio`: lo impreso no es lo que saldría hoy. */
export type EstadoDeFicha = "sin_generar" | "al_dia" | "cambio";
export type CausaDeCambio = "aula" | "plantilla" | "enlace";

export type FichaImprimible = {
  unit_id: string;
  /** `2026-12-01`, o vacío si no tiene fecha. */
  fecha: string;
  hora: string;
  aula: string;
  aplicador: string;
  /** Por qué el aula ya no se visita, según Monitoreo; vacío si falta visitarla. */
  visita: "" | "aplicada" | "reemplazada" | "rechazo";
  estado: EstadoDeFicha;
  generada_en: string;
  cambios: CausaDeCambio[];
};

export type FichasImprimibles = { fichas: FichaImprimible[]; con_agenda: boolean; con_reparto: boolean };

const ESTADOS: readonly EstadoDeFicha[] = ["sin_generar", "al_dia", "cambio"];
const VISITAS: readonly FichaImprimible["visita"][] = ["aplicada", "reemplazada", "rechazo"];
const CAUSAS: readonly CausaDeCambio[] = ["aula", "plantilla", "enlace"];

const registro = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const texto = (v: unknown): string => (typeof v === "string" ? v : "");
const uno = (v: unknown): unknown => (Array.isArray(v) && v.length === 1 ? v[0] : v);

export function normalizarFichasImprimibles(crudo: unknown): FichasImprimibles {
  const r = registro(crudo);
  const fichas = (Array.isArray(r.fichas) ? r.fichas : []).map(registro).map((f): FichaImprimible => {
    const cambios = Array.isArray(f.cambios) ? f.cambios : [f.cambios];
    return {
      unit_id: texto(uno(f.unit_id)),
      fecha: texto(uno(f.fecha)),
      hora: texto(uno(f.hora)),
      aula: texto(uno(f.aula)),
      aplicador: texto(uno(f.aplicador)),
      visita: VISITAS.find((v) => v === uno(f.visita)) ?? "",
      estado: ESTADOS.find((e) => e === uno(f.estado)) ?? "sin_generar",
      generada_en: texto(uno(f.generada_en)),
      cambios: CAUSAS.filter((c) => cambios.includes(c)),
    };
  }).filter((f) => f.unit_id);
  return { fichas, con_agenda: uno(r.con_agenda) === true, con_reparto: uno(r.con_reparto) === true };
}

export async function apiFichasImprimibles(): Promise<FichasImprimibles> {
  return normalizarFichasImprimibles(await handle<unknown>(await apiFetch("/api/recopiladores/materials/fichas", { headers: headers() })));
}

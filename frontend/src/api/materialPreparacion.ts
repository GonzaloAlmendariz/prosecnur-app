// materialPreparacion.ts: qué tiene y qué le falta a cada campaña de Material para salir al campo (ADR 0169).
//
// Contrato `material_preparacion/v1`: GET /api/recopiladores/campaigns/preparacion (collection_campaigns_preparacion.R).
// Cinco piezas por campaña (muestra, material con su acceso, responsable, fecha y entrega a Monitoreo), cada una con su
// estado y su cuenta. El motor no redacta: los textos y los enlaces salen de `piezasDeCampana.ts`.

import type { TipoDeCampana } from "./materialCampanas";
import { TIPOS_DE_CAMPANA } from "./materialCampanas";
import { apiFetch, handle, headers } from "./core";

export const PIEZAS = ["muestra", "material", "responsable", "fecha", "entrega"] as const;
export type IdDePieza = (typeof PIEZAS)[number];

const ESTADOS_DE_PIEZA = ["listo", "parcial", "falta", "cambio", "no_aplica", "sin_dato"] as const;
export type EstadoDePieza = (typeof ESTADOS_DE_PIEZA)[number];

export type Pieza = {
  estado: EstadoDePieza;
  /** Qué se está contando o por qué falta: con el tipo de campaña decide el texto. */
  clave: string;
  hecho: number | null;
  total: number | null;
  extra: number | null;
  fecha: string;
  nombre: string;
  /** El envío o el corte que nombra la pieza, para abrirlo. */
  id: string;
};

/** Un corte de supervisión con el día en que cierra (AAAA-MM-DD) y su estado en el motor. */
export type FechaDeCampana = { id: string; nombre: string; dia: string; estado: string };

export type PreparacionDeCampana = { id: string; tipo: TipoDeCampana; piezas: Record<IdDePieza, Pieza>; fechas: FechaDeCampana[] };
export type Preparacion = { hoy: string; campanas: PreparacionDeCampana[] };

const SIN_LEER: Pieza = { estado: "sin_dato", clave: "sin_leer", hecho: null, total: null, extra: null, fecha: "", nombre: "", id: "" };

type Registro = Record<string, unknown>;
const esRegistro = (x: unknown): x is Registro => typeof x === "object" && x !== null && !Array.isArray(x);
const primero = (x: unknown) => (Array.isArray(x) ? x[0] : x);

function texto(x: unknown): string {
  const v = primero(x);
  return typeof v === "string" && v !== "NA" ? v.trim() : "";
}

function entero(x: unknown): number | null {
  const v = primero(x);
  return typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : null;
}

function normalizarPieza(x: unknown): Pieza {
  if (!esRegistro(x)) return SIN_LEER;
  const estado = ESTADOS_DE_PIEZA.find((e) => e === texto(x.estado));
  if (!estado) return SIN_LEER;
  return {
    estado, clave: texto(x.clave), hecho: entero(x.hecho), total: entero(x.total), extra: entero(x.extra),
    fecha: texto(x.fecha), nombre: texto(x.nombre), id: texto(x.id),
  };
}

/** Una campaña sin id o de un tipo desconocido se descarta; una pieza que no vino queda "sin dato". */
export function normalizarPreparacion(raw: unknown): Preparacion {
  const r = esRegistro(raw) ? raw : {};
  const campanas = (Array.isArray(r.campanas) ? r.campanas : []).flatMap((c): PreparacionDeCampana[] => {
    if (!esRegistro(c)) return [];
    const id = texto(c.id);
    const tipo = TIPOS_DE_CAMPANA.find((t) => t === texto(c.tipo));
    if (!id || !tipo) return [];
    const piezas = esRegistro(c.piezas) ? c.piezas : {};
    return [{
      id, tipo,
      fechas: (Array.isArray(c.fechas) ? c.fechas : []).filter(esRegistro)
        .map((f) => ({ id: texto(f.id), nombre: texto(f.nombre), dia: texto(f.dia).slice(0, 10), estado: texto(f.estado) }))
        .filter((f) => /^\d{4}-\d{2}-\d{2}$/.test(f.dia)),
      piezas: {
        muestra: normalizarPieza(piezas.muestra), material: normalizarPieza(piezas.material),
        responsable: normalizarPieza(piezas.responsable), fecha: normalizarPieza(piezas.fecha), entrega: normalizarPieza(piezas.entrega),
      },
    }];
  });
  return { hoy: texto(r.hoy), campanas };
}

export async function apiPreparacionDeCampanas(signal?: AbortSignal): Promise<Preparacion> {
  const res = await apiFetch("/api/recopiladores/campaigns/preparacion", { headers: headers(), signal });
  return normalizarPreparacion(await handle<unknown>(res));
}

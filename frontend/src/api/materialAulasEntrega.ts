// Etapa 3 (ADR 0122 §11): la entrega de aulas de Material a Monitoreo y las plantillas
// del equipo de aulas. El backend vive en api/R/collection_aulas_material.R:
//   GET  campaigns/aulas/entrega     recibo sellado y unidades entregadas (lectura pura)
//   POST campaigns/aulas/plantilla   {pieza: libro | disponibilidad} → file_id
//   GET  campaigns/aulas/plantilla/vista?pieza=…   hojas con sus primeras filas (vista previa)
import { apiFetch, handle, headers } from "./core";
import { camposDeEntregable, type CamposDeEntregable } from "./jobs";

export type EntregaDeAulas = {
  entregada: boolean;
  vigente: boolean;
  stale: boolean;
  desactualizada: boolean;
  /** Sello de la entrega (deployment_fingerprint), o "" sin entrega. */
  sello: string;
  entregadaEl: string;
  unidades: number;
};

/** `asignacion`: la planilla inicial de aplicadores (R7), con las titulares de la entrega. */
export type PiezaDelEquipo = "libro" | "disponibilidad" | "asignacion";
/** La plantilla generada, con el meta del entregable (ADR 0133) que el kit lee. */
export type PlantillaDelEquipo = { file_id: string; filename: string } & CamposDeEntregable;

type Registro = Record<string, unknown>;
const esRegistro = (v: unknown): v is Registro => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const escalar = (v: unknown): unknown => (Array.isArray(v) && v.length === 1 ? v[0] : v);
const texto = (v: unknown): string => {
  const x = escalar(v);
  return typeof x === "string" ? x : "";
};
const logico = (v: unknown): boolean => escalar(v) === true;

export function normalizarEntregaDeAulas(valor: unknown): EntregaDeAulas {
  const o = esRegistro(valor) ? valor : {};
  const recibo = esRegistro(o.handoff) ? o.handoff : {};
  const unidades = Array.isArray(o.unidades) ? o.unidades.length : 0;
  return {
    entregada: logico(o.entregada),
    vigente: logico(o.vigente),
    stale: logico(o.stale),
    desactualizada: logico(o.desactualizada),
    sello: texto(o.deployment_fingerprint),
    entregadaEl: texto(recibo.handed_off_at),
    unidades,
  };
}

export async function apiMaterialAulasEntrega(): Promise<EntregaDeAulas> {
  return normalizarEntregaDeAulas(await handle<unknown>(await apiFetch("/api/recopiladores/campaigns/aulas/entrega", { headers: headers() })));
}

export async function apiMaterialAulasPlantilla(pieza: PiezaDelEquipo): Promise<PlantillaDelEquipo> {
  const r = await handle<unknown>(
    await apiFetch("/api/recopiladores/campaigns/aulas/plantilla", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ pieza }),
    }),
  );
  const o = esRegistro(r) ? r : {};
  return { ...camposDeEntregable(o), file_id: texto(o.file_id), filename: texto(o.filename) };
}

/** Una hoja de la plantilla tal como se ve: las primeras filas y columnas, y cuántas trae. */
export type HojaDePlantilla = { nombre: string; filas: string[][]; totalFilas: number; totalColumnas: number };
export type VistaDePlantilla = { archivo: string; hojas: HojaDePlantilla[] };

const entero = (v: unknown): number => {
  const x = escalar(v);
  return typeof x === "number" && Number.isFinite(x) ? Math.max(0, Math.round(x)) : 0;
};

export function normalizarVistaDePlantilla(valor: unknown): VistaDePlantilla {
  const o = esRegistro(valor) ? valor : {};
  const hojas = (Array.isArray(o.hojas) ? o.hojas : []).filter(esRegistro).map((h) => {
    const filas = (Array.isArray(h.filas) ? h.filas : []).map((f) =>
      (Array.isArray(f) ? f : []).map((c) => {
        const x = escalar(c);
        return typeof x === "string" ? x : typeof x === "number" ? String(x) : "";
      }),
    );
    return { nombre: texto(h.nombre), filas, totalFilas: entero(h.total_filas), totalColumnas: entero(h.total_columnas) };
  });
  return { archivo: texto(o.archivo), hojas };
}

/** Vista previa de una plantilla del equipo: la misma que la descarga, leída en el motor. */
export async function apiMaterialAulasPlantillaVista(pieza: PiezaDelEquipo): Promise<VistaDePlantilla> {
  const q = new URLSearchParams({ pieza });
  return normalizarVistaDePlantilla(
    await handle<unknown>(await apiFetch(`/api/recopiladores/campaigns/aulas/plantilla/vista?${q}`, { headers: headers() })),
  );
}

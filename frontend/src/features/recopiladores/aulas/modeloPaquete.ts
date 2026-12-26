// Revisión › Paquetes: el árbol del "Paquete por facultad" tal como sale el ZIP.
//
// Espejo de `.cmj_carpeta_de_rol()` y `.cmj_separa_por_facultad()` (api/R/collection_materials_job.R): la
// facultad es carpeta solo cuando el plan trae más de una; dentro, "Titulares", "Reemplazo 01", "Reemplazo 02"…
// (por el orden en la cadena), "Reemplazos" si el orden no se reconoce, "Adicionales" para el banco, "Fuera de la muestra" para las agregadas y "Otros" para
// un rol que el motor no conoce. Se cuenta desde el plan, una ficha por unidad, que es lo que el ZIP empaqueta.

import type { CollectionUnit } from "../../../api/recopiladores";

export type CarpetaDelPaquete = { nombre: string; fichas: number };

export type FacultadDelPaquete = { nombre: string; fichas: number; carpetas: CarpetaDelPaquete[] };

export type PaquetePorFacultad = {
  /** `false` con una sola facultad: el ZIP va directo a las carpetas de rol. */
  separaPorFacultad: boolean;
  facultades: FacultadDelPaquete[];
  fichas: number;
};

const SIN_FACULTAD = "Sin facultad";

const clave = (rol: unknown) => String(rol ?? "").trim().toLowerCase().replace(/[ -]+/g, "_");

function ordenEnLaCadena(unit: CollectionUnit): number | null {
  const v = unit.dimensions?.replacement_order;
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : Number.NaN;
  return Number.isInteger(n) && n >= 1 ? n : null;
}

/** La carpeta de rol de una ficha, con el mismo nombre que le pone el motor. */
export function carpetaDeRol(unit: CollectionUnit): string {
  const rol = clave(unit.role);
  if (rol === "titular") return "Titulares";
  if (rol === "extra_reserve_pool") return "Adicionales";
  if (rol === "fuera_de_muestra") return "Fuera de la muestra";
  if (rol === "chain_reserve" || rol === "reserva") {
    const orden = ordenEnLaCadena(unit);
    return orden === null ? "Reemplazos" : `Reemplazo ${String(orden).padStart(2, "0")}`;
  }
  return "Otros";
}

function facultadDe(unit: CollectionUnit): string {
  const f = unit.dimensions?.faculty;
  return typeof f === "string" && f.trim() ? f.trim() : SIN_FACULTAD;
}

/** Titulares primero, luego los reemplazos por nivel, el genérico, el banco y "Otros". */
function rangoDeCarpeta(nombre: string): number {
  if (nombre === "Titulares") return 0;
  const m = /^Reemplazo (\d+)$/.exec(nombre);
  if (m) return 1 + Number(m[1]) / 1000;
  if (nombre === "Reemplazos") return 2;
  if (nombre === "Adicionales") return 3;
  if (nombre === "Fuera de la muestra") return 4;
  return 5;
}

export function paquetePorFacultad(unidades: readonly CollectionUnit[]): PaquetePorFacultad {
  const porFacultad = new Map<string, Map<string, number>>();
  for (const unit of unidades) {
    const facultad = facultadDe(unit);
    const carpetas = porFacultad.get(facultad) ?? new Map<string, number>();
    const carpeta = carpetaDeRol(unit);
    carpetas.set(carpeta, (carpetas.get(carpeta) ?? 0) + 1);
    porFacultad.set(facultad, carpetas);
  }
  const facultades = [...porFacultad.entries()]
    .map(([nombre, carpetas]) => {
      const lista = [...carpetas.entries()]
        .map(([n, fichas]) => ({ nombre: n, fichas }))
        .sort((a, b) => rangoDeCarpeta(a.nombre) - rangoDeCarpeta(b.nombre));
      return { nombre, fichas: lista.reduce((s, c) => s + c.fichas, 0), carpetas: lista };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  // El motor cuenta "Sin facultad" como una más (`.cmj_path_segment(faculty, "Sin facultad")`).
  return { separaPorFacultad: porFacultad.size > 1, facultades, fichas: unidades.length };
}

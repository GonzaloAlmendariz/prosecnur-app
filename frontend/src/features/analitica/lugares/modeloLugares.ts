// Borrador de una pregunta de lugar en el panel "Lugares del estudio": el nivel, el código del INEI y la zona de cada
// opción tal como se van escribiendo, antes de guardarlos (PUT /api/territorio/estudio).

import type { AmbitoDeLugar, LugarDelEstudio, NivelTerritorio } from "../../../api/territorio";

export type BorradorLugar = {
  nivel: NivelTerritorio | "ninguno";
  ubigeos: Record<string, string>;
  zonas: Record<string, string>;
};

export const DIGITOS_NIVEL: Record<NivelTerritorio, number> = { departamento: 2, provincia: 4, distrito: 6 };

export function borradorDe(lugar: LugarDelEstudio): BorradorLugar {
  return {
    nivel: lugar.nivel,
    ubigeos: Object.fromEntries(lugar.opciones.map((o) => [o.codigo, o.ubigeo ?? ""])),
    zonas: Object.fromEntries(lugar.opciones.map((o) => [o.codigo, o.zona ?? ""])),
  };
}

/** El borrador con los ubigeos sugeridos por nombre puestos en las opciones que no tienen uno. */
export function conSugeridos(b: BorradorLugar, lugar: LugarDelEstudio): BorradorLugar {
  const ubigeos = { ...b.ubigeos };
  for (const o of lugar.opciones) if (!ubigeos[o.codigo]?.trim() && o.sugerido) ubigeos[o.codigo] = o.sugerido.ubigeo;
  return { ...b, ubigeos };
}

export const sugeridosPendientes = (b: BorradorLugar, lugar: LugarDelEstudio) =>
  lugar.opciones.filter((o) => !b.ubigeos[o.codigo]?.trim() && o.sugerido).length;

/** Lo que se guarda: todas las opciones, con su ubigeo y su zona (vacíos si no los tienen). */
export function ambitosDe(b: BorradorLugar, lugar: LugarDelEstudio): AmbitoDeLugar[] {
  return lugar.opciones.map((o) => ({ codigo: o.codigo, ubigeo: (b.ubigeos[o.codigo] ?? "").trim(), zona: (b.zonas[o.codigo] ?? "").trim() }));
}

export function cambiado(b: BorradorLugar, lugar: LugarDelEstudio): boolean {
  const base = borradorDe(lugar);
  if (b.nivel !== base.nivel) return true;
  return lugar.opciones.some((o) => (b.ubigeos[o.codigo] ?? "").trim() !== (base.ubigeos[o.codigo] ?? "")
    || (b.zonas[o.codigo] ?? "").trim() !== (base.zonas[o.codigo] ?? ""));
}

/** Un código escrito con la forma del nivel (en departamento también 4 dígitos: Lima Metropolitana). Vacío vale. */
export function formaValida(u: string, nivel: NivelTerritorio): boolean {
  const t = u.trim();
  if (!t) return true;
  return nivel === "departamento" ? /^\d{2}(\d{2})?$/.test(t) : new RegExp(`^\\d{${DIGITOS_NIVEL[nivel]}}$`).test(t);
}

export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

const MENORES = new Set(["de", "del", "la", "las", "los", "y"]);
/** El nombre del catálogo del INEI (en mayúsculas y sin tildes) en minúsculas con iniciales: "San Martin de Porres". */
export function nombreLegible(s: string | null | undefined): string {
  if (!s) return "";
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().split(/(\s+|-)/).map((p, i) => (i > 0 && MENORES.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1))).join("");
}

/** Cuántas opciones del borrador llevan un código con la forma del nivel (lo que contará al guardar, si existe). */
export function conCodigoEnBorrador(b: BorradorLugar, lugar: LugarDelEstudio, nivel: NivelTerritorio): number {
  return lugar.opciones.filter((o) => { const u = (b.ubigeos[o.codigo] ?? "").trim(); return u !== "" && formaValida(u, nivel); }).length;
}

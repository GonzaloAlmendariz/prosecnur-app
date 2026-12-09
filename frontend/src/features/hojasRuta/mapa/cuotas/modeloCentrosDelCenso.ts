// Hojas de ruta › Ajustes › sedes: elegir los centros poblados de un área desde el Censo 2017
// (checklist-distritos-rurales-fase1-2026-12-03, ítem 7). El código que se guarda es el del censo (IDCCPP, 10
// dígitos): con él Material de campo ubica cada centro (distrito, urbano o rural, coordenadas).

import type { CentroPoblado } from "../../../../api/hojasRutaCentrosPoblados";
import { nombreDistrito } from "../nombres";

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** El nombre del censo ("SANTA ROSA DE HUAYLLA") como se escribe ("Santa Rosa de Huaylla"). */
export const nombreDeCentro = (c: Pick<CentroPoblado, "nombre" | "idccpp">): string => (c.nombre ? nombreDistrito(c.nombre) : c.idccpp);

/** Los centros que coinciden con la búsqueda por nombre o código; los rurales primero, que son los que suele pedir un área. */
export function filtrarCentrosDelCenso(centros: readonly CentroPoblado[], consulta: string): CentroPoblado[] {
  const q = sinTildes(consulta.trim());
  const out = q ? centros.filter((c) => sinTildes(c.nombre).includes(q) || c.idccpp.includes(q) || c.codccpp.includes(q)) : [...centros];
  return out.sort((a, b) => Number(a.area === "urbana") - Number(b.area === "urbana") || a.codccpp.localeCompare(b.codccpp));
}

/**
 * La lista del área con los elegidos agregados al final, sin repetir un código que ya estaba; las filas vacías
 * (las que dejó "Agregar centro poblado" sin llenar) se quitan.
 */
export function agregarCentros(
  actuales: readonly { codigo: string; nombre: string }[],
  elegidos: readonly Pick<CentroPoblado, "idccpp" | "nombre">[],
): { codigo: string; nombre: string }[] {
  const llenos = actuales.filter((c) => c.codigo.trim() || c.nombre.trim());
  const ya = new Set(llenos.map((c) => c.codigo.trim()));
  return [...llenos, ...elegidos.filter((c) => !ya.has(c.idccpp)).map((c) => ({ codigo: c.idccpp, nombre: nombreDeCentro(c) }))];
}

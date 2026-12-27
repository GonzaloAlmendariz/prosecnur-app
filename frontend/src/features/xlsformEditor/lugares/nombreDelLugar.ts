// El rótulo de un lugar del catálogo del INEI, que escribe sus nombres sin tildes ("Junin"). El cruce sigue siendo por
// ubigeo o por nombre sin tildes (nombreComparable): aquí solo cambia lo que se lee.

import { TILDES } from "../../hojasRuta/mapa/nombres";
import { DISTRITOS_CON_TILDE, PROVINCIAS_CON_TILDE } from "./nombresConTilde";

/** Los departamentos cuyo nombre lleva tilde. */
const DEL_DEPARTAMENTO: Readonly<Record<string, string>> = {
  ancash: "Áncash", apurimac: "Apurímac", huanuco: "Huánuco", junin: "Junín",
};

const sinTildes = (s: string) => s.normalize("NFD").replace(/\u0301/g, "").normalize("NFC").toLowerCase();

/**
 * El nombre del catálogo con sus tildes. `ubigeo` es el del propio lugar (2, 4 o 6 dígitos). El nombre con tildes solo
 * se usa si es el mismo del catálogo: si el INEI cambia un código, queda el del catálogo y no el de otro lugar.
 */
export function nombreDelLugar(nombre: string, ubigeo: string): string {
  const conTilde = PROVINCIAS_CON_TILDE[ubigeo] ?? DISTRITOS_CON_TILDE[ubigeo];
  if (conTilde && sinTildes(conTilde) === sinTildes(nombre)) return conTilde;
  return nombre.replace(/\p{L}+/gu, (p) => DEL_DEPARTAMENTO[p.toLowerCase()] ?? TILDES[p.toLowerCase()] ?? p);
}

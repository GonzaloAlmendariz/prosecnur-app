// El rótulo de un lugar del catálogo del INEI, que escribe sus nombres sin tildes ("Junin"). El cruce sigue siendo por
// ubigeo o por nombre sin tildes (nombreComparable): aquí solo cambia lo que se lee.

import { TILDES } from "../../hojasRuta/mapa/nombres";

/** Los departamentos cuyo nombre lleva tilde. */
const DEL_DEPARTAMENTO: Readonly<Record<string, string>> = {
  ancash: "Áncash", apurimac: "Apurímac", huanuco: "Huánuco", junin: "Junín",
};

export const nombreDelLugar = (nombre: string): string =>
  nombre.replace(/\p{L}+/gu, (p) => DEL_DEPARTAMENTO[p.toLowerCase()] ?? TILDES[p.toLowerCase()] ?? p);

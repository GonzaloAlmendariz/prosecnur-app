// =============================================================================
// piezas/modelo/index.ts — API pura del armador por piezas (contrato `ApiModelo` de `../tipos.ts`)
// =============================================================================

import type { ApiModelo } from "../tipos";
import { colocar, crear, crearPregunta, huecos, obtener, poner, retirar } from "./arbol";
import { AYUDA, pasosEjemplo } from "./ayuda";
import { PIEZAS, gruposDePaleta } from "./catalogo";
import { aXlsform, escribirRestriccion } from "./escritura";
import { deXlsform, leerRestriccion } from "./lector";
import { leer } from "./lectura";
import { probar } from "./probar";

export const modelo: ApiModelo = {
  PIEZAS,
  AYUDA,
  gruposDePaleta,
  crear,
  crearPregunta,
  obtener,
  poner,
  huecos: (raiz) => huecos(raiz),
  colocar,
  retirar,
  aXlsform,
  escribirRestriccion,
  leer,
  deXlsform,
  leerRestriccion,
  probar,
  pasosEjemplo,
};

export { colocar, crear, crearPregunta, huecos, obtener, poner, retirar } from "./arbol";
export { AYUDA, pasosEjemplo } from "./ayuda";
export { AOPS, CLASES, FFECHA, OPS, PIEZAS, TITULO_CATEGORIA, gruposDePaleta } from "./catalogo";
export { aXlsform, escribirRestriccion } from "./escritura";
export { deXlsform, leerRestriccion } from "./lector";
export { leer } from "./lectura";
export { probar, probarExpresion } from "./probar";

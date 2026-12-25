// modeloPorEncuestador.ts: textos y conteos de Salida a campo › Paquetes, material por encuestador (ADR 0170).

import type { MaterialPorEncuestador, PersonaConMaterial, PiezaPorEncuestador } from "../../../api/materialPorEncuestador";
import type { TipoDeEnvio } from "../../../api/materialTerritorial";
import { formatoConteo } from "../../../lib/formatoNumero";

/** Las piezas de cada envío, en el orden en que se imprimen. */
export const PIEZAS_POR_ENVIO: Readonly<Record<TipoDeEnvio, readonly (readonly [PiezaPorEncuestador, string])[]>> = {
  ump: [
    ["relacion", "Relación de entrega"],
    ["carta", "Carta de presentación"],
    ["fichas", "Ficha de cada UMP"],
    ["ruteo", "Hoja de ruteo"],
    ["consolidados", "Hoja de consolidados"],
  ],
  cuotas: [
    ["relacion", "Relación de entrega"],
    ["carta", "Carta de presentación"],
    ["conteo", "Hoja de conteo"],
    ["ruteo", "Hoja de ruteo"],
    ["consolidados", "Hoja de consolidados"],
  ],
};

/** Personas con algo asignado: a las demás no hay qué imprimirles. */
export function conAsignacion(personas: readonly PersonaConMaterial[]): PersonaConMaterial[] {
  return personas.filter((p) => p.titulares + p.reemplazos > 0);
}

export function resumenDelReparto(m: MaterialPorEncuestador): { personas: number; alDia: number; cambio: number; sinGenerar: number } {
  const lista = conAsignacion(m.personas);
  const cuenta = (e: PersonaConMaterial["estado"]) => lista.filter((p) => p.estado === e).length;
  return { personas: lista.length, alDia: cuenta("al_dia"), cambio: m.personas.filter((p) => p.estado === "cambio").length, sinGenerar: cuenta("sin_generar") };
}

/** Por qué el material generado ya no vale: lo que entra, lo que sale o un dato de lo impreso. */
export function causaDelCambio(p: PersonaConMaterial): string {
  if (p.estado !== "cambio") return "";
  const partes = [
    p.entran.length ? `Se agrega ${p.entran.join(", ")}` : "",
    p.salen.length ? `${p.entran.length ? "se retira" : "Se retira"} ${p.salen.join(", ")}` : "",
  ].filter(Boolean);
  return partes.length ? partes.join("; ").replace(";", " y") : "Cambió un dato de lo impreso";
}

/** El botón dice a quién se le genera: las elegidas o todas. */
export function rotuloDeGenerar(elegidas: number, total: number): string {
  const n = elegidas || total;
  if (elegidas === 1 || (!elegidas && total === 1)) return "Generar PDF de 1 persona";
  return `Generar PDF de ${elegidas ? "" : "las "}${formatoConteo(n)} personas`;
}

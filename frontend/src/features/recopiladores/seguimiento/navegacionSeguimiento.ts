// Material de campo > Correo > Seguimiento: sus pestañas y cómo se leen de la
// dirección. La sección es del estudio entero (todas las campañas de
// Mailchimp), así que su dirección no lleva `campana`.

import type { PanelDeclarado } from "../../../lib/navegacion/paneles";

export const SECCION_SEGUIMIENTO = "seguimiento";

/** Flujo de respuesta: `?panel=ajustes-lectura` abre los ajustes de la lectura (corte, encuestas, variable). */
export const PANEL_AJUSTES_LECTURA: PanelDeclarado = {
  id: "ajustes-lectura",
  label: "Ajustes de la lectura",
  clase: "inspector",
};

/** El orden es el del manifiesto (`lib/modules.ts`); la primera es el aterrizaje. */
export const PESTANAS_DE_SEGUIMIENTO = ["respondieron", "flujo", "horarios", "correo-personal"] as const;
export type PestanaDeSeguimiento = (typeof PESTANAS_DE_SEGUIMIENTO)[number];

export function esPestanaDeSeguimiento(valor: string): valor is PestanaDeSeguimiento {
  return (PESTANAS_DE_SEGUIMIENTO as readonly string[]).includes(valor);
}

/** Las que miden el conjunto de campañas: no se abren dentro de una (ADR 0168). */
export function esPestanaDelEstudio(valor: string | null | undefined): boolean {
  const p = (valor ?? "").trim().toLowerCase();
  return esPestanaDeSeguimiento(p) && p !== "respondieron";
}

/** La pestaña pedida si existe; si no, la de aterrizaje. */
export function resolverPestanaDeSeguimiento(pedida: string | null | undefined): PestanaDeSeguimiento {
  const p = (pedida ?? "").trim().toLowerCase();
  return esPestanaDeSeguimiento(p) ? p : PESTANAS_DE_SEGUIMIENTO[0];
}

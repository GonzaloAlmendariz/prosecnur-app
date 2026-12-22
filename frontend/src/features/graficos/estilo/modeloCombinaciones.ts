// Combinaciones de color del informe (Gonzalo, 2026-12-22: "combinaciones elegantes que sirvan para proyectos externos").
// Cada una fija de una vez el color del título de las láminas y los colores de portada, separador y pie. Salen de leer
// informes hechos por consultoras para proyectos externos: fondo claro, un color oscuro para títulos y un solo acento.
// "Pulso" no guarda nada: vuelve a los colores del formato. Puro: se prueba sin DOM.

import type { EstiloCliente } from "../../../api/graficosEstilo";
import { conFormatoInforme, leerFormatoInforme, type ClaveFormatoInforme } from "./modeloFormatoInforme";

type ColoresCombinacion = {
  /** Título de cada lámina (`presets.base.color_titulo_slide`). */
  titulo: string;
  portada_fondo: string;
  portada_titulo_color: string;
  portada_acento: string;
  portada_filete: string;
  seccion_color: string;
  pie_linea_color: string;
};

export type Combinacion = { id: string; nombre: string; colores: ColoresCombinacion | null };

export const CLAVES_COMBINACION: readonly ClaveFormatoInforme[] = [
  "portada_fondo", "portada_titulo_color", "portada_acento", "portada_filete", "seccion_color", "pie_linea_color",
];

export const COMBINACIONES: readonly Combinacion[] = [
  { id: "pulso", nombre: "Pulso", colores: null },
  { id: "marino-verde", nombre: "Marino y verde", colores: {
    titulo: "#122842", portada_fondo: "#F2F5F9", portada_titulo_color: "#122842", portada_acento: "#4F9C3F",
    portada_filete: "#4F9C3F", seccion_color: "#4F9C3F", pie_linea_color: "#D9E2EC" } },
  { id: "grafito-rojo", nombre: "Grafito y rojo", colores: {
    titulo: "#232D3C", portada_fondo: "#F7F6F3", portada_titulo_color: "#232D3C", portada_acento: "#C00000",
    portada_filete: "#C00000", seccion_color: "#C00000", pie_linea_color: "#D8D2CC" } },
  { id: "azul-ocre", nombre: "Azul y ocre", colores: {
    titulo: "#042354", portada_fondo: "#F3F6F9", portada_titulo_color: "#042354", portada_acento: "#C98A1B",
    portada_filete: "#EBB23B", seccion_color: "#C98A1B", pie_linea_color: "#D8E0E7" } },
  { id: "tinta", nombre: "Tinta", colores: {
    titulo: "#171717", portada_fondo: "#FFFFFF", portada_titulo_color: "#171717", portada_acento: "#6F6F6F",
    portada_filete: "#374150", seccion_color: "#374150", pie_linea_color: "#D8D2CC" } },
];

/** Aplica los colores de la combinación a la portada, el separador y el pie; "Pulso" los quita. */
export function conCombinacion(e: EstiloCliente, c: Combinacion): EstiloCliente {
  let out = e;
  for (const k of CLAVES_COMBINACION) {
    const valor = c.colores ? (c.colores as Record<string, string>)[k] : undefined;
    out = conFormatoInforme(out, k, valor);
  }
  return out;
}

/** La combinación vigente: la que coincide en todos sus colores (con el título), o ninguna si se mezclaron. */
export function combinacionVigente(e: EstiloCliente, tituloPropio: string | undefined): string | null {
  const f = leerFormatoInforme(e);
  const igual = (a: string | undefined, b: string | undefined) => (a ?? "").toUpperCase() === (b ?? "").toUpperCase();
  for (const c of COMBINACIONES) {
    if (!c.colores) {
      if (!tituloPropio && CLAVES_COMBINACION.every((k) => !f[k])) return c.id;
      continue;
    }
    const col = c.colores as Record<string, string>;
    if (igual(tituloPropio, c.colores.titulo) && CLAVES_COMBINACION.every((k) => igual(f[k], col[k]))) return c.id;
  }
  return null;
}

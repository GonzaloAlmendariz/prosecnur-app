/**
 * Decisiones puras del archivo HTML único en Publicación (contrato del HTML único, 3.4 con el cambio del
 * 2026-11-24, 12:10): si la opción se puede elegir y por qué no, qué hace pesar al archivo y los textos del aviso de
 * tamaño en la revisión y en el resultado. Un solo umbral, el de R: aquí se lee `nivel` y no se vuelve a comparar.
 * Sin React ni red.
 */

import type { HtmlDelPaquete, PartesDelHtml, ResumenDelPaquete } from "../modelo/tipos";
import { causaCortaDelFallo, falloPrevisto, plural, TEXTO_HTML_SIN_VISOR, textoDelPeso } from "./modeloPublicacion";

/** Un motor anterior al HTML único no manda `html` en el resumen: la opción se apaga con esta causa. */
export const TEXTO_HTML_MOTOR_ANTERIOR = "La versión instalada del motor de la app no sabe armar el archivo HTML. Se habilita al actualizar la app.";

/** Parte que cuenta como causa del peso: al menos esta fracción del total. */
const FRACCION_DE_CAUSA = 0.25;
/** A lo más dos partes en la causa. */
const MAXIMO_DE_CAUSAS = 2;

/** Lo que hace falta para nombrar las cifras de la causa: páginas y combinaciones de filtros del tablero. */
export type ContenidoDelHtml = { paginas: number; combinaciones: number; imagenes: number };

type Parte = keyof PartesDelHtml;
/** Orden de desempate entre partes del mismo peso. */
const ORDEN: readonly Parte[] = ["cifras", "imagenes", "mapas", "visor"];

function textoDeLaParte(parte: Parte, bytes: number, c: ContenidoDelHtml): string {
  const peso = textoDelPeso(bytes);
  switch (parte) {
    case "cifras":
      return c.combinaciones > 0
        ? `las cifras de ${plural(c.combinaciones, "combinación de filtros", "combinaciones de filtros")} en ${plural(c.paginas, "página")}`
        : `las cifras de ${plural(c.paginas, "página")}`;
    case "imagenes":
      return c.imagenes > 0 ? `${plural(c.imagenes, "imagen", "imágenes")} (${peso})` : `las imágenes (${peso})`;
    case "mapas":
      return `los contornos de los mapas (${peso})`;
    case "visor":
      return `la página de lectura (${peso})`;
  }
}

/**
 * Qué hace pesar al archivo: las partes que suman al menos 25 % del total, de mayor a menor, a lo más dos, unidas
 * por " y por ". La página de lectura solo cuenta si es la mayor. `null` si no hay peso que explicar.
 */
export function causaDelPeso(partes: PartesDelHtml, contenido: ContenidoDelHtml): string | null {
  const total = ORDEN.reduce((n, p) => n + partes[p], 0);
  if (total <= 0) return null;
  const ordenadas = [...ORDEN].sort((a, b) => partes[b] - partes[a] || ORDEN.indexOf(a) - ORDEN.indexOf(b));
  const mayor = ordenadas[0];
  const elegidas = ordenadas
    .filter((p) => partes[p] > 0 && partes[p] / total >= FRACCION_DE_CAUSA)
    .filter((p) => p !== "visor" || p === mayor)
    .slice(0, MAXIMO_DE_CAUSAS);
  if (!elegidas.length) return null;
  return elegidas.map((p) => textoDeLaParte(p, partes[p], contenido)).join(" y por ");
}

const conCausa = (causa: string | null) => (causa ? `, sobre todo por ${causa}` : "");

/** Aviso de la revisión antes de publicar, con el peso estimado. */
export function textoDelAvisoDeRevision(html: Pick<HtmlDelPaquete, "peso_estimado_bytes" | "partes">, contenido: ContenidoDelHtml): string {
  return `El archivo pesará unos ${textoDelPeso(html.peso_estimado_bytes)}${conCausa(causaDelPeso(html.partes, contenido))}. Con ese tamaño tarda más en descargarse y en abrirse; el zip pesa menos. Puedes armar el archivo HTML igual.`;
}

/** Aviso del resultado, con el peso real del archivo armado. */
export function textoDelAvisoDelResultado(pesoBytes: number, partes: PartesDelHtml, contenido: ContenidoDelHtml): string {
  return `El archivo pesa ${textoDelPeso(pesoBytes)}${conCausa(causaDelPeso(partes, contenido))}. El zip pesa menos.`;
}

/** Chip del umbral en la fila de Destino: "Más de 10 MB", sin el decimal de un número redondo. */
export function textoDelUmbral(bytes: number): string {
  // Un límite no se redondea como el peso de un archivo: 15.5 MB no puede decir "Más de 16 MB".
  const mb = bytes / (1024 * 1024);
  if (!(mb >= 1)) return `Más de ${textoDelPeso(bytes)}`;
  return `Más de ${Number(mb.toFixed(1))} MB`;
}

/**
 * Por qué el archivo HTML único no se puede elegir; `null` si se puede. Sin página de lectura, su causa; si el
 * resumen cortó antes, la misma causa corta que apaga Publicar; sin `html` y sin causa previa, un motor anterior.
 */
export function causaDelHtmlApagado(resumen: ResumenDelPaquete): string | null {
  const html = resumen.html ?? null;
  if (html) return html.disponible ? null : TEXTO_HTML_SIN_VISOR;
  const previsto = falloPrevisto(resumen);
  if (previsto) return causaCortaDelFallo(previsto, resumen);
  if (!resumen.viaja.visor) return TEXTO_HTML_SIN_VISOR;
  return TEXTO_HTML_MOTOR_ANTERIOR;
}

/** ¿Se puede elegir el archivo HTML único con este resumen? */
export const htmlElegible = (resumen: ResumenDelPaquete | null): boolean => !!resumen?.html?.disponible;

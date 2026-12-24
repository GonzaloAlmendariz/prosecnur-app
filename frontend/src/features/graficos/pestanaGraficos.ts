// Pestaña activa de Procesamiento › Gráficos (F6). La lee `useSeccion("procesamiento")`; aquí sólo se resuelve contra
// el catálogo: sin pestaña, o con una que no existe, se abre «Láminas».

import { PROCESAMIENTO_PESTANAS, type GraficosTabId } from "../../lib/navegacion/catalogos/procesamiento";
import { normalizarToken } from "../../lib/navegacion/direccion";

export type { GraficosTabId };
export const PESTANAS_GRAFICOS = PROCESAMIENTO_PESTANAS.graficos;
export const PESTANA_GRAFICOS_POR_DEFECTO: GraficosTabId = "laminas";

/** Donde se suben los íconos del cliente: la parte "Íconos propios" de Formato. */
export const RUTA_ICONOS_PROPIOS = PESTANAS_GRAFICOS.find((p) => p.key === "identidad")!.to + "&foco=iconos";

/**
 * Claves viejas: un enlace guardado abre la pestaña nueva; nunca se escriben. Las del rediseño de 2026-10-14 (D1) y las
 * de las seis pestañas que GI1 (2026-12-19) juntó en cuatro: Word va a Salida (GI7), Reglas y Plantillas a Informe, y el
 * mosaico de la pestaña Informe de antes (`vista-general`) vive en el índice de Láminas.
 */
export const ALIAS_PESTANAS_GRAFICOS: Readonly<Record<string, GraficosTabId>> = {
  "vista-general": "laminas",
  "estilo": "identidad",
  "estilo-informe": "informe",
  "reglas": "informe",
  "plantillas": "informe",
  "word": "salida",
};

/**
 * La parte que abre un enlace viejo dentro de su pestaña nueva, cuando la dirección no trae `foco`: Reglas abre la parte
 * Reglas de Informe y Plantillas la de estilo de cliente. Word no la necesita: sus partes ya viajan en el `foco`.
 */
export const FOCO_DE_ALIAS_GRAFICOS: Readonly<Record<string, string>> = {
  "estilo-informe": "reglas",
  "reglas": "reglas",
  "plantillas": "estilo-cliente",
  "word": "graficos",
};

/** El `foco` que corresponde a una clave vieja sin foco propio, o `null`. */
export function focoDeAliasGraficos(pedida: string | null | undefined): string | null {
  const token = normalizarToken(pedida ?? "");
  return Object.entries(FOCO_DE_ALIAS_GRAFICOS).find(([vieja]) => normalizarToken(vieja) === token)?.[1] ?? null;
}

export function resolverPestanaGraficos(pedida: string | null | undefined): GraficosTabId {
  const token = normalizarToken(pedida ?? "");
  const canonica = PESTANAS_GRAFICOS.find((p) => normalizarToken(p.key) === token)?.key;
  if (canonica) return canonica;
  const alias = Object.entries(ALIAS_PESTANAS_GRAFICOS).find(([vieja]) => normalizarToken(vieja) === token)?.[1];
  return alias ?? PESTANA_GRAFICOS_POR_DEFECTO;
}

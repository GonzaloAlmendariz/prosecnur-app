// El estilo aplicado al informe (ACNUR institucional, un estilo guardado o ninguno) y cómo se ve: lo leen la barra del
// informe, las miniaturas de "Tipo de lámina" y la muestra de Identidad para no contradecir al PowerPoint (checklist
// gráficos ACNUR lámina a lámina, ítems 5 y 6). Puro, sin React.

import type { CSSProperties } from "react";
import type { PptStyleProfileMeta } from "../../../api/graficos";
import { lineaVisualAplicada } from "../estiloInforme/modeloEstiloInforme";
import { perfilVigente } from "./identidadDePlantilla";
import { aparienciaDeEstilo, type AparienciaPlantilla } from "./modeloAdelantoVisual";

export type EstiloVigente = {
  /** `profile_id` del estilo aplicado. */
  id: string;
  /** Lleva la plantilla ACNUR: portada azul, título en mayúsculas y logos al pie. */
  esAcnur: boolean;
  /** Nombre que ve el usuario. */
  nombre: string;
  apariencia: AparienciaPlantilla;
};

const PLANTILLA_ACNUR = "acnur_16_9";

const plantillaDe = (perfil: PptStyleProfileMeta | null): string => {
  const global = perfil?.scope_rules?.global;
  if (!global || typeof global !== "object" || Array.isArray(global)) return "";
  const t = (global as Record<string, unknown>).template_id;
  return typeof t === "string" ? t : "";
};

/** El estilo aplicado, o null si el informe no tiene ninguno (sale con el formato por defecto). */
export function estiloVigente(scopeRules: Record<string, unknown>, perfiles: readonly PptStyleProfileMeta[]): EstiloVigente | null {
  const id = perfilVigente(scopeRules);
  if (!id) return null;
  const perfil = perfiles.find((p) => (lineaVisualAplicada(p.scope_rules ?? {}) ?? p.name) === id) ?? null;
  // Un estilo guardado a partir del de ACNUR conserva su plantilla: se reconoce por ella, no sólo por el id.
  const esAcnur = id.startsWith("acnur") || plantillaDe(perfil) === PLANTILLA_ACNUR;
  const nombre = perfil?.titulo_humano?.trim() || (esAcnur ? "ACNUR" : "Estilo guardado");
  return { id, esAcnur, nombre, apariencia: aparienciaDeEstilo(esAcnur, perfil) };
}

/**
 * Variables de las composiciones dibujadas (`iconos/composicionLamina.css`) con los colores del estilo: el título de
 * la lámina y el acento. Sin estilo aplicado no se tocan y quedan los de Pulso.
 */
export function varsComposicion(estilo: EstiloVigente | null): CSSProperties | undefined {
  if (!estilo) return undefined;
  return {
    "--composicion-titulo-estilo": estilo.apariencia.tituloLamina,
    "--composicion-acento-estilo": estilo.apariencia.barras,
  } as CSSProperties;
}

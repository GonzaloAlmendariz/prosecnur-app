// Cómo se ve una plantilla en su adelanto (G5, hallazgo 15 de la segunda pasada): portada, índice, sección y una
// pregunta dibujadas con los colores, los logos y los textos que la plantilla usa en el PowerPoint. Sin renders: los
// colores salen del perfil de estilo que manda el backend (`presets.base` y `preview_colors`) y, mientras no llega, de
// las mismas constantes que el motor (graficos_metadata.R, `.ACNUR_PPT_COLORS`, y la portada Pulso de
// plantilla_16_9.pptx). Los textos son los del estudio cuando ya se leyeron. Puro, sin React.

import type { PptStyleProfileMeta } from "../../../api/graficos";
import type { PlantillaInforme } from "./catalogoPlantillas";

export type EstiloPortada = "pulso" | "acnur" | "blanco";

export type AparienciaPlantilla = {
  portada: EstiloPortada;
  /** Color del título de la portada. */
  tituloPortada: string;
  /** Color del antetítulo o del subtítulo de la portada. */
  acentoPortada: string;
  /** El título de la portada va en mayúsculas (ACNUR). */
  portadaMayusculas: boolean;
  /** Color del título de cada lámina. */
  tituloLamina: string;
  /** Color del título de una lámina de sección. */
  tituloSeccion: string;
  /** Color de las barras de una pregunta. */
  barras: string;
  /** Colores del estilo, en orden: los que muestra la fila Colores. */
  paleta: string[];
};

/** Los colores de cada estilo cuando el perfil todavía no llegó, como CSS: tokens o propiedades de plantillas.css. */
const ACNUR: AparienciaPlantilla = {
  portada: "acnur",
  tituloPortada: "var(--pulso-surface)",
  acentoPortada: "var(--plantilla-marca-acnur-amarillo)",
  portadaMayusculas: true,
  tituloLamina: "var(--plantilla-marca-acnur-texto)",
  tituloSeccion: "var(--plantilla-marca-acnur)",
  barras: "var(--plantilla-marca-acnur)",
  paleta: ["var(--plantilla-marca-acnur)", "var(--plantilla-marca-acnur-marino)", "var(--plantilla-marca-acnur-verde)"],
};

const PULSO: AparienciaPlantilla = {
  portada: "pulso",
  tituloPortada: "var(--pulso-brand-navy)",
  acentoPortada: "var(--plantilla-marca-coral)",
  portadaMayusculas: false,
  tituloLamina: "var(--plantilla-marca-coral)",
  tituloSeccion: "var(--pulso-brand-navy)",
  barras: "var(--pulso-brand-navy)",
  paleta: ["var(--pulso-brand-navy)", "var(--plantilla-marca-coral)"],
};

const BLANCO: AparienciaPlantilla = { ...PULSO, portada: "blanco" };

const HEX = /^#[0-9a-f]{3,8}$/i;
const color = (v: unknown): string | null => (typeof v === "string" && HEX.test(v.trim()) ? v.trim() : null);

/** La apariencia de la plantilla: la del perfil cuando el backend ya lo mandó, la del motor mientras tanto. */
export function aparienciaDePlantilla(p: PlantillaInforme, perfil: PptStyleProfileMeta | null): AparienciaPlantilla {
  if (p.enBlanco) return BLANCO;
  const esAcnur = typeof p.config.profile_id === "string" && p.config.profile_id.startsWith("acnur");
  return aparienciaDeEstilo(esAcnur, perfil);
}

/**
 * La apariencia de un estilo aplicado al informe (no de una plantilla del menú): la portada y los colores de ACNUR o de
 * Pulso, con los del perfil cuando ya llegó. La usan la barra del informe, las miniaturas de "Tipo de lámina" y la
 * muestra de Identidad, para que dibujen el mismo estilo que el PowerPoint.
 */
export function aparienciaDeEstilo(esAcnur: boolean, perfil: PptStyleProfileMeta | null): AparienciaPlantilla {
  const base = esAcnur ? ACNUR : PULSO;
  if (!perfil) return base;
  const presets = perfil.presets?.base ?? {};
  const paleta = (perfil.preview_colors ?? []).map(color).filter((c): c is string => !!c);
  return {
    ...base,
    tituloPortada: color(presets.color_titulo_portada) ?? base.tituloPortada,
    acentoPortada: color(presets.color_subtitulo_portada) ?? base.acentoPortada,
    tituloLamina: color(presets.color_titulo_slide) ?? color(presets.color_titulo) ?? base.tituloLamina,
    tituloSeccion: color(presets.color_titulo_seccion) ?? base.tituloSeccion,
    barras: paleta[0] ?? base.barras,
    paleta: paleta.length ? paleta.slice(0, 6) : base.paleta,
  };
}

/** Anchos de las barras de la pregunta de ejemplo, en % del área del gráfico: sólo la forma, sin cifras. */
export const BARRAS_EJEMPLO = [86, 62, 41, 23] as const;

export type TextosAdelanto = {
  /** Título de la portada: el nombre del estudio o, sin él, "Informe". */
  titulo: string;
  /** Hasta cuatro títulos de sección, en orden; vacío mientras no se lee el cuestionario. */
  secciones: string[];
  /** La primera pregunta que entra al informe, o null. */
  pregunta: string | null;
};

/**
 * Un texto que se puede poner en la miniatura: el rótulo que ve el usuario, no un código. Una pregunta sin etiqueta
 * llega con su referencia ("docentes$p10_1") y una lámina sin sección con "Sin sección"; ninguna va al dibujo.
 */
export function esTextoDeLamina(t: string): boolean {
  const limpio = t.trim();
  if (!limpio || limpio === "Sin sección" || limpio.includes("$")) return false;
  return !/^[A-Za-z]+[_\d][\w.]*$/.test(limpio);
}

/** Los textos de las miniaturas, con lo que ya se sabe del estudio. */
export function textosDelAdelanto(
  nombreEstudio: string,
  secciones: ReadonlyArray<{ titulo: string; preguntas: ReadonlyArray<{ etiqueta: string; dentro: boolean }> }>,
): TextosAdelanto {
  const conPreguntas = secciones.filter((s) => s.preguntas.some((q) => q.dentro));
  const pregunta = conPreguntas.flatMap((s) => s.preguntas).find((q) => q.dentro && esTextoDeLamina(q.etiqueta))?.etiqueta ?? null;
  return {
    titulo: nombreEstudio.trim() || "Informe",
    secciones: conPreguntas.map((s) => s.titulo).filter(esTextoDeLamina).slice(0, 4),
    pregunta: pregunta?.trim() || null,
  };
}

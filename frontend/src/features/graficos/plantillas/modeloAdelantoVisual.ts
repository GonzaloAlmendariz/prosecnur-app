// Lo que la pestaña Plantillas dibuja de una plantilla antes de crear el informe: su formato (el modelo único de
// formato/modeloFormato.ts, el mismo de la pestaña Formato y del lienzo) y los textos del estudio cuando ya se leyeron.
// Puro, sin React. Antes este archivo tenía su propia apariencia con ramas fijas por ACNUR y Pulso; el revamp del
// formato (fase 1) la reemplazó por el modelo único.

import type { PptStyleProfileMeta } from "../../../api/graficos";
import { aparienciaDeFormato, aparienciaDePerfil, formatoPulso, type AparienciaFormato } from "../formato/modeloFormato";
import type { PlantillaInforme } from "./catalogoPlantillas";

/**
 * El formato con que sale el informe de una plantilla: el de su perfil cuando el backend ya lo mandó; mientras tanto, el
 * maestro de su plantilla de PowerPoint. "En blanco" conserva el formato vigente del informe.
 */
export function formatoDePlantilla(p: PlantillaInforme, perfil: PptStyleProfileMeta | null, vigente: AparienciaFormato): AparienciaFormato {
  if (p.enBlanco) return vigente;
  if (perfil) return aparienciaDePerfil(perfil, "app");
  const id = typeof p.config.profile_id === "string" ? p.config.profile_id : "";
  const plantilla = typeof p.config.template_id === "string" ? p.config.template_id : "";
  return id ? aparienciaDeFormato({ id, origen: "app", plantilla }) : formatoPulso();
}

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

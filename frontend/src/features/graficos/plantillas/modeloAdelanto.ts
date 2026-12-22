// Adelanto de una plantilla en la pestaña Plantillas (corrección de Gonzalo, 2026-11-12): elegir una plantilla muestra
// cómo se verá el informe con lo que la plantilla ya declara en el front (estilo, formato, láminas tipo), sin leer el
// cuestionario. La lectura del cuestionario y la creación de las láminas sólo ocurren cuando el analista lo pide. Puro.

import type { PlantillaInforme } from "./catalogoPlantillas";
import { nombreDeEstilo } from "./identidadDePlantilla";

export type TipoLaminaEjemplo = "portada" | "indice" | "seccion" | "pregunta" | "mapa";

export type LaminaEjemplo = { tipo: TipoLaminaEjemplo; rotulo: string };

export type RasgoPlantilla = { clave: string; rotulo: string; valor: string };

/**
 * Cómo se llama el índice en el informe de la plantilla: el motor ACNUR lo titula "Contenido" (graficos_acnur_report.R);
 * los demás, "Índice". H8 de la re-QA del formato (2026-12-03): la estructura decía "Índice" con la plantilla ACNUR.
 */
export function nombreDelIndice(p: PlantillaInforme): string {
  return p.config.profile_id === "acnur_kobo_cruncher_plus" ? "Contenido" : "Índice";
}

/** Las láminas tipo que arma la plantilla, en el orden en que aparecen en el informe. */
export function laminasDeEjemplo(p: PlantillaInforme): LaminaEjemplo[] {
  const fijas: LaminaEjemplo[] = [
    { tipo: "portada", rotulo: "Portada" },
    { tipo: "indice", rotulo: nombreDelIndice(p) },
  ];
  if (p.enBlanco) return fijas;
  const mapas: LaminaEjemplo[] = p.config.include_coverage_maps === true ? [{ tipo: "mapa", rotulo: "Mapa de cobertura" }] : [];
  return [...fijas, ...mapas, { tipo: "seccion", rotulo: "Sección" }, { tipo: "pregunta", rotulo: "Pregunta" }];
}

/** Estilo, formato y contenido que declara la plantilla. */
export function rasgosDePlantilla(p: PlantillaInforme): RasgoPlantilla[] {
  const perfil = typeof p.config.profile_id === "string" ? p.config.profile_id : "";
  const formato = typeof p.config.template_id === "string" && p.config.template_id.endsWith("_16_9") ? "16:9" : "";
  const contenido = p.enBlanco
    ? "Portada e índice; las demás láminas se agregan en Láminas"
    : p.config.include_coverage_maps === true
      ? "Mapas de cobertura, comparación por distrito y una sección por bloque del cuestionario"
      : "Una sección por bloque del cuestionario, con el gráfico de cada pregunta";
  return [
    ...(p.enBlanco ? [] : [{ clave: "estilo", rotulo: "Estilo", valor: nombreDeEstilo(perfil) }]),
    ...(formato ? [{ clave: "formato", rotulo: "Formato", valor: formato }] : []),
    { clave: "contenido", rotulo: "Contenido", valor: contenido },
  ];
}

export type FilaEstructura = { clave: string; nombre: string; detalle?: string; esPregunta?: boolean };

const cuenta = (n: number, uno: string, varios: string) => `${n.toLocaleString("en-US")} ${n === 1 ? uno : varios}`;

/**
 * La estructura del informe que arma la plantilla (escena 1 del prototipo): portada, ficha técnica, índice, los mapas si
 * los pide, y una sección por grupo del cuestionario con sus gráficos. Con el cuestionario ya leído, secciones y preguntas
 * llevan su número; sin leerlo, sólo su regla.
 *
 * Práctica de la capacitación (2026-12-06): la ficha prometía índice y "un gráfico por pregunta" en un formulario sin
 * grupos y el plan Pulso no los armaba así. El plan Pulso (graficos_plan_informe_pulso.R) pone el índice sólo con dos
 * secciones o más, junta en un gráfico las preguntas seguidas de una misma escala (batería) y deja las preguntas sin
 * grupo en una sección "Resultados" (o una por base). La ficha dice eso mismo.
 */
export function estructuraDePlantilla(p: PlantillaInforme, leido: { secciones: number; preguntas: number } | null): FilaEstructura[] {
  if (p.enBlanco) return [{ clave: "portada", nombre: "Portada" }, { clave: "indice", nombre: nombreDelIndice(p) }];
  const acnur = p.config.profile_id === "acnur_kobo_cruncher_plus";
  const indice: FilaEstructura[] = acnur
    ? [{ clave: "indice", nombre: nombreDelIndice(p) }]
    : leido === null
      ? [{ clave: "indice", nombre: nombreDelIndice(p), detalle: "con dos secciones o más" }]
      : leido.secciones >= 2 ? [{ clave: "indice", nombre: nombreDelIndice(p) }] : [];
  return [
    { clave: "portada", nombre: "Portada" },
    { clave: "ficha", nombre: "Ficha técnica" },
    ...indice,
    ...(p.config.include_coverage_maps === true ? [{ clave: "mapa", nombre: "Mapas de cobertura" }] : []),
    {
      clave: "secciones",
      nombre: leido ? cuenta(leido.secciones, "sección", "secciones") : "Secciones",
      detalle: acnur ? "una por bloque del cuestionario" : "una por grupo del cuestionario; sin grupos, una por base",
    },
    {
      clave: "preguntas",
      nombre: leido ? cuenta(leido.preguntas, "pregunta", "preguntas") : "Preguntas",
      detalle: acnur ? "un gráfico por pregunta" : "un gráfico por pregunta o por batería",
      esPregunta: true,
    },
  ];
}

/** Lo que se sabe de la selección sin leer el cuestionario: cuántas preguntas quedaron fuera en `scope_rules`. */
export function seleccionSinLeer(fuera: number): string {
  if (fuera === 0) return "Entran todas las preguntas del cuestionario.";
  return fuera === 1 ? "1 pregunta queda fuera del informe." : `${fuera.toLocaleString("en-US")} preguntas quedan fuera del informe.`;
}

/**
 * El aviso junto a los botones de crear cuando el proyecto ya tiene láminas (ítem 48, 2026-11-13): dice cuántas son y
 * qué hace cada opción. Reemplazar el informe borra esas láminas; el informe aparte las deja y sale como otro archivo.
 */
export function avisoDeReemplazo(laminas: number, conAparte = true): string {
  // 2026-12-22 (Gonzalo: demasiada información): el botón "Reemplazar las N láminas" ya dice qué borra y pide
  // confirmación; el aviso sólo cuenta lo que hay y qué hace el informe aparte. "En blanco" no ofrece informe aparte.
  if (laminas <= 0) return "";
  const una = laminas === 1;
  const cuantas = una ? "1 lámina" : `${laminas.toLocaleString("en-US")} láminas`;
  const base = `Ya hay un informe de ${cuantas}.`;
  return conAparte ? `${base} El informe aparte sale como un PowerPoint nuevo y no ${una ? "la toca" : "las toca"}.` : base;
}

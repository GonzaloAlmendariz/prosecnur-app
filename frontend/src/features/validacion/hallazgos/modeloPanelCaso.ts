// El panel del caso (V-05 de la segunda pasada de Procesamiento), en piezas
// puras: el título que no salta al cargar, el hallazgo que se resalta, la
// pregunta que se lleva a la vista y los chips con los hallazgos del caso.

import type { CasoCompleto, ContextoDeCaso, HallazgoDelCaso } from "../../../api/validacionAuditoria";
import type { LimpiezaDecision } from "../types";
import { correccionesGuardadas } from "./correccionDelCaso";
import { antetituloDelCaso, tituloDelCaso } from "./modeloHallazgos";

/** El título y la línea de quién y cuándo. `titulo: null` es el esqueleto: todavía no se sabe cómo se llama el caso. */
export type CabeceraDelPanelCaso = { titulo: string | null; subtitulo: string | null };

/**
 * El título del caso desde el primer frame. Con el caso leído, lo que trae el
 * motor; mientras se lee, el contexto que la tabla de casos ya tenía, si dice
 * el número de encuesta. Sin él no se adivina: "Caso Fila 1" pasaba a
 * "Encuesta 1" al llegar el caso, así que va el esqueleto.
 */
export function cabeceraDelPanelCaso(
  idCaso: string | null,
  cargado: CasoCompleto | null,
  conocido: ContextoDeCaso | null,
): CabeceraDelPanelCaso {
  if (!idCaso) return { titulo: "Caso", subtitulo: null };
  if (cargado) {
    const metadatos = cargado.metadatos ?? conocido;
    return { titulo: tituloDelCaso(idCaso, metadatos), subtitulo: antetituloDelCaso(metadatos) };
  }
  if (conocido?.numero_encuesta) return { titulo: tituloDelCaso(idCaso, conocido), subtitulo: antetituloDelCaso(conocido) };
  return { titulo: null, subtitulo: null };
}

/**
 * El hallazgo que el panel resalta: el que se eligió en sus chips, si no el
 * hallazgo abierto en la mesa y, si el caso no aparece en él (se abrió desde
 * otro lado), el primero del caso.
 */
export function hallazgoResaltado(
  hallazgos: readonly HallazgoDelCaso[],
  abiertoEnLaMesa: string | null,
  elegidoEnElPanel: string | null,
): string | null {
  const ids = hallazgos.map((h) => h.id_regla);
  if (elegidoEnElPanel && ids.includes(elegidoEnElPanel)) return elegidoEnElPanel;
  if (abiertoEnLaMesa && ids.includes(abiertoEnLaMesa)) return abiertoEnLaMesa;
  return ids[0] ?? null;
}

/**
 * La pregunta del hallazgo resaltado que se lleva a la vista: la primera de
 * sus preguntas que el caso trae en alguna sección, con esa sección.
 */
export function preguntaAEnfocar(
  caso: Pick<CasoCompleto, "secciones" | "hallazgos">,
  idHallazgo: string | null,
): { variable: string; seccion: number } | null {
  const hallazgo = caso.hallazgos.find((h) => h.id_regla === idHallazgo);
  if (!hallazgo) return null;
  for (const { variable } of hallazgo.variables) {
    const seccion = caso.secciones.findIndex((s) => s.variables.some((v) => v.variable === variable));
    if (seccion >= 0) return { variable, seccion };
  }
  return null;
}

export type EstadoEnElCaso = "corregido" | "fuera" | "por-decidir" | "decidido";

export type ChipDeHallazgo = {
  id: string;
  nombre: string;
  clase: "inconsistencia" | "revisar";
  estado: EstadoEnElCaso;
};

export const ROTULO_DE_ESTADO: Record<EstadoEnElCaso, string> = {
  corregido: "Corregido en este caso",
  fuera: "Fuera de la cola",
  "por-decidir": "Por decidir",
  decidido: "Decidido",
};

/** Los hallazgos del caso como chips, con su estado en la cola. */
export function chipsDelCaso(
  hallazgos: readonly HallazgoDelCaso[],
  idCaso: string | null,
  pendientes: ReadonlyMap<string, boolean>,
  decisiones: readonly LimpiezaDecision[],
): ChipDeHallazgo[] {
  return hallazgos.map((h) => {
    const pendiente = pendientes.get(h.id_regla);
    const corregido = !!idCaso && correccionesGuardadas(decisiones, h.id_regla, idCaso).length > 0;
    return {
      id: h.id_regla,
      nombre: h.nombre ?? h.id_regla,
      clase: h.clase === "caso_a_revisar" ? "revisar" : "inconsistencia",
      estado: corregido ? "corregido" : pendiente === undefined ? "fuera" : pendiente ? "por-decidir" : "decidido",
    };
  });
}

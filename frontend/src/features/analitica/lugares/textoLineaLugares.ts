import type { TerritorioDelEstudio } from "../../../api/territorio";
import { plural } from "./modeloLugares";

/** La línea del pie: las preguntas de lugar con sus opciones sin código, o que no hay ninguna. */
export function textoLineaLugares(t: TerritorioDelEstudio): { texto: string; accion: string; aviso: boolean } {
  if (!t.lugares.length) {
    return t.candidatas.length
      ? { texto: "Ninguna pregunta marcada como lugar", accion: "Marcar", aviso: true }
      : { texto: "Sin preguntas de lugar", accion: "Revisar", aviso: false };
  }
  const sin = t.lugares.reduce((s, l) => s + (l.total - l.conArea), 0);
  const base = `${plural(t.lugares.length, "pregunta de lugar", "preguntas de lugar")}`;
  return sin
    ? { texto: `${base}, ${plural(sin, "opción sin código del INEI", "opciones sin código del INEI")}`, accion: "Completar", aviso: true }
    : { texto: base, accion: "Revisar", aviso: false };
}

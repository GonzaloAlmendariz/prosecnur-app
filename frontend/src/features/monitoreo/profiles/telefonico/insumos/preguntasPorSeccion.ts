// Preguntas de la plataforma agrupadas por la sección del cuestionario (19 nov 2026).
//
// Kobo nombra cada columna con la ruta de sus grupos: "Assistance/rep_servicios" es la pregunta
// "rep_servicios" del grupo "Assistance". El selector del filtro de efectiva las mostraba en orden
// alfabético y con la ruta entera; aquí se separan sección y pregunta y se conserva el orden en que
// llegan, que es el de las columnas de la base y, por lo tanto, el del formulario.

import { sinEnfasis } from "../../../../../lib/enfasisTexto";

export type PreguntaDeFiltro = { value: string; label: string };

export type PreguntaUbicada = {
  /** Nombre completo de la columna, el que se guarda en el filtro. */
  value: string;
  /** Ruta de grupos sin la pregunta ("Assistance", "Hogar / Miembros"); vacía si la pregunta no está en un grupo. */
  seccion: string;
  /** Último tramo de la ruta: el nombre corto de la pregunta. */
  nombre: string;
  /** Texto de la pregunta cuando la plataforma lo trae y no repite el nombre; si no, vacío. */
  etiqueta: string;
};

/** Tramos consecutivos de preguntas de una misma sección, en el orden del formulario. */
export type BloqueDeSeccion = { seccion: string; preguntas: PreguntaUbicada[] };

export function ubicarPregunta(opcion: PreguntaDeFiltro): PreguntaUbicada {
  const value = opcion.value.trim();
  const tramos = value.split("/").map((tramo) => tramo.trim()).filter(Boolean);
  const nombre = tramos.length ? tramos[tramos.length - 1] : value;
  const seccion = tramos.slice(0, -1).join(" / ");
  const label = sinEnfasis(opcion.label ?? "").trim();
  const etiqueta = label && label !== value && label !== nombre ? label : "";
  return { value, seccion, nombre, etiqueta };
}

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("es").trim();
}

/**
 * Agrupa en tramos consecutivos de la misma sección, sin reordenar: si el formulario vuelve a un grupo
 * más adelante, ese grupo aparece otra vez en su sitio. Con consulta, cada palabra tiene que aparecer en
 * la pregunta, su texto o su sección, en cualquier orden.
 */
export function agruparPorSeccion(opciones: readonly PreguntaDeFiltro[], consulta = ""): BloqueDeSeccion[] {
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  const bloques: BloqueDeSeccion[] = [];
  for (const opcion of opciones) {
    const pregunta = ubicarPregunta(opcion);
    if (palabras.length) {
      const texto = normalizar(`${pregunta.value} ${pregunta.etiqueta} ${pregunta.seccion}`);
      if (!palabras.every((palabra) => texto.includes(palabra))) continue;
    }
    const ultimo = bloques[bloques.length - 1];
    if (ultimo && ultimo.seccion === pregunta.seccion) ultimo.preguntas.push(pregunta);
    else bloques.push({ seccion: pregunta.seccion, preguntas: [pregunta] });
  }
  return bloques;
}

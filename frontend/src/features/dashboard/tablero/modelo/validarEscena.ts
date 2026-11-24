/**
 * Validación de una escena en el editor con las MISMAS reglas que el motor al guardar (contrato de escenas, 2.1):
 * número de bloques por composición, bloque repetido solo en una comparación, lados, principal, forma, ítem y tramo
 * según el tipo del bloque, elementos anclados a una entrada del encuadre, hasta doce elementos, filtros
 * declarados. No repite las reglas: corre `normEscena` (`normalizarEscena.ts`, espejo de `.tablero_norm_escena`)
 * con las referencias del documento y traduce su causa a llano.
 *
 * Archivo puro.
 */

import { ErrorDeTablero } from "./normalizar";
import { normEscena, type ReferenciasDeEscena } from "./normalizarEscena";
import { indiceDeEscenas } from "./escenas";
import type { Escena, Recorrido, Tablero } from "./tipos";

/** Por qué el motor rechazaría la escena: el campo, el código y la causa dicha en llano. */
export type ErrorDeEscena = { campo: string | null; codigo: string; mensaje: string; delMotor: string };

/** Referencias del documento para leer una escena del recorrido. */
export function referenciasDeEscena(t: Pick<Tablero, "paginas" | "recorridos" | "cortes" | "identidad">, recorrido: Pick<Recorrido, "id" | "graficos">): ReferenciasDeEscena {
  const otros = t.recorridos.filter((r) => r.id !== recorrido.id);
  return {
    indice: indiceDeEscenas(t.paginas, [...otros, recorrido]),
    idsPaginas: t.paginas.map((p) => p.id),
    cortes: t.cortes,
    idsLogos: t.identidad.logos.map((l) => l.id),
  };
}

/** La causa del motor dicha como la ve el analista (sin ids ni nombres de campos). */
export function causaEnLlano(e: Pick<ErrorDeTablero, "code" | "campo" | "message">): string {
  const m = e.message;
  if (e.code === "E_TABLERO_CORTE") {
    if (m.includes("cruzar dos")) return "El tablero no permite combinar dos filtros.";
    return "El filtro usa una pregunta que no está entre los filtros del tablero.";
  }
  if (m.startsWith("La tarjeta de diferencias trae un campo")) return "La tarjeta de diferencias trae un dato que el tablero no conoce.";
  switch (e.campo) {
    case "estado.diferencias":
      return m.includes("no las dos")
        ? "La escena compara por una pregunta o muestra una tarjeta de diferencias, no las dos."
        : "La tarjeta de diferencias de la escena no se puede leer.";
    case "estado.diferencias.bloque":
      return m.includes("no está en el encuadre") ? "La tarjeta de diferencias sale de un gráfico que no está en la escena." : "La tarjeta de diferencias no dice de qué gráfico sale.";
    case "estado.diferencias.lado":
      if (m.includes("Solo una comparación")) return "La tarjeta de diferencias solo dice de qué lado sale en una comparación.";
      if (m.includes("En una comparación")) return "En una comparación la tarjeta de diferencias dice de qué lado sale.";
      return "La tarjeta de diferencias no dice de qué lado sale.";
    case "estado.diferencias.variable":
      return "La tarjeta de diferencias no dice qué pregunta compara.";
    case "estado.diferencias.codigo":
      return "La tarjeta de diferencias no dice qué opción compara.";
    case "estado.diferencias.por":
      return m.includes("por sí misma") ? "La pregunta no se compara por sí misma: elige otro grupo." : "La tarjeta de diferencias no dice con qué grupo compara.";
    case "estado.diferencias.otra":
      if (m.includes("igual a 'total'")) return "Con otra respuesta se compara por un grupo, no con el total.";
      if (m.includes("no la misma")) return "La otra respuesta tiene que ser distinta de la opción comparada.";
      return "La otra respuesta de la tarjeta de diferencias no se puede leer.";
    case "bloque":
      if (m.includes("dos veces")) return "Un gráfico está dos veces en la escena: solo una comparación repite un gráfico.";
      if (m.includes("El elemento se ancla")) return "Un elemento apunta a un gráfico que no está en la escena.";
      return "Un gráfico de la escena ya no está en su página ni entre los gráficos del recorrido.";
    case "composicion":
      return m.includes("vista general") ? "La vista general necesita la página del encuadre." : "La composición no corresponde al número de gráficos de la escena.";
    case "lado":
      return m.includes("Solo una comparación") ? "Solo una comparación tiene lados." : "Una comparación lleva un gráfico a cada lado.";
    case "filtro":
      return "Solo una comparación lleva un filtro por gráfico.";
    case "principal":
      return "El gráfico principal no está en la escena.";
    case "forma":
      return "Un gráfico no se puede mostrar en la forma elegida.";
    case "item":
      return "La cifra elegida ya no está en su gráfico.";
    case "tramo":
      return "El tramo de preguntas solo se usa en una escala.";
    case "elementos":
      return "La escena tiene más de 12 elementos.";
    case "imagen":
      return "La imagen ya no está entre los logos del tablero.";
    case "clase":
      return "Una escena de portada, separador, texto, imagen o cierre no lleva gráficos.";
    case "division":
      return "La proporción del gráfico solo se usa con un gráfico principal.";
    case "ancla":
      return "La anotación necesita la opción donde se ancla.";
    default:
      return "La escena no se puede guardar así.";
  }
}

/** `null` si el motor aceptaría la escena; si no, por qué. */
export function validarEscena(e: Escena, t: Pick<Tablero, "paginas" | "recorridos" | "cortes" | "identidad">, recorrido: Pick<Recorrido, "id" | "graficos">): ErrorDeEscena | null {
  try {
    normEscena(e, referenciasDeEscena(t, recorrido), recorrido.id);
    return null;
  } catch (error) {
    if (error instanceof ErrorDeTablero) return { campo: error.campo, codigo: error.code, mensaje: causaEnLlano(error), delMotor: error.message };
    throw error;
  }
}

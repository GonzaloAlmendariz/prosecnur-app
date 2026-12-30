// La n de la base de una lámina con filtros (la de un servicio del grupo que se repite), contada con esos filtros por
// GET /api/graficos/categorias, el mismo helper que usa el render. Sin esto el pie de la maqueta y el inspector decían
// "Base: 868" (todas las filas de la tabla de servicios) mientras el PPT decía "Base: 372" (ACNUR). Ítem 23 del checklist
// de ACNUR, 2026-12-03.

import { useLocation } from "react-router-dom";
import type { Slide } from "../../../../api/client";
import type { GraficosCategorias } from "../../../../api/graficos";
import { useSession } from "../../../../lib/SessionContext";
import { useGraficosReportScope } from "../../reportScope";
import { SLIDE_GRAF_SLOTS } from "../../store";
import { filtrosDelGraficoUnico, ocultasDelGraficoUnico, preguntaDeLamina } from "../modeloMaqueta";
import { varCalificada } from "../ordenCategorias";
import { useCategoriasGrafico } from "../useCategoriasGrafico";

const claveDeOpcion = (t: string) => t.trim().toLowerCase();

/**
 * Quiénes respondieron, sobre las filas que dejan los filtros: la suma de las categorías. En una pregunta de opción
 * múltiple cada persona cuenta en varias, así que la suma no es la base y no se da (`null`). Las opciones ocultas no
 * entran: sus casos tampoco están en los porcentajes del gráfico ni en el pie del PPT.
 */
export function nDeCategorias(datos: GraficosCategorias | null | undefined, ocultas: readonly string[] = []): number | null {
  if (!datos || datos.tipo === "select_multiple" || !datos.categorias.length) return null;
  const fuera = new Set(ocultas.map(claveDeOpcion));
  return datos.categorias.filter((c) => !fuera.has(claveDeOpcion(c.codigo)) && !fuera.has(claveDeOpcion(c.etiqueta))).reduce((t, c) => t + (Number.isFinite(c.n) ? c.n : 0), 0);
}

/** `null` sin filtros ni opciones ocultas (manda el conteo de la variable), mientras llega o si la cuenta no da una base. */
export function useNBaseFiltrada(slide: Pick<Slide, "tipo" | "payload">): number | null {
  const scope = useGraficosReportScope(useLocation().search);
  const baseActiva = useSession().state?.active_base;
  const filtros = filtrosDelGraficoUnico(slide);
  const ocultas = ocultasDelGraficoUnico(slide);
  const pregunta = filtros || ocultas.length ? preguntaDeLamina(slide) : null;
  const ref = (SLIDE_GRAF_SLOTS[slide.tipo] ?? []).map((sl) => (slide.payload as Record<string, unknown>)[sl]).find(Boolean) as
    | { graficador?: unknown } | undefined;
  const graficador = typeof ref?.graficador === "string" ? ref.graficador : "";
  const estado = useCategoriasGrafico(pregunta ? varCalificada(pregunta, baseActiva, scope) : "", scope, graficador, filtros);
  return pregunta && estado.fase === "lista" ? nDeCategorias(estado.datos, ocultas) : null;
}

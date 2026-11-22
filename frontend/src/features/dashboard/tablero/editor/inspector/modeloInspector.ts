/**
 * Reglas puras del inspector: qué preguntas lleva un bloque, cuál es su perfil
 * para la galería y cómo se arma una cifra nueva de la fila de cifras.
 *
 * Archivo puro: sin React.
 */

import { DE_VARIAS_PREGUNTAS, medidaPara, perfilDe, type PerfilDePregunta } from "../../modelo/compatibles";
import type { Bloque, Consulta, ItemDeCifra, Tablero, VariableDeFuente, Escalas, Territorio } from "../../modelo/tipos";

export function porNombre(variables: readonly VariableDeFuente[]): Map<string, VariableDeFuente> {
  return new Map(variables.map((v) => [v.variable, v]));
}

/**
 * Las preguntas de una opción cuya lista el analista confirmó como escala en Datos, con el tipo `escala`
 * (como las muestra Datos > Preguntas). El motor las describe como de una opción; sin esto la galería nunca
 * ofrecía Radar, Mapa de calor, Líneas ni Dispersión, ni el inspector sumaba preguntas de la misma escala.
 */
export function conEscalasConfirmadas(variables: readonly VariableDeFuente[], escalas: Escalas): VariableDeFuente[] {
  const confirmadas = new Set(escalas.confirmadas);
  return variables.map((v) => (v.tipo === "unica" && v.lista && confirmadas.has(v.lista) ? { ...v, tipo: "escala" } : v));
}

/** Perfil del bloque para la galería: el tipo de su primera pregunta y cuántas lleva. `null` sin pregunta conocida. */
export function perfilDelBloque(b: Bloque, fuente: ReadonlyMap<string, VariableDeFuente>, territorio: Territorio | null): PerfilDePregunta | null {
  const vars = b.consulta?.variables ?? [];
  const primera = vars.length ? fuente.get(vars[0]) : undefined;
  if (!primera || b.tipo === "fila_cifras") return null;
  return perfilDe(primera, territorio?.variable ?? null, vars.length);
}

/** Consulta de partida de un bloque que todavía no tiene pregunta, con la primera que se elige. */
export function consultaConPregunta(b: Bloque, v: VariableDeFuente): Consulta {
  const base: Consulta = b.consulta ?? { medida: "frecuencia", variables: [], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null };
  return { ...base, medida: medidaPara(b.tipo, v.tipo), variables: [v.variable], cruce: null };
}

/** ¿El bloque lleva varias preguntas? */
export function esDeVarias(b: Bloque): boolean {
  return DE_VARIAS_PREGUNTAS.has(b.tipo);
}

/** Id de una cifra nueva que no repite las del bloque. */
export function idDeItem(items: readonly ItemDeCifra[]): string {
  const usados = new Set(items.map((i) => i.id));
  let n = items.length + 1;
  while (usados.has(`i_${n}`)) n += 1;
  return `i_${n}`;
}

/** Cifra nueva de una fila: "Casos" sin pregunta, la primera opción de una pregunta o el promedio de una numérica. */
export function itemNuevo(items: readonly ItemDeCifra[], v: VariableDeFuente | null): ItemDeCifra {
  const id = idDeItem(items);
  if (!v) return { id, medida: "conteo", variables: [], codigo: null };
  if (v.tipo === "numerica") return { id, medida: "media", variables: [v.variable], codigo: null };
  return { id, medida: v.tipo === "multiple" ? "multiple" : "frecuencia", variables: [v.variable], codigo: v.opciones[0]?.codigo ?? null };
}

// --- Comparar por: convierte el gráfico en Cruce y lo devuelve a su tipo ------------

/** Tipos de una sola pregunta que pasan a Cruce al elegir "Comparar por". */
export const TIPOS_QUE_PASAN_A_CRUCE: readonly Bloque["tipo"][] = ["barras", "ranking", "dona", "tabla", "escala"];
/** Clave del aspecto donde el Cruce recuerda de qué tipo venía, para volver al quitar la comparación. */
export const TIPO_ANTES_DEL_CRUCE = "tipo_previo";

/**
 * Causa por la que el bloque no compara por otra pregunta, o `null` si puede: un Cruce, o un gráfico de una
 * sola pregunta de una opción o de escala, que al elegir la pregunta pasa a Cruce.
 */
export function causaSinCompararPor(b: Bloque, tipoDeLaPregunta: VariableDeFuente["tipo"] | null): string | null {
  if (b.consulta?.comparar_bases?.length) return "El gráfico ya compara entre bases.";
  if (b.tipo === "fila_cifras") return "No aplica a una fila de cifras.";
  if (b.tipo === "cruce") return null;
  if (!TIPOS_QUE_PASAN_A_CRUCE.includes(b.tipo) || (b.consulta?.variables.length ?? 0) !== 1) return "Este tipo de gráfico no compara por otra pregunta.";
  if (tipoDeLaPregunta !== "unica" && tipoDeLaPregunta !== "escala") return "Solo se compara una pregunta de una opción o de escala.";
  return null;
}

/**
 * El bloque comparando por `segmento`: si no era un Cruce pasa a serlo y recuerda su tipo; conserva la
 * pregunta, el filtro y el título. Solo el tipo y la consulta: quien llama acomoda la rejilla.
 */
export function bloqueQueComparaPor(b: Bloque, segmento: string): Pick<Bloque, "tipo" | "consulta" | "aspecto"> {
  if (!b.consulta) return { tipo: b.tipo, consulta: b.consulta, aspecto: b.aspecto };
  if (b.tipo === "cruce") return { tipo: "cruce", consulta: { ...b.consulta, cruce: segmento }, aspecto: b.aspecto };
  return { tipo: "cruce", consulta: { ...b.consulta, medida: "cruce", cruce: segmento }, aspecto: { ...b.aspecto, [TIPO_ANTES_DEL_CRUCE]: b.tipo } };
}

/** El Cruce sin comparación: vuelve al tipo del que venía (o queda en Cruce, sin segmento, si nació así). */
export function bloqueSinCompararPor(b: Bloque): Pick<Bloque, "tipo" | "consulta" | "aspecto"> {
  if (!b.consulta) return { tipo: b.tipo, consulta: b.consulta, aspecto: b.aspecto };
  const previo = b.aspecto[TIPO_ANTES_DEL_CRUCE];
  const tipo = typeof previo === "string" && (TIPOS_QUE_PASAN_A_CRUCE as readonly string[]).includes(previo) ? (previo as Bloque["tipo"]) : null;
  if (!tipo) return { tipo: b.tipo, consulta: { ...b.consulta, cruce: null }, aspecto: b.aspecto };
  const { [TIPO_ANTES_DEL_CRUCE]: _previo, ...aspecto } = b.aspecto;
  return { tipo, consulta: { ...b.consulta, medida: "frecuencia", cruce: null }, aspecto };
}

// --- Estantes: filtro fijo y segmento del bloque (etapa E3) ------------------------

/** Tope del motor: variables distintas entre filtros (fijos y del lector) y el segmento (contrato E3, D9). */
export const TOPE_DE_FILTROS_Y_SEGMENTO = 2;

export const CAUSA_TOPE_FILTROS = "Una cifra admite hasta dos preguntas entre filtros y segmento.";
export const CAUSA_PROPIA = "Un bloque no se filtra por su propia pregunta.";
export const CAUSA_PAGINA = "La página ya filtra por esta pregunta.";

/** Variables que ya ocupan el tope del bloque: el filtro fijo de la página, el del bloque y el segmento. */
export function ocupadasDelBloque(b: Bloque, filtroDePagina: { variable: string } | null, sin: "filtro" | "segmento" | null = null): Set<string> {
  const vars = new Set<string>();
  if (filtroDePagina) vars.add(filtroDePagina.variable);
  if (b.consulta?.filtro && sin !== "filtro") vars.add(b.consulta.filtro.variable);
  if (b.consulta?.cruce && sin !== "segmento") vars.add(b.consulta.cruce);
  return vars;
}

/**
 * ¿Una pregunta puede ser el filtro fijo del bloque? Con la causa cuando no.
 * Se mide sin contar el filtro fijo actual del bloque, que es el que se reemplaza.
 */
export function filtroFijoPosible(b: Bloque, filtroDePagina: { variable: string } | null, variable: string): { ok: boolean; causa: string | null } {
  if (b.consulta?.variables.includes(variable)) return { ok: false, causa: CAUSA_PROPIA };
  if (filtroDePagina?.variable === variable) return { ok: false, causa: CAUSA_PAGINA };
  const ocupadas = ocupadasDelBloque(b, filtroDePagina, "filtro");
  ocupadas.add(variable);
  return ocupadas.size > TOPE_DE_FILTROS_Y_SEGMENTO ? { ok: false, causa: CAUSA_TOPE_FILTROS } : { ok: true, causa: null };
}

/** ¿Una pregunta puede ser el segmento del bloque? */
export function segmentoPosible(b: Bloque, filtroDePagina: { variable: string } | null, variable: string): { ok: boolean; causa: string | null } {
  if (b.consulta?.variables.includes(variable)) return { ok: false, causa: "El segmento no puede ser la misma pregunta del bloque." };
  const ocupadas = ocupadasDelBloque(b, filtroDePagina, "segmento");
  ocupadas.add(variable);
  return ocupadas.size > TOPE_DE_FILTROS_Y_SEGMENTO ? { ok: false, causa: CAUSA_TOPE_FILTROS } : { ok: true, causa: null };
}

/** Preguntas que sirven para filtrar o segmentar: las que la fuente trae con sus categorías. */
export function preguntasConCategorias(variables: readonly VariableDeFuente[]): VariableDeFuente[] {
  return variables.filter((v) => v.categorias.length > 0 && (v.tipo === "unica" || v.tipo === "escala"));
}

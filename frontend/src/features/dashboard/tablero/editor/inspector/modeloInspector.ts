/**
 * Reglas puras del inspector: qué preguntas lleva un bloque, cuál es su perfil
 * para la galería y cómo se arma una cifra nueva de la fila de cifras.
 *
 * Archivo puro: sin React.
 */

import { comparaDePartida } from "../../modelo/compararDePartida";
import { esListaDeTramos } from "../../modelo/listaDeTramos";
import { DE_VARIAS_PREGUNTAS, medidaPara, perfilDe, preguntasQueSeSuman, type PerfilDePregunta } from "../../modelo/compatibles";
import type { Bloque, Consulta, ItemDeCifra, ObjetoLibre, VariableDeFuente, Escalas, Territorio } from "../../modelo/tipos";
import { tituloDeVariasPreguntas } from "../../modelo/rotulos";
import { variableDaGrupos } from "../../modelo/consultasEnVivo";

export function porNombre(variables: readonly VariableDeFuente[]): Map<string, VariableDeFuente> {
  return new Map(variables.map((v) => [v.variable, v]));
}

/**
 * Las preguntas de una opción cuya lista el analista confirmó como escala en Datos, con el tipo `escala`
 * (como las muestra Datos > Preguntas). El motor las describe como de una opción; sin esto la galería nunca
 * ofrecía Radar, Mapa de calor, Líneas ni Dispersión, ni el inspector sumaba preguntas de la misma escala.
 * Unos tramos de edad, tiempo o cantidad tienen orden pero no son una escala: siguen de una opción.
 */
export function conEscalasConfirmadas(variables: readonly VariableDeFuente[], escalas: Escalas): VariableDeFuente[] {
  const confirmadas = new Set(escalas.confirmadas);
  return variables.map((v) => (v.tipo === "unica" && v.lista && confirmadas.has(v.lista) && !esListaDeTramos(v.opciones) ? { ...v, tipo: "escala" } : v));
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
  const base: Consulta = b.consulta ?? { medida: "frecuencia", variables: [], cruce: null, cortes: true, filtro: null, items: [], comparar_total: comparaDePartida(b.tipo), base_datos: null };
  return { ...base, medida: medidaPara(b.tipo, v.tipo), variables: [v.variable], cruce: null };
}

/**
 * El aspecto con el título de partida que corresponde a las preguntas `despues` del bloque. Con una sola
 * pregunta, su enunciado: sin él, la vista mostraría el nombre interno de la pregunta. Con varias y la fuente a
 * mano, el de la plantilla (`tituloDeVariasPreguntas`: su sección, la nota de su batería o el enunciado que
 * comparten), para que una escala armada en el editor no se llame "Escala"; sin nada que las nombre, ninguno y el
 * bloque se nombra por su tipo. Solo se toca un título de partida (ninguno, el enunciado de una de las preguntas
 * `antes` o el de partida de varias); el que escribió el analista se conserva.
 */
export function conTituloDePartida(
  aspecto: ObjetoLibre,
  antes: readonly string[],
  despues: readonly string[],
  enunciados: Readonly<Record<string, string>>,
  fuente?: ReadonlyMap<string, VariableDeFuente>,
): ObjetoLibre {
  const deVarias = (vars: readonly string[]): string => {
    if (!fuente || vars.length < 2) return "";
    const preguntas = vars.map((v) => fuente.get(v)).filter((v): v is VariableDeFuente => v !== undefined);
    return preguntas.length === vars.length ? (tituloDeVariasPreguntas(preguntas) ?? "").trim() : "";
  };
  const actual = typeof aspecto.titulo === "string" ? aspecto.titulo.trim() : "";
  const previo = deVarias(antes);
  const dePartida = !actual || antes.some((v) => (enunciados[v] ?? "").trim() === actual) || (previo !== "" && previo === actual);
  if (!dePartida) return aspecto;
  const nuevo = despues.length === 1 ? (enunciados[despues[0]] ?? "").trim() : deVarias(despues);
  if (nuevo === actual) return aspecto;
  const { titulo: _titulo, ...resto } = aspecto;
  return nuevo ? { ...resto, titulo: nuevo } : resto;
}

/** Enunciados de las preguntas: los que el bloque ya guarda y, encima, los de la fuente. */
export function enunciadosDelBloque(b: Bloque, fuente: ReadonlyMap<string, VariableDeFuente>, vars: readonly string[]): Record<string, string> {
  const guardados = b.aspecto.enunciados;
  const out: Record<string, string> = {};
  if (guardados && typeof guardados === "object" && !Array.isArray(guardados)) {
    for (const [k, e] of Object.entries(guardados)) if (typeof e === "string" && e.trim()) out[k] = e;
  }
  for (const v of vars) {
    const e = fuente.get(v)?.etiqueta;
    if (e && e.trim()) out[v] = e;
  }
  return out;
}

/** Guarda el enunciado de la pregunta en el aspecto: el título que coincide con él es el de partida, no uno propio. */
export function conEnunciado(aspecto: ObjetoLibre, v: VariableDeFuente): ObjetoLibre {
  const previos = aspecto.enunciados;
  const base = previos && typeof previos === "object" && !Array.isArray(previos) ? previos : {};
  return v.etiqueta ? { ...aspecto, enunciados: { ...base, [v.variable]: v.etiqueta } } : aspecto;
}

/**
 * Consulta y aspecto de un bloque de varias preguntas al sumarle una: guarda su enunciado (el visor nombra las
 * filas con él) y pone el título de partida (`conTituloDePartida`).
 */
export function bloqueConPreguntaSumada(b: Bloque, v: VariableDeFuente, fuente: ReadonlyMap<string, VariableDeFuente>): Pick<Bloque, "consulta" | "aspecto"> {
  const antes = b.consulta?.variables ?? [];
  const consulta = b.consulta ? { ...b.consulta, variables: [...antes, v.variable] } : consultaConPregunta(b, v);
  const aspecto = conTituloDePartida(conEnunciado(b.aspecto, v), antes, consulta.variables, enunciadosDelBloque(b, fuente, consulta.variables), fuente);
  return { consulta, aspecto };
}

/** Consulta y aspecto de un bloque de varias preguntas al quitarle una, con el título de partida que corresponde. */
export function bloqueConPreguntaQuitada(b: Bloque, variable: string, fuente: ReadonlyMap<string, VariableDeFuente>): Pick<Bloque, "consulta" | "aspecto"> {
  if (!b.consulta) return { consulta: b.consulta, aspecto: b.aspecto };
  const antes = b.consulta.variables;
  const variables = antes.filter((x) => x !== variable);
  return { consulta: { ...b.consulta, variables }, aspecto: conTituloDePartida(b.aspecto, antes, variables, enunciadosDelBloque(b, fuente, antes), fuente) };
}

/** ¿El bloque lleva varias preguntas? Una línea por nivel lleva una sola: su pregunta partida por los niveles. */
export function esDeVarias(b: Bloque): boolean {
  return DE_VARIAS_PREGUNTAS.has(b.tipo) && b.consulta?.lineas_nivel === undefined;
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
export const TIPOS_QUE_PASAN_A_CRUCE: readonly Bloque["tipo"][] = ["barras", "multiple", "ranking", "dona", "tabla", "escala"];
/** Clave del aspecto donde el Cruce recuerda de qué tipo venía, para volver al quitar la comparación. */
export const TIPO_ANTES_DEL_CRUCE = "tipo_previo";
/**
 * Tipos de varias preguntas que se dibujan por las categorías de otra (`consulta.cruce`): las columnas del mapa
 * de calor, el eje de las líneas, los puntos de la dispersión. Elegirla no cambia el tipo ni la cifra elegida.
 */
export const TIPOS_QUE_COMPARAN_POR_NATURALEZA: readonly Bloque["tipo"][] = ["mapa_calor", "lineas", "dispersion"];

/**
 * Causa por la que el bloque no compara por otra pregunta, o `null` si puede: un Cruce, o un gráfico de una
 * sola pregunta de una opción, de escala o de opción múltiple, que al elegir la pregunta pasa a Cruce.
 */
export function causaSinCompararPor(b: Bloque, tipoDeLaPregunta: VariableDeFuente["tipo"] | null): string | null {
  if (b.consulta?.comparar_bases?.length) return "El gráfico ya compara entre bases.";
  if (b.tipo === "fila_cifras") return "No aplica a una fila de cifras.";
  if (b.tipo === "cruce") return null;
  // El mapa de calor, las líneas y la dispersión se dibujan por las categorías de otra pregunta: la necesitan.
  if (TIPOS_QUE_COMPARAN_POR_NATURALEZA.includes(b.tipo)) return b.consulta?.variables.length ? null : "Primero elige las preguntas del gráfico.";
  if (!TIPOS_QUE_PASAN_A_CRUCE.includes(b.tipo) || (b.consulta?.variables.length ?? 0) !== 1) return "Este tipo de gráfico no compara por otra pregunta.";
  if (tipoDeLaPregunta === "multiple" && b.tipo !== "dona") return null;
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
  // Conserva la medida: el promedio por columna sigue siendo promedio.
  if (TIPOS_QUE_COMPARAN_POR_NATURALEZA.includes(b.tipo)) {
    return { tipo: b.tipo, consulta: { ...b.consulta, medida: b.consulta.medida === "promedio" ? "promedio" : "cruce", cruce: segmento }, aspecto: b.aspecto };
  }
  // Las opciones de una pregunta múltiple no suman 100 % en cada grupo: van en barras agrupadas, nunca apiladas.
  const aspecto: Bloque["aspecto"] = { ...b.aspecto, [TIPO_ANTES_DEL_CRUCE]: b.tipo };
  if (b.tipo === "multiple" || b.consulta.medida === "multiple") aspecto.modo_cruce = "agrupadas";
  return { tipo: "cruce", consulta: { ...b.consulta, medida: "cruce", cruce: segmento }, aspecto };
}

/** El Cruce sin comparación: vuelve al tipo del que venía (o queda en Cruce, sin segmento, si nació así). */
export function bloqueSinCompararPor(b: Bloque): Pick<Bloque, "tipo" | "consulta" | "aspecto"> {
  if (!b.consulta) return { tipo: b.tipo, consulta: b.consulta, aspecto: b.aspecto };
  if (TIPOS_QUE_COMPARAN_POR_NATURALEZA.includes(b.tipo)) return { tipo: b.tipo, consulta: { ...b.consulta, cruce: null }, aspecto: b.aspecto };
  const previo = b.aspecto[TIPO_ANTES_DEL_CRUCE];
  const tipo = typeof previo === "string" && (TIPOS_QUE_PASAN_A_CRUCE as readonly string[]).includes(previo) ? (previo as Bloque["tipo"]) : null;
  if (!tipo) return { tipo: b.tipo, consulta: { ...b.consulta, cruce: null }, aspecto: b.aspecto };
  const { [TIPO_ANTES_DEL_CRUCE]: _previo, ...aspecto } = b.aspecto;
  if (tipo === "multiple") {
    const { modo_cruce: _modo, ...sinModo } = aspecto;
    return { tipo, consulta: { ...b.consulta, medida: "multiple", cruce: null }, aspecto: sinModo };
  }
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
  if (b.consulta?.variables.includes(variable)) return { ok: false, causa: "Es la pregunta del bloque." };
  const ocupadas = ocupadasDelBloque(b, filtroDePagina, "segmento");
  ocupadas.add(variable);
  return ocupadas.size > TOPE_DE_FILTROS_Y_SEGMENTO ? { ok: false, causa: CAUSA_TOPE_FILTROS } : { ok: true, causa: null };
}

/** Preguntas que sirven para filtrar o segmentar: las que la fuente trae con sus categorías y reparten sus casos en
 *  dos o más (sin el consentimiento, con todos en "Sí"; la misma regla que Comparar por en vivo). */
export function preguntasConCategorias(variables: readonly VariableDeFuente[]): VariableDeFuente[] {
  return variables.filter((v) => v.categorias.length > 0 && (v.tipo === "unica" || v.tipo === "escala") && variableDaGrupos(v));
}

/**
 * Las preguntas que se ofrecen al sumar una más a un bloque de varias, cada una con la causa por la que no se puede
 * sumar (o `null`). Antes solo se listaban las que se suman: la que el analista buscaba no aparecía y nada decía por
 * qué. Ahora aparece apagada con su causa. Fuera quedan las que ya tiene, las excluidas del tablero y las que un
 * bloque de varias nunca lleva (numéricas y de varias respuestas).
 */
export function preguntasParaSumar(
  primera: Pick<VariableDeFuente, "tipo" | "lista"> | null,
  variables: readonly VariableDeFuente[],
  yaTiene: readonly string[],
  excluidas: readonly string[],
): { variables: VariableDeFuente[]; causa: (variable: string) => string | null } {
  const sumables = new Set(preguntasQueSeSuman(primera, variables, yaTiene, excluidas).map((v) => v.variable));
  const ofrecidas = variables.filter((v) => !yaTiene.includes(v.variable) && !excluidas.includes(v.variable) && v.tipo !== "numerica" && v.tipo !== "multiple");
  const tipos = new Map(ofrecidas.map((v) => [v.variable, v.tipo]));
  return {
    variables: ofrecidas,
    causa: (variable) => {
      if (sumables.has(variable)) return null;
      return primera && tipos.get(variable) !== primera.tipo ? "Es de otro tipo que la primera pregunta" : "Sus opciones no son las de la primera pregunta";
    },
  };
}

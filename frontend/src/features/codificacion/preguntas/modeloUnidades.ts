// Codificación, Preguntas (etapa P3a del rediseño de Procesamiento): la lista se arma por UNIDADES.
//
// Una unidad es un par enlazado (la pregunta que recibe los códigos y la que aporta las respuestas) o una
// pregunta suelta.
// El backend entrega preguntas; aquí se juntan en unidades, se filtran y se dice en qué estado está cada
// una. Sin React y sin red: lo que decide qué fila se ve, qué cuenta cada filtro y qué pasa al soltar una
// pregunta sobre otra vive en este archivo y se prueba en `modeloUnidades.test.ts`.

import { paraBuscar } from "../../../lib/busqueda";
import { arquetipoOf, type Arquetipo, type PreguntaAbierta } from "../../../api/codificacion";
import type { TipoDePregunta } from "../../../components/procesamiento/FichaPregunta";
import type { ChromeStatusTone } from "../../../components/ModuleCommandBar";
import { formatoConteoDe } from "../../../lib/formatoNumero";
import { textoPlano } from "../../../lib/textoPlano";
import { decisionDePregunta, presentarDecision, restanteDeDecision } from "../decisionCodificacion";
import { rotuloSinMarcador, sinMarcadores } from "../sugerenciasModulo";
import { estadoDeAvance, type AvanceDeCodificacion } from "../avanceDeCodificacion";

export type FiltroPreguntas = "con-texto" | "por-decidir" | "cerradas-otro" | "todas";
export type ModoSo = "padre" | "hijo";

export type Unidad = {
  /** El `parent` de la pregunta que gobierna la unidad: sobre ella actúan los controles. */
  id: string;
  clase: "pareja" | "suelta";
  /** En una pareja, la pregunta que recibe los códigos (la que el motor guarda como dueña de la pareja). */
  principal: PreguntaAbierta;
  arquetipo: Arquetipo;
  /**
   * En una pareja, la pregunta que aporta las respuestas, del tipo que sea. Falta cuando la columna
   * emparejada no es de ninguna pregunta de la lista.
   */
  aporta: PreguntaAbierta | null;
  /** Columna que aporta las respuestas de la pareja; vacía en una suelta. */
  columnaTexto: string;
  /**
   * En una cerrada suelta, el texto de "Otro" que el motor propone por su nombre (`candidatos_texto` desde
   * `CONFIANZA_SUGERIDA`) y que no es ya de otra pregunta; vacío si no hay ninguno.
   */
  textoPropuesto: string;
};

export type SeccionDeUnidades = { id: string; rotulo: string; unidades: Unidad[] };

export type ConteosDeFiltro = Record<FiltroPreguntas, number>;

const SIN_ORDEN = 999999;

export function columnaEmparejada(p: PreguntaAbierta): string {
  const pareja = p.pareja;
  return pareja && typeof pareja === "object" && "child_col" in pareja && pareja.child_col ? pareja.child_col : "";
}

export function columnaOtros(p: PreguntaAbierta): string {
  const pareja = p.pareja;
  return pareja && typeof pareja === "object" && "dummy_col" in pareja && pareja.dummy_col ? pareja.dummy_col : "";
}

export function esEmparejada(p: PreguntaAbierta): boolean {
  return columnaEmparejada(p) !== "";
}

export function esCerrada(p: PreguntaAbierta): boolean {
  return p.tipo === "select_one" || p.tipo === "select_multiple";
}

/**
 * De qué pregunta es cada columna. Una pregunta responde por su nombre, por su columna en la base y,
 * mientras no esté emparejada, por la columna que el motor lee para ella. Emparejada no: entonces el
 * motor le lee la columna de la OTRA pregunta (`col_efectiva` pasa a ser la de la pareja), y contarla
 * como suya hacía que una pregunta de texto que recibe los códigos se tomara por texto de sí misma y
 * desapareciera de la lista.
 */
function preguntaPorColumna(preguntas: readonly PreguntaAbierta[]): Map<string, PreguntaAbierta> {
  const indice = new Map<string, PreguntaAbierta>();
  // El nombre de la pregunta manda; las demás columnas solo cuentan si nadie se llama así.
  for (const p of preguntas) indice.set(p.parent, p);
  for (const p of preguntas) {
    const propias = [p.parent_col, esEmparejada(p) ? "" : p.col_efectiva];
    for (const columna of propias) {
      if (columna && !indice.has(columna)) indice.set(columna, p);
    }
  }
  return indice;
}

/**
 * Las unidades en el orden del formulario. Toda pareja que guarda el motor es UNA unidad con sus dos
 * preguntas, sea cual sea la que recibe los códigos: la que aporta las respuestas no hace fila propia,
 * va dentro de la unidad de la que la tomó. Ninguna pregunta se queda sin unidad:
 *
 * - una pareja cuya columna no es de ninguna pregunta de la lista conserva la columna y va sin segunda pregunta;
 * - una pregunta que apunta a su propia columna no es pareja de nadie y va suelta;
 * - una pregunta que aporta a otra y además tiene su propia pareja conserva su fila.
 */
export function armarUnidades(preguntas: readonly PreguntaAbierta[]): Unidad[] {
  const porColumna = preguntaPorColumna(preguntas);
  const aportaDe = new Map<PreguntaAbierta, PreguntaAbierta | null>();
  for (const p of preguntas) {
    const columna = columnaEmparejada(p);
    if (!columna) continue;
    const otra = porColumna.get(columna) ?? null;
    // Apunta a sí misma: no hay pareja que mostrar.
    if (otra !== p) aportaDe.set(p, otra);
  }
  const absorbidas = new Set<PreguntaAbierta>();
  for (const otra of aportaDe.values()) {
    if (otra && !aportaDe.has(otra)) absorbidas.add(otra);
  }
  const ordenadas = [...preguntas].sort((a, b) => (a.q_order ?? SIN_ORDEN) - (b.q_order ?? SIN_ORDEN));
  // Columnas de texto que ya son de alguna pregunta: su `text_col` o la columna de una pareja guardada.
  const columnaDe = new Map<string, PreguntaAbierta>();
  for (const p of preguntas) {
    if (p.text_col) columnaDe.set(p.text_col, p);
    const emparejada = columnaEmparejada(p);
    if (emparejada) columnaDe.set(emparejada, p);
  }
  const textoPropuesto = (p: PreguntaAbierta): string => {
    if (!esCerrada(p)) return "";
    const libres = (p.candidatos_texto ?? []).filter((c) => {
      const duena = columnaDe.get(c.col);
      return (c.confianza ?? 0) >= CONFIANZA_SUGERIDA && (!duena || duena === p);
    });
    libres.sort((a, b) => (b.confianza ?? 0) - (a.confianza ?? 0));
    return libres[0]?.col ?? "";
  };
  const unidades: Unidad[] = [];
  for (const p of ordenadas) {
    if (absorbidas.has(p)) continue;
    // Sin el mapa de adoptadas: quién va dentro de quién lo decide este modelo, por identidad.
    const arquetipo = arquetipoOf(p);
    if (aportaDe.has(p)) {
      unidades.push({ id: p.parent, clase: "pareja", principal: p, arquetipo, aporta: aportaDe.get(p) ?? null, columnaTexto: columnaEmparejada(p), textoPropuesto: "" });
    } else {
      unidades.push({ id: p.parent, clase: "suelta", principal: p, arquetipo, aporta: null, columnaTexto: "", textoPropuesto: textoPropuesto(p) });
    }
  }
  return unidades;
}

/** Las preguntas de la unidad: la principal y, en una pareja, la que aporta las respuestas. */
export function preguntasDeUnidad(u: Unidad): PreguntaAbierta[] {
  return u.clase === "pareja" && u.aporta ? [u.principal, u.aporta] : [u.principal];
}

function sinDecidir(p: PreguntaAbierta): boolean {
  return Boolean(presentarDecision(decisionDePregunta(p))?.abierta);
}

/**
 * Lo que se codifica: una pareja o una pregunta abierta (de texto o numérica). Una cerrada suelta, del
 * tipo que sea, queda fuera aunque el motor le cuente respuestas (las de una múltiple son cadenas de
 * códigos, no texto): solo sirve como destino para emparejar y aparece en "Todas".
 */
export function tieneTexto(u: Unidad): boolean {
  return u.clase === "pareja" || !esCerrada(u.principal);
}

/**
 * El filtro con el que se muestra la lista. Se abre en "Con texto"; si la base no tiene ninguna unidad
 * con texto, eso sería un vacío, y se muestra "Todas".
 */
export function filtroVigente(filtro: FiltroPreguntas, conteos: ConteosDeFiltro): FiltroPreguntas {
  return filtro === "con-texto" && conteos["con-texto"] === 0 && conteos.todas > 0 ? "todas" : filtro;
}

/**
 * La pregunta de la que salen las respuestas que se codifican, que es de donde se toman las cifras, los
 * ejemplos y lo que falta. Importa porque el motor, en la fila de una cerrada emparejada (múltiple, o
 * única que codifica la pregunta original), cuenta `n_respuestas`, `n_unicas` y `preview` sobre la columna
 * de la CERRADA, que trae códigos; el texto lo cuenta en la fila de la pregunta abierta.
 *
 * - Suelta: ella misma si es abierta; una cerrada no tiene texto.
 * - Pareja: la pregunta que aporta, si es abierta. Si la columna emparejada no es de ninguna pregunta de
 *   la lista, vale la principal solo cuando el motor le leyó justo esa columna.
 */
export function fuenteDeRespuestas(u: Unidad): PreguntaAbierta | null {
  if (u.clase === "suelta") return esCerrada(u.principal) ? null : u.principal;
  if (u.aporta) return esCerrada(u.aporta) ? null : u.aporta;
  return u.principal.col_efectiva === u.columnaTexto ? u.principal : null;
}

/** Ejemplos del texto que se va a codificar. Sin una pregunta abierta que los aporte no hay ejemplos. */
export function ejemplosDeUnidad(u: Unidad, maximo = 5): string[] {
  return (fuenteDeRespuestas(u)?.preview ?? []).filter((texto) => texto.trim() !== "").slice(0, maximo);
}

/**
 * Lo que le falta a la pregunta `abierta` de la unidad, en respuestas únicas. En la principal de una
 * pareja las únicas son las del texto (las mismas que usa el motor para decidir el estado), no las de la
 * fila de la cerrada; si no se sabe cuáles son, no se da cifra.
 */
function restanteDeUnidad(u: Unidad, abierta: PreguntaAbierta): string | null {
  if (u.clase !== "pareja" || abierta !== u.principal) return restanteDeDecision(abierta);
  const fuente = fuenteDeRespuestas(u);
  const decision = decisionDePregunta(abierta);
  if (!fuente || (decision !== "pendiente" && decision !== "pendiente_parcial")) return null;
  const faltan = Math.trunc(fuente.n_unicas ?? 0) - Math.trunc(abierta.n_codificadas ?? 0);
  if (!Number.isFinite(faltan) || faltan <= 0) return null;
  return decision === "pendiente" ? `${faltan} por agrupar` : `${faltan} sin asignar`;
}

/** Una pareja de opción única a la que todavía no se le dijo qué variable recibe los códigos. */
export function faltaModo(u: Unidad): boolean {
  return u.clase === "pareja" && u.principal.tipo === "select_one" && u.principal.modo_so === "";
}

/** Cómo se dibuja la unidad: dos bloques enlazados, un bloque a todo el ancho o un bloque en su lado. */
export function formaDeUnidad(u: Unidad): "pareja" | "abierta" | "cerrada" {
  if (u.clase === "pareja") return "pareja";
  return esCerrada(u.principal) ? "cerrada" : "abierta";
}

/**
 * Si la unidad entra en un filtro. Vale para la lista y para el conteo del filtro, que así cuenta
 * exactamente las filas que se ven al elegirlo.
 */
export function unidadEnFiltro(u: Unidad, filtro: FiltroPreguntas): boolean {
  if (filtro === "con-texto") return tieneTexto(u);
  if (filtro === "por-decidir") return estaPorDecidir(u);
  if (filtro === "cerradas-otro") return esCerradaConOtro(u);
  return true;
}

/**
 * Por decidir (prototipo): una unidad con texto sobre la que no se decidió nada, ni incluirla ni registrar
 * que no se codifica; o una incluida a la que le falta declarar algo (modo, opción "Otros", configuración).
 */
export function estaPorDecidir(u: Unidad): boolean {
  if (!tieneTexto(u) || u.arquetipo === "no-aplica") return false;
  const preguntas = preguntasDeUnidad(u);
  if (preguntas.some((p) => decisionDePregunta(p) === "no_categorizar")) return false;
  const incluida = preguntas.some((p) => p.marcada || p.marcada_auto);
  if (!incluida) return true;
  const abierta = preguntas.find(sinDecidir);
  return Boolean(abierta && rotuloDeAbierta(u, abierta) === "Por decidir");
}

/** Una opción que es solo "Otro" ("Otros", "Otra:", "Other"), sin contenido propio. */
const ROTULO_SOLO_OTRO = /^(otro|otra|otros|otras|other|others)(\s*[(/]\s*(a|as|o|os)\s*\)?)?[\s,.:;()\-]*$/;
/** Un marcador de que se pide especificar: "especifique", "specify", "detallar", "¿cuál?", "indique", "describe". */
const MARCADOR_DE_ESPECIFICAR = /especifi|specify|detall|\bcual\b|\bindi(que|quen|car|ca)\b|\bmencion(e|en|ar)\b|\bprecis(e|en|ar)\b|describ/;

/** El rótulo nombra un otro. */
const NOMBRA_OTRO = /\b(other|others|otro|otra|otros|otras)\b/;

/**
 * Si el rótulo de una opción es el de un "Otro": "Otro" a secas ("Otro(a)", "Otros/as") o que nombra un otro y pide
 * especificar ("Otros (detallar)", "Otro, especifique"). "Otro pariente", "Encuestado u otro miembro del hogar",
 * "¿Cuál?" o "Sí, especificar" no cuentan. Es la misma regla que `.codif_rotulo_es_otro`. La canónica la publica el motor (`es_otros_por_rotulo`, api/R/codificacion_opcion_otro.R);
 * esta queda para un motor anterior que no la trae.
 */
export function rotuloEsOtro(rotulo: string): boolean {
  const r = textoPlano(rotulo).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  return ROTULO_SOLO_OTRO.test(r) || (MARCADOR_DE_ESPECIFICAR.test(r) && NOMBRA_OTRO.test(r));
}

/**
 * Si una cerrada tiene una opción "Otro" por su rótulo, con la marca del motor (`es_otros_por_rotulo`): las
 * múltiples en `opciones_sm` y, desde A4, las de opción única en `opciones_so`. El motor también marca como
 * sugeridos los códigos 70, 95, 98 y 99, que en muchos formularios son "No sabe" o "No responde": aquí cuenta solo
 * el rótulo.
 */
export function tieneOpcionOtro(p: PreguntaAbierta): boolean {
  // Un motor anterior no trae la marca: se lee como antes, sugerida por el motor y con rótulo de "Otro".
  return (p.opciones_sm ?? []).some((o) => o.es_otros_por_rotulo ?? (o.es_otros_sugerido && rotuloEsOtro(o.label)))
    || (p.opciones_so ?? []).some((o) => o.es_otros_por_rotulo);
}

/**
 * "Cerradas con Otro" (prototipo): una cerrada que ya tiene su texto de "Otro" emparejado, una múltiple con una
 * opción "Otro" por su rótulo, o una suelta con un texto que el motor le propone por su nombre y que no es de
 * otra pregunta (`textoPropuesto`). Esto último es lo único que se sabe de una de opción única, que no trae
 * sus opciones. Un candidato que solo comparte la sección (confianza 0.3) no cuenta.
 */
export function esCerradaConOtro(u: Unidad): boolean {
  const p = u.principal;
  if (!esCerrada(p)) return false;
  return u.clase === "pareja" || tieneOpcionOtro(p) || (u.clase === "suelta" && u.textoPropuesto !== "");
}

export function contarFiltros(unidades: readonly Unidad[]): ConteosDeFiltro {
  const cuenta = (filtro: FiltroPreguntas) => unidades.filter((u) => unidadEnFiltro(u, filtro)).length;
  return {
    "con-texto": cuenta("con-texto"),
    "por-decidir": cuenta("por-decidir"),
    "cerradas-otro": cuenta("cerradas-otro"),
    todas: unidades.length,
  };
}

export function unidadCoincide(u: Unidad, consulta: string): boolean {
  const q = paraBuscar(consulta);
  if (!q) return true;
  if (paraBuscar(u.columnaTexto).includes(q)) return true;
  return preguntasDeUnidad(u).some(
    (p) =>
      paraBuscar(p.parent).includes(q) ||
      paraBuscar(p.parent_label).includes(q) ||
      paraBuscar(textoPlano(p.section_label)).includes(q),
  );
}

/** Las unidades visibles, agrupadas por sección del formulario en el orden en que aparecen. */
export function seccionesVisibles(unidades: readonly Unidad[], filtro: FiltroPreguntas, consulta: string): SeccionDeUnidades[] {
  const secciones = new Map<string, SeccionDeUnidades>();
  for (const u of unidades) {
    if (!unidadEnFiltro(u, filtro) || !unidadCoincide(u, consulta)) continue;
    const id = u.principal.section || "(sin sección)";
    // Un rótulo con un marcador del formulario sin reemplazar (`${sede_ppl}`) se corta antes del marcador.
    const rotulo = rotuloSinMarcador(textoPlano(u.principal.section_label)) || u.principal.section || "Sin sección";
    const seccion = secciones.get(id) ?? { id, rotulo, unidades: [] };
    seccion.unidades.push(u);
    secciones.set(id, seccion);
  }
  return [...secciones.values()];
}

// ---------- Estado de la unidad ----------

export type ClaveDeEstado =
  | "por-decidir"
  | "sin-decidir"
  | "en-curso"
  | "codificada"
  | "no-se-codifica"
  | "sin-respuestas"
  | "emparejada"
  | "sin-emparejar"
  | "desactivada";

export type EstadoDeUnidad = {
  clave: ClaveDeEstado;
  rotulo: string;
  tono: ChromeStatusTone;
  /** Lo que acompaña al chip: cuánto falta o el motivo registrado. */
  nota: string | null;
  /** Para el `title` del chip. */
  detalle: string;
};

/** Una pareja en la que recibe una de opción múltiple, todavía sin decir cuál de sus opciones es "Otros". */
export function faltaOpcionOtros(u: Unidad): boolean {
  return u.clase === "pareja" && u.principal.tipo === "select_multiple" && columnaOtros(u.principal) === "";
}

/**
 * El rótulo de una fila con trabajo abierto. Si lo que falta es una declaración (el modo de una pareja de
 * opción única, la opción "Otros" de una múltiple, o la configuración que pide el motor), todavía no hay
 * nada que codificar y la fila dice "Por decidir", como el filtro que la cuenta; si está declarada y le quedan respuestas sin código,
 * dice "Por codificar".
 */
export function rotuloDeAbierta(u: Unidad, abierta: PreguntaAbierta): "Por decidir" | "Por codificar" {
  const faltaDeclarar = decisionDePregunta(abierta) === "requiere_config" || faltaModo(u) || faltaOpcionOtros(u);
  return faltaDeclarar ? "Por decidir" : "Por codificar";
}

/**
 * El estado que muestra la fila. Usa las mismas reglas que los filtros: una fila con "Por decidir" o "Por codificar"
 * es una de las que cuenta ese filtro ("Pendientes"), y lo mismo con "Codificada" y con la pareja.
 */
export function estadoDeUnidad(u: Unidad, avance?: AvanceDeCodificacion | null): EstadoDeUnidad | null {
  if (u.arquetipo === "no-aplica") {
    return { clave: "desactivada", rotulo: "Desactivada", tono: "neutral", nota: null, detalle: "No entra a codificación." };
  }
  const preguntas = preguntasDeUnidad(u);
  const abierta = preguntas.find(sinDecidir);
  // Lo que falta declarar (modo, opción "Otros", configuración) va antes que el avance: no hay qué codificar.
  if (abierta && rotuloDeAbierta(u, abierta) === "Por decidir") {
    const presentacion = presentarDecision(decisionDePregunta(abierta));
    return { clave: "por-decidir", rotulo: "Por decidir", tono: "warn", nota: presentacion?.etiqueta ?? null, detalle: presentacion?.detalle ?? "" };
  }
  const descartada = preguntas.find((p) => decisionDePregunta(p) === "no_categorizar");
  if (descartada) {
    const motivo = descartada.no_categorizar?.motivo?.trim() || null;
    return {
      clave: "no-se-codifica",
      rotulo: "No se codifica",
      tono: "neutral",
      nota: motivo,
      detalle: motivo ? `Motivo: ${motivo}` : "Decisión registrada.",
    };
  }
  // Con el avance leído de las respuestas que la base trae hoy, el estado sale de ahí (avanceDeCodificacion.ts):
  // las claves guardadas que la base ya no trae no hacen "Codificada" a una pregunta.
  if (avance && avance.casos > 0) {
    const faltan = avance.casos - avance.casosConCodigo;
    const estado = estadoDeAvance(avance);
    if (estado === "codificada") return { clave: "codificada", rotulo: "Codificada", tono: "success", nota: null, detalle: "Todas sus respuestas tienen código." };
    const nota = `${formatoConteoDe(faltan, "respuesta", "respuestas")} sin código`;
    if (estado === "en-curso") return { clave: "en-curso", rotulo: "En curso", tono: "info", nota, detalle: "" };
    return { clave: "sin-decidir", rotulo: "Por codificar", tono: "warn", nota, detalle: "" };
  }
  if (abierta) {
    const presentacion = presentarDecision(decisionDePregunta(abierta));
    return {
      clave: "sin-decidir",
      rotulo: rotuloDeAbierta(u, abierta),
      tono: "warn",
      nota: restanteDeUnidad(u, abierta) ?? presentacion?.etiqueta ?? null,
      detalle: presentacion?.detalle ?? "",
    };
  }
  if (preguntas.some((p) => p.status === "completo")) {
    return { clave: "codificada", rotulo: "Codificada", tono: "success", nota: null, detalle: "Todas sus respuestas tienen código." };
  }
  if (preguntas.some((p) => decisionDePregunta(p) === "sin_material")) {
    return { clave: "sin-respuestas", rotulo: "Sin respuestas", tono: "neutral", nota: null, detalle: "No hay texto que codificar." };
  }
  if (u.clase === "pareja") {
    return { clave: "emparejada", rotulo: "Emparejada", tono: "neutral", nota: null, detalle: "Tiene su texto enlazado." };
  }
  // Nadie decidió nada sobre una unidad con texto: la fila lo dice con el nombre del filtro que la cuenta.
  if (estaPorDecidir(u)) {
    return { clave: "por-decidir", rotulo: "Por decidir", tono: "warn", nota: null, detalle: "Falta decidir si se codifica." };
  }
  if (u.clase === "suelta" && esCerradaConOtro(u)) {
    return { clave: "sin-emparejar", rotulo: "Sin emparejar", tono: "neutral", nota: null, detalle: 'Tiene "Otro" y ningún texto emparejado.' };
  }
  return null;
}

/** "426 respuestas, 425 distintas" del texto que se codifica, o nada si la unidad no tiene de dónde contarlo. */
export function cifrasDeUnidad(u: Unidad): string | null {
  const fuente = fuenteDeRespuestas(u);
  if (!fuente || !(fuente.n_respuestas > 0)) return null;
  return `${formatoConteoDe(fuente.n_respuestas, "respuesta")}, ${formatoConteoDe(fuente.n_unicas, "distinta")}`;
}

/**
 * ADR 0157: la unidad de una pregunta de un grupo que se repite, "Grupo que se repite: 868 registros de 617
 * encuestados". Sus cifras cuentan registros, no encuestados. Nada si la pregunta no es de un grupo así.
 */
export function unidadDeTabla(u: Unidad): string | null {
  const tabla = (fuenteDeRespuestas(u) ?? u.principal).tabla;
  if (!tabla) return null;
  const registros = formatoConteoDe(tabla.n_registros, "registro");
  const encuestados = tabla.n_encuestados != null ? ` de ${formatoConteoDe(tabla.n_encuestados, "encuestado")}` : "";
  return `Grupo que se repite: ${registros}${encuestados}`;
}

// ---------- Tipo de pregunta ----------

export function tipoDeFicha(tipo: string): TipoDePregunta {
  if (tipo === "select_one") return "unica";
  if (tipo === "select_multiple") return "multiple";
  if (tipo === "integer") return "numerica";
  return "texto";
}

/** Etiqueta corta y sin marcado, para el fantasma del arrastre. */
export function etiquetaCorta(etiqueta: string, maximo = 72): string {
  const limpia = textoPlano(etiqueta);
  return limpia.length > maximo ? `${limpia.slice(0, maximo - 1).trimEnd()}…` : limpia;
}

// ---------- Emparejar ----------

/** Una suelta se puede levantar y recibe a otra, salvo que esté desactivada. */
export function admiteEmparejar(u: Unidad): boolean {
  return u.clase === "suelta" && u.arquetipo !== "no-aplica";
}

export type DestinoDeArrastre = "directo" | "con-dialogo";

/**
 * Qué pasa al soltar `origen` sobre `destino`. Un texto sobre una cerrada sin pareja se une de
 * inmediato; cualquier otra combinación de dos sueltas pide decidir cuál aporta el texto. Entre
 * unidades que no admiten emparejar no pasa nada.
 */
export function destinoDeArrastre(origen: Unidad, destino: Unidad): DestinoDeArrastre | null {
  if (origen.id === destino.id) return null;
  if (!admiteEmparejar(origen) || !admiteEmparejar(destino)) return null;
  if (origen.principal.tipo === "text" && esCerrada(destino.principal)) return "directo";
  return "con-dialogo";
}

/** Con qué se elige la otra pregunta sin arrastrar: una cerrada busca su columna de texto; el resto, otra pregunta. */
export function selectorDeEmparejar(u: Unidad): "columna" | "pregunta" | null {
  if (!admiteEmparejar(u)) return null;
  return esCerrada(u.principal) ? "columna" : "pregunta";
}

/**
 * Si la unidad lleva el interruptor de incluir en codificación. Una pareja entra siempre; una pregunta
 * de texto o numérica suelta se incluye a mano; una cerrada sin texto no tiene qué codificar.
 */
export function admiteIncluir(u: Unidad): boolean {
  if (u.principal.marcada_auto) return true;
  if (u.arquetipo === "no-aplica" || u.arquetipo === "config-so") return false;
  return u.clase === "pareja" || !esCerrada(u.principal);
}

// ---------- Modo de una pareja de opción única ----------

export function defaultModoSoForQuickAdopt(tipo: string): ModoSo | undefined {
  return tipo === "select_one" ? "padre" : undefined;
}

export function modoSoOptionsForDisplay(parent: string, childCol: string): Array<{ value: ModoSo; label: string; title: string }> {
  return [
    {
      value: "padre",
      label: "Codificar pregunta original",
      title: `Crear ${parent}_recod con opciones originales y categorías provenientes de ${childCol}`,
    },
    {
      value: "hijo",
      label: "Codificar texto aparte",
      title: `Crear ${childCol}_recod como texto aparte`,
    },
  ];
}

/**
 * Qué le toca a cada pregunta de una pareja. En una de opción única lo dice el modo; en las demás, cuál
 * recibe los códigos y cuál aporta las respuestas.
 */
export function papelesDePareja(principal: PreguntaAbierta): { recibe: string; aporta: string } {
  if (principal.tipo === "select_one" && principal.modo_so === "padre") return { recibe: "Se recodifica con sus opciones", aporta: "Aporta categorías nuevas" };
  if (principal.tipo === "select_one" && principal.modo_so === "hijo") return { recibe: "Queda como está", aporta: "Se codifica como texto aparte" };
  return { recibe: "Recibe los códigos", aporta: "Aporta las respuestas" };
}

/** Si la pareja admite cambiar su columna de texto con el selector de columna: solo cuando recibe una cerrada. */
export function admiteCambiarTexto(u: Unidad): boolean {
  return u.clase === "pareja" && esCerrada(u.principal);
}

/**
 * Cuál de las dos recibe los códigos por defecto al emparejar `origen` con `destino`. Si exactamente
 * una es cerrada, recibe la cerrada, se arrastre en el sentido que se arrastre; si no, la de destino.
 */
export function recibePorDefecto(origen: PreguntaAbierta, destino: PreguntaAbierta): "origen" | "destino" {
  return esCerrada(origen) && !esCerrada(destino) ? "origen" : "destino";
}

// ---------- Avance, tipo que sale y cifras de la pestaña ----------


/**
 * El tipo de la columna que sale de codificar la unidad (plan 5.3, "Única o múltiple"), con lo que la lista
 * sabe: una pareja lo hereda de su pregunta cerrada; una abierta sin códigos tiene el "Tipo por definir". Una
 * abierta con códigos devuelve `null`: puede ser única o múltiple según sus casos con más de un código, y
 * eso no viene en la lista de preguntas (lo dice Codificar al abrirla).
 */
export function resultanteDeUnidad(u: Unidad): { tipo: TipoDePregunta | null; rotulo: string; leyenda: string } | null {
  if (!tieneTexto(u) || u.arquetipo === "no-aplica") return null;
  if (preguntasDeUnidad(u).some((p) => decisionDePregunta(p) === "no_categorizar")) return { tipo: null, rotulo: "No se codifica", leyenda: "" };
  if (u.clase === "pareja") {
    const tipo = u.principal.tipo === "select_multiple" ? "multiple" : u.principal.tipo === "select_one" ? "unica" : null;
    if (tipo) return { tipo, rotulo: tipo === "multiple" ? "Múltiple" : "Única", leyenda: `Igual que ${u.principal.parent}` };
  }
  if (u.principal.tipo === "integer") return { tipo: "unica", rotulo: "Única", leyenda: "Un código por rango" };
  if ((u.principal.n_codificadas ?? 0) > 0) return null;
  return { tipo: null, rotulo: "Tipo por definir", leyenda: "Se define al codificar" };
}

/**
 * Las cifras de la cabecera de Preguntas (plan 5.3: "Tres cifras: por camino"): de las unidades con
 * texto, cuántas se codifican (incluidas) y cuántas no (con la decisión registrada); las demás están por
 * decidir, que es el estado de la pestaña. El tercer camino del prototipo, "Ya viene codificada" (D14), no existe todavía en el motor.
 */
export function cifrasDePreguntas(unidades: readonly Unidad[]): { conTexto: number; seCodifican: number; noSeCodifican: number; porDecidir: number } {
  const conTexto = unidades.filter((u) => tieneTexto(u) && u.arquetipo !== "no-aplica");
  const descartada = (u: Unidad) => preguntasDeUnidad(u).some((p) => decisionDePregunta(p) === "no_categorizar");
  const noSeCodifican = conTexto.filter(descartada).length;
  const seCodifican = conTexto.filter((u) => preguntasDeUnidad(u).some((p) => p.marcada || p.marcada_auto) && !descartada(u)).length;
  return { conTexto: conTexto.length, seCodifican, noSeCodifican, porDecidir: conTexto.filter(estaPorDecidir).length };
}

// ---------- Segunda pasada: selección al entrar, identificadores y sugeridas ----------

/**
 * La unidad que va al inspector. Sin selección, o si la elegida ya no existe, la primera por decidir de las
 * que se ven y, sin ninguna por decidir, la primera que se ve; sin filas, ninguna (el inspector muestra su
 * vacío). Si la elegida existe pero no se ve, se reemplaza solo cuando cambió la vista (filtro o búsqueda):
 * así una selección recién hecha (la pareja que se acaba de unir) no se pierde mientras la lista se relee.
 */
export function seleccionInicial(
  todas: readonly Unidad[],
  visibles: readonly Unidad[],
  actual: string | null,
  cambioLaVista = false,
): string | null {
  const seVe = actual !== null && visibles.some((u) => u.id === actual);
  const existe = actual !== null && todas.some((u) => u.id === actual);
  if (seVe || (existe && !cambioLaVista)) return actual;
  return (visibles.find(estaPorDecidir) ?? visibles[0])?.id ?? null;
}

/** Con menos respuestas que esto, que todas sean distintas no dice nada. */
export const MINIMO_PARA_IDENTIFICADOR = 20;
/** Forma de un identificador: cada ejemplo es corto y de pocas palabras ("CGU-26-6935648", "Ana Pérez"). */
const LARGO_DE_IDENTIFICADOR = 30;
const PALABRAS_DE_IDENTIFICADOR = 3;

/**
 * Una pregunta de texto suelta en la que cada respuesta es distinta y cada una es corta (un código, un
 * nombre) no se agrupa en categorías. Se señala para decidir que no se codifica. No vale para el texto de un
 * "Otro" (de una pareja o huérfano): ahí que todas sean distintas es lo normal en opiniones y se codifica.
 */
export function pareceIdentificador(u: Unidad): boolean {
  if (u.clase !== "suelta" || u.arquetipo !== "solitaria") return false;
  if (preguntasDeUnidad(u).some((p) => decisionDePregunta(p) === "no_categorizar" || p.status === "completo")) return false;
  const fuente = fuenteDeRespuestas(u);
  if (!fuente) return false;
  const n = Math.trunc(fuente.n_respuestas ?? 0);
  if (n < MINIMO_PARA_IDENTIFICADOR || Math.trunc(fuente.n_unicas ?? 0) !== n) return false;
  const ejemplos = ejemplosDeUnidad(u);
  return ejemplos.length > 0 && ejemplos.every((e) => e.trim().length <= LARGO_DE_IDENTIFICADOR && e.trim().split(/\s+/).length <= PALABRAS_DE_IDENTIFICADOR);
}

export type SeccionDeCandidatas = { id: string; rotulo: string; preguntas: PreguntaAbierta[] };

/**
 * Desde qué confianza un candidato del motor es una sugerencia (`.candidatos_texto_for`). El motor da 1 al
 * texto que se llama como la cerrada más uno de los sufijos otro, otros, other (Kobo), especifique, especificar,
 * specify, detail, desc o descripcion; 0.6 al que empieza con su nombre, y 0.3 a cualquier texto de la misma
 * sección. Ese último no distingue nada (todas las cerradas de la sección lo proponen) y queda fuera.
 */
export const CONFIANZA_SUGERIDA = 0.6;

/**
 * Las preguntas con las que puede ir `origen`, en dos grupos. Arriba, las sugeridas: las cerradas que el
 * motor propone para ese texto por su nombre (`candidatos_texto` desde `CONFIANZA_SUGERIDA`, de más a menos
 * confianza) y las cerradas con opción
 * "Otro" de la misma sección. Debajo, el resto, por sección y en el orden del formulario.
 */
export function agruparCandidatas(
  origen: PreguntaAbierta,
  candidatas: readonly PreguntaAbierta[],
): { sugeridas: PreguntaAbierta[]; secciones: SeccionDeCandidatas[] } {
  const columnas = new Set([origen.parent, origen.col_efectiva, origen.parent_col].filter(Boolean));
  const confianza = (p: PreguntaAbierta): number =>
    esCerrada(p) ? Math.max(-1, ...(p.candidatos_texto ?? []).filter((c) => columnas.has(c.col)).map((c) => c.confianza ?? 0)) : -1;
  const propuestas = candidatas
    .filter((p) => confianza(p) >= CONFIANZA_SUGERIDA)
    .sort((a, b) => confianza(b) - confianza(a));
  const vecinas = candidatas.filter(
    (p) => !propuestas.includes(p) && esCerrada(p) && tieneOpcionOtro(p) && (p.section || "") === (origen.section || ""),
  );
  const sugeridas = [...propuestas, ...vecinas];
  const secciones = new Map<string, SeccionDeCandidatas>();
  for (const p of candidatas) {
    if (sugeridas.includes(p)) continue;
    const id = p.section || "(sin sección)";
    const rotulo = rotuloSinMarcador(textoPlano(p.section_label)) || p.section || "Sin sección";
    const seccion = secciones.get(id) ?? { id, rotulo, preguntas: [] };
    seccion.preguntas.push(p);
    secciones.set(id, seccion);
  }
  return { sugeridas, secciones: [...secciones.values()] };
}

/** El título del inspector (la pregunta) y, debajo, qué clase de unidad es. */
export function encabezadoDeUnidad(u: Unidad): { titulo: string; clase: string } {
  const p = u.principal;
  const titulo = sinMarcadores(textoPlano((u.aporta ?? p).parent_label)) || p.parent;
  const clase = u.clase === "pareja" ? "Pregunta emparejada" : u.arquetipo === "no-aplica" ? "Pregunta desactivada" : "Pregunta suelta";
  return { titulo, clase };
}

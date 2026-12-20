/**
 * Textos de los estados de una cifra (ADR 0151 §7; prototipo aprobado,
 * `bloques.js`: `causaSinCifra`, `causaCorta`, `leyendaEstados`).
 *
 * Una celda llega de R en uno de tres estados y aquí solo se decide qué texto
 * la acompaña. Los umbrales salen de `minimo_casos` del documento, nunca de un
 * número escrito a mano. Son textos para un lector externo: sin vocabulario del
 * motor ("oculta", "suprimida", "proteger"), sin candados y en lenguaje llano.
 *
 * Supresión complementaria (enmienda P11 y P12 del ADR): sin filtro, una
 * frecuencia o una múltiple no la llevan, así que una opción sin cifra tiene
 * menos casos que el mínimo. Con un filtro, o en un cruce, la opción sin cifra
 * puede ser la que tiene pocos casos o la que permitiría deducirla; el texto
 * dice las dos cosas sin afirmar cuál es.
 *
 * Archivo puro: sin React.
 */

import { formatoCasos, formatoEntero } from "../modelo/formato";
import type { ModoDeVista } from "../modelo/contratoVista";
import type { Aviso, Celda, MinimoCasos, Resultado } from "../modelo/tipos";

/** Cómo se dibuja un resultado entero. */
export type Situacion =
  /** Al menos una celda con porcentaje: barras y porcentajes. */
  | "publicable"
  /** Ninguna con porcentaje y alguna con su conteo: base insuficiente, se dibujan casos. */
  | "conteos"
  /** Nada que publicar con este filtro. */
  | "sin_cifra"
  /** El bloque no trae resultado. */
  | "vacio";

export function situacionDelResultado(r: Resultado | null): Situacion {
  if (!r) return "vacio";
  if (r.base === null || !r.celdas.length) return "sin_cifra";
  if (r.celdas.some((c) => c.estado === "publicable")) return "publicable";
  if (r.celdas.some((c) => c.estado === "base_insuficiente")) return "conteos";
  return "sin_cifra";
}

/** ¿El resultado se pidió con algún filtro? Lo dice el corte que R aplicó, no el estado del lector. */
export function conFiltro(r: Resultado | null): boolean {
  return !!r && r.corte.length > 0;
}

/** ¿Una celda sin cifra puede deberse a que permitiría deducir otra? */
function puedeProteger(r: Resultado): boolean {
  return r.corte.length > 0 || r.medida === "cruce";
}

/** Título del estado sin cifra, en el lugar de la cifra. */
export function tituloSinCifra(r: Resultado | null): string {
  if (sinCasos(r)) return "Sin casos";
  return conFiltro(r) ? "Sin cifra con este filtro" : "Sin cifra";
}

/**
 * Celda publicable sin valor: en el modo de partida (sección 11) el motor no oculta nada, y una categoría
 * del segmento sin ningún caso con el filtro llega así. No es una cifra oculta: no tiene casos.
 */
export function celdaSinCasos(c: Celda | undefined): boolean {
  return !!c && c.estado === "publicable" && c.valor === null;
}

const ESTADO_DESCONOCIDO = "Esta versión no reconoce el estado de la cifra.";

/** Causa de que un resultado entero no tenga cifra. */
export function causaDelResultado(r: Resultado | null, minimo: MinimoCasos): string {
  if (!r) return "El bloque no tiene datos.";
  if (r.celdas.some((c) => c.estado === "error")) return ESTADO_DESCONOCIDO;
  // Sección 11 (modo aviso): base 0 llega con `celdas: []` y el aviso `sin_casos`, que el pie ya dice.
  if (sinCasos(r)) return "Ningún caso cumple el filtro elegido.";
  // D7: la base de este filtro no es chica; se oculta porque, con ella, se despejaría otra categoría que sí lo es.
  if (r.avisos.some((a) => a.codigo === "estado_protege_otro")) {
    return `Se oculta para no revelar otra categoría de este filtro, que tiene menos de ${minimo.suprimir} casos.`;
  }
  if (r.base === null) {
    return conFiltro(r)
      ? `Este filtro tiene menos de ${minimo.suprimir} casos.`
      : `La pregunta tiene menos de ${minimo.suprimir} casos con respuesta.`;
  }
  return puedeProteger(r)
    ? `Las respuestas tienen menos de ${minimo.suprimir} casos o permitirían deducir una que los tiene.`
    : `Cada respuesta tiene menos de ${minimo.suprimir} casos.`;
}

/** Causa de que una celda elegida (una cifra destacada) no tenga cifra. */
export function causaDeCelda(celda: Celda | undefined, r: Resultado, minimo: MinimoCasos): string {
  if (r.base === null) return causaDelResultado(r, minimo);
  if (!celda) return "La opción elegida no figura en el resultado.";
  if (celda.estado === "error") return celda.estado_crudo === "excluida" ? `${TEXTO_AREA_EXCLUIDA}.` : ESTADO_DESCONOCIDO;
  return puedeProteger(r)
    ? `Una respuesta tiene menos de ${minimo.suprimir} casos y no se publican cifras que permitan deducirla.`
    : `Esta respuesta tiene menos de ${minimo.suprimir} casos.`;
}

/** Texto corto dentro de la pista de una barra sin cifra. */
export function causaCortaDeFila(celda: Celda, r: Resultado, minimo: MinimoCasos): string {
  if (celdaSinCasos(celda)) return "Sin casos";
  if (celda.estado === "error") return celda.estado_crudo === "excluida" ? TEXTO_AREA_EXCLUIDA : "Sin cifra";
  return puedeProteger(r) ? "Sin cifra" : `Menos de ${minimo.suprimir} casos`;
}

/** Línea al pie del cuerpo cuando hay filas sin cifra cuyo motivo la pista no dice. */
export function leyendaDeFilasSinCifra(r: Resultado, minimo: MinimoCasos): string | null {
  const sin = [...r.celdas, ...r.grupos].filter((c) => c.estado === "suprimida" || c.estado === "error");
  if (!sin.length || !puedeProteger(r)) return null;
  return `Sin cifra: respuestas con menos de ${minimo.suprimir} casos o que permitirían deducir una que los tiene.`;
}

/** Aviso del bloque con base insuficiente, junto al título. */
export function avisoDeConteos(r: Resultado): string {
  return `${formatoCasos(r.base)}: se muestran conteos, sin porcentajes`;
}

/** Explicación de un conteo en una cifra destacada. */
export function notaDeConteo(minimo: MinimoCasos): string {
  return `Conteo, sin porcentaje: menos de ${minimo.insuficiente} casos`;
}

/**
 * Base al pie: "Base: 1,283 casos", con su denominador cuando es una pregunta de varias opciones. Un cruce de una
 * pregunta de varias opciones tiene `medida` "cruce": lo dice la marca del resultado (`proporciones_suman_uno` falso).
 */
export function textoDeBase(r: Resultado | null): string {
  if (!r || r.base === null || sinCasos(r)) return "";
  const sufijo = r.medida === "multiple" || r.proporciones_suman_uno === false ? " que marcaron alguna opción" : "";
  return `Base: ${formatoCasos(r.base)}${sufijo}`;
}

/** "12 casos no respondieron Sexo." */
export function notaDeSinRespuesta(n: number, pregunta: string): string {
  return `${formatoCasos(n)} no ${n === 1 ? "respondió" : "respondieron"} ${pregunta}.`;
}

/**
 * Pie de un cruce: la base y, si el motor contó casos que respondieron la pregunta pero no la que parte el cruce
 * (`sin_respuesta_en_cruce`, publicable y mayor que cero), cuántos son. Sin esa nota los grupos no suman la base y
 * parece un error (prueba con DCI, 2026-12-20: base de 2,599 y grupos que suman 1,927).
 */
export function pieDelCruce(r: Resultado | null, pregunta: string): string {
  const base = textoDeBase(r);
  const s = r?.sin_respuesta_en_cruce;
  if (!base || !s || s.estado !== "publicable" || s.casos === null || s.casos <= 0) return base;
  return `${base}. ${notaDeSinRespuesta(s.casos, pregunta)}`;
}

// --- Avisos del motor de E3, redactados desde su código ----------------------------
// Los mensajes de R nombran variables por su nombre interno: aquí se escriben
// desde `codigo`, sin nombres internos y sin vocabulario del motor.

/** Nombres con que una nota al pie dice de qué pregunta y de qué base habla. Sin ellos, la nota no los nombra. */
export type NombresParaNotas = {
  /** Rótulo corto de una pregunta, o `null` si el bloque no lo tiene (el nombre interno nunca se muestra). */
  variable?: (variable: string) => string | null;
  /** Rótulo de la base del bloque, en un estudio con varias bases. */
  base?: string | null;
};

const enLista = (xs: readonly string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`);

/** Aviso que arma el bloque que compara bases: en qué bases sí se aplicó el filtro del lector (`etiquetas`). */
export const AVISO_FILTRO_SOLO_APLICA = "filtro_solo_aplica";

/**
 * Un filtro que no existe en la base del bloque (contrato E3, 15.4): la cifra se calculó sin él. Una frase, con
 * el rótulo de la pregunta y de la base si se conocen; la mecánica no se explica.
 */
export function notaDeFiltroQueNoAplica(a: Aviso, nombres: NombresParaNotas = {}): string {
  const pregunta = a.filtro ? nombres.variable?.(a.filtro.variable) ?? null : null;
  const sujeto = pregunta ? `El filtro de ${pregunta}` : "El filtro";
  const destino = nombres.base?.trim() || null;
  return destino ? `${sujeto} no aplica a ${destino}.` : `${sujeto} no aplica a esta base.`;
}

/** Un área cuya columna excluyó Cruces (M4): tiene casos, pero no entra en los cruces. Ni "Sin casos" ni sin dato. */
export const TEXTO_AREA_EXCLUIDA = "Excluida de los cruces";

/** Aviso del motor (M2): una cifra con filtro cuya base no es la de los grupos de un cruce, porque Cruces excluye casos. */
export const AVISO_BASE_DE_CRUCES = "base_de_cruces_distinta";

/**
 * Las dos bases de una cifra cuando Cruces trabaja sobre menos filas (M2, `base_de_cruces_distinta`): la suya y la de
 * los grupos de un cruce, en llano ("640 casos; en los grupos de un cruce, 538"). El mensaje del motor no se muestra.
 * Vale también con otro código que traiga los dos números.
 */
export function notaDeDosBasesDelGrupo(a: Pick<Aviso, "base_analitica" | "base_cruces">): string | null {
  return typeof a.base_analitica === "number" && typeof a.base_cruces === "number" ? `${formatoCasos(a.base_analitica)}; en los grupos de un cruce, ${formatoEntero(a.base_cruces)}` : null;
}

/**
 * Nota al pie que corresponde a un aviso, o `null` si el aviso no se dice en el pie. Regla de todas las notas:
 * la forma más corta que siga siendo exacta, sin explicar la mecánica ni repetir lo que el bloque ya muestra.
 */
export function notaDeAviso(a: Aviso, nombres: NombresParaNotas = {}): string | null {
  switch (a.codigo) {
    case "filtro_no_aplica":
      return notaDeFiltroQueNoAplica(a, nombres);
    case AVISO_FILTRO_SOLO_APLICA:
      return a.etiquetas.length ? `El filtro solo aplica a ${enLista(a.etiquetas)}.` : "El filtro no aplica a estas bases.";
    case "filtro_fijo_prevalece":
      return "Su filtro fijo prevalece sobre el del lector.";
    case "agrupaciones_no_calculadas":
      return "Las opciones agrupadas se muestran por separado.";
    case "grupo_protege_opcion":
      // También cubre la decisión D del contrato: un grupo cuya suma solo admite un reparto de sus opciones ocultas.
      return "Una agrupación se oculta para no revelar una opción sin cifra.";
    case "promedio_sin_no_numericos":
      return "El promedio excluye las opciones sin código numérico.";
    case "sin_segundo_filtro": {
      // Lo escribe la app (`estado/resolverConTope.ts`) con el rótulo del filtro en `etiquetas`.
      const rotulo = a.etiquetas[0]?.trim();
      return rotulo ? `No aplica el filtro de ${rotulo}: admite hasta dos preguntas.` : "No aplica uno de los filtros: admite hasta dos preguntas.";
    }
    case "fila_sin_comparacion":
      return "Las opciones sin código propio no se comparan con el total.";
    // Sección 11 (modo aviso, por defecto): nada se oculta; una base chica se avisa.
    case "base_pequena":
      // La base ya va en "Base: N casos": aquí no se repite (contrato E3, 14.5). En un bloque que compara
      // bases, `etiquetas` nombra las bases con pocos casos.
      if (a.etiquetas.length) return `Base reducida en ${enLista(a.etiquetas)}: leer con cautela.`;
      return typeof a.umbral === "number" ? `Base reducida (menos de ${a.umbral} casos): leer con cautela.` : "Base reducida: leer con cautela.";
    case "sin_casos":
      return "Sin casos con este filtro.";
    // Brecha entre grupos (dashboard_tablero_brecha.R): un grupo con menos de `umbral` casos deja su fila sin
    // diferencia. El motor nombra los grupos en `etiquetas`; la trama de los grupos chicos la dice el propio bloque.
    case "brecha_base_pequena_grupo": {
      if (typeof a.umbral !== "number") return a.mensaje.trim() || null;
      const sujeto = a.etiquetas.length ? `${enLista(a.etiquetas)} ${a.etiquetas.length === 1 ? "tiene" : "tienen"}` : "Un grupo tiene";
      return `${sujeto} menos de ${a.umbral} casos: la diferencia no se calcula.`;
    }
    // Comparar por grupos (contrato E3, 22.1): el Total y los grupos son de dos bases. Se escriben las dos tal como
    // las publica el motor; no se resta nada.
    case "grupos_sobre_otra_base":
      return typeof a.base_total === "number" && typeof a.base_grupos === "number" ? `Total: ${formatoCasos(a.base_total)}; grupos: ${formatoEntero(a.base_grupos)}` : null;
    // Mapas (contrato E6, 12.3). Los mensajes del motor nombran variables internas: se redactan desde el código.
    case "mapa_un_filtro":
      return "El mapa aplica solo el primer filtro.";
    case "filtro_territorial_marcado":
      return "El mapa marca el área del filtro.";
    case "mapa_sin_cifra":
      return "La opción que colorea el mapa se elige en el panel.";
    case "categorias_sin_area":
    case "areas_sin_poligono":
      // La lista de categorías fuera del mapa, con su causa, la escribe el propio bloque.
      return null;
    // Cruces excluye categorías de la pregunta de los grupos (M4): sus casos salen de toda la base y su grupo queda
    // vacío. Se nombran por su rótulo; sin él, sin nombrarlas (el código no se muestra).
    case AVISO_BASE_DE_CRUCES:
      return notaDeDosBasesDelGrupo(a);
    case "columnas_excluidas":
      if (a.etiquetas.length) return `${enLista(a.etiquetas)}: ${a.etiquetas.length === 1 ? "excluida" : "excluidas"} de los cruces.`;
      return "Hay categorías excluidas de los cruces.";
    default:
      return notaDeDosBasesDelGrupo(a);
  }
}

/**
 * Avisos que llegan al lector (Vista previa, tablero publicado, lámina): solo notas de lectura (base, filtro, cautela).
 * Es una lista de permitidos: un aviso nuevo del motor, o uno de diagnóstico (`fila_sin_codigo`, `categorias_sin_area`,
 * códigos fuera de lista, áreas sin contorno, un bloque por completar), se ve solo en el editor.
 */
export const AVISOS_DE_LECTOR: ReadonlySet<string> = new Set([
  "base_pequena",
  "sin_casos",
  "filtro_no_aplica",
  AVISO_FILTRO_SOLO_APLICA,
  "filtro_fijo_prevalece",
  "sin_segundo_filtro",
  "agrupaciones_no_calculadas",
  "grupo_protege_opcion",
  "brecha_base_pequena_grupo",
  "grupos_sobre_otra_base",
  AVISO_BASE_DE_CRUCES,
  "columnas_excluidas",
  "mapa_un_filtro",
  "filtro_territorial_marcado",
]);

/** Los avisos que se dicen en cada modo: en el editor, todos; fuera de él, solo los de lectura. */
export function avisosParaElModo(avisos: readonly Aviso[], modo: ModoDeVista): readonly Aviso[] {
  return modo === "editor" ? avisos : avisos.filter((a) => AVISOS_DE_LECTOR.has(a.codigo));
}

/**
 * Notas al pie de los avisos de un resultado. Un aviso del mismo tipo se dice una sola vez: nunca una frase
 * por base, por pregunta o por opción.
 */
export function notasDeAvisos(avisos: readonly Aviso[], nombres: NombresParaNotas = {}): string[] {
  const porTipo = new Map<string, string>();
  for (const a of avisos) {
    if (porTipo.has(a.codigo)) continue;
    const nota = notaDeAviso(a, nombres);
    if (nota !== null) porTipo.set(a.codigo, nota);
  }
  return [...new Set(porTipo.values())];
}

/**
 * La base y los avisos del pie, sin decir dos veces lo mismo: con una sola base ("Base: 22 casos") y el aviso de
 * base pequeña, las dos cosas son una mención, "Base pequeña: 22 casos". Si el pie da un rango de bases o no dice
 * la base, el aviso queda como nota corta.
 */
export function baseYAvisos(pie: string | null | undefined, avisos: readonly Aviso[], nombres: NombresParaNotas = {}): string[] {
  const base = pie?.trim() ?? "";
  const pequena = avisos.some((a) => a.codigo === "base_pequena" && !a.etiquetas.length);
  const unaSola = /^Base: [\d.,\u00a0\u202f ]+casos?\b/.test(base);
  if (!(pequena && unaSola)) return [base, ...notasDeAvisos(avisos, nombres)].filter(Boolean);
  return [base.replace(/^Base: /, "Base reducida: "), ...notasDeAvisos(avisos.filter((a) => a.codigo !== "base_pequena"), nombres)];
}

/** Causa de un promedio que no se publica para no despejar una opción oculta. */
export const CAUSA_PROMEDIO_PROTEGIDO = "El promedio no se publica: con él y su base se podría calcular una opción sin cifra.";

/** ¿El resultado trae el aviso? */
export function conAviso(r: Resultado | null, codigo: string): boolean {
  return !!r && r.avisos.some((a) => a.codigo === codigo);
}

/** ¿El resultado no tiene ningún caso con su filtro? Base 0 o el aviso `sin_casos` (sección 11). */
export function sinCasos(r: Resultado | null): boolean {
  return !!r && (r.base === 0 || r.avisos.some((a) => a.codigo === "sin_casos"));
}

/**
 * Causa en llano de una cifra que el motor no parte por grupos (400 `E_TABLERO_CONSULTA` con `motivo`
 * "medida_sin_segmento", `dashboard_tablero_consulta_segmento.R`): un promedio o un conteo de casos con una pregunta que
 * parte en grupos, o un mapa de cobertura partido por otra pregunta. Sin la medida, la frase general.
 */
export function causaDeMedidaSinSegmento(detalles: { medida?: unknown; variable?: unknown }): string {
  if (detalles.medida === "media" || detalles.medida === "promedio") return "Un promedio no se parte por grupos en este bloque.";
  if (detalles.medida === "mediana") return "Una mediana no se parte por grupos en este bloque.";
  if (detalles.medida === "conteo") return "Un conteo de casos no se parte por grupos en este bloque.";
  if (detalles.medida === undefined && typeof detalles.variable === "string") return "El mapa de cobertura cuenta los casos por área y no se parte por grupos.";
  return "Esta cifra no se parte por grupos en este bloque.";
}

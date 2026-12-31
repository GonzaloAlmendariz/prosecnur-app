/**
 * Decisiones puras de Publicación (plan de construcción, etapa E8; contrato del motor, sección 13): en qué etapa va
 * el armado según el avance del job, cómo se dice el peso y el tiempo estimados, qué causa en llano tiene un fallo y
 * qué cifras muestra "Efecto en el estudio". Sin React ni red.
 *
 * El motor arma el tablero publicado en cuatro tramos y los anuncia con su mensaje
 * (`.tablero_paquete_armar` y `tablero_paquete_job_runner`): "Preparando la base" y "Base preparada",
 * "Calculando estados: i de n", "Verificando la lista de lo que puede viajar" y "Revisando datos personales",
 * "Comprimiendo". El archivo HTML único cambia la compresión por "Armando el archivo HTML" y "Revisando el archivo
 * HTML" (fases `html` y `html_revision`), que son un solo tramo: "Archivo HTML". El porcentaje no basta para ubicar el tramo (en el cálculo vuelve a empezar de 0), así que
 * se lee el mensaje; uno desconocido conserva el tramo anterior.
 */

import { pesoLegible } from "../../../../components/entregables/generacionModelo";
import { formatoConteo, formatoConteoDe } from "../../../../lib/formatoNumero";
import type { EfectoEnElEstudio, ResumenDelPaquete } from "../modelo/tipos";

export const ETAPAS_DEL_ARMADO = [
  { id: "base", rotulo: "Base del estudio" },
  { id: "cifras", rotulo: "Cifras por combinación de filtros" },
  { id: "revision", rotulo: "Revisión del contenido y de datos personales" },
  { id: "comprimir", rotulo: "Compresión" },
  // Solo con el archivo HTML único, en lugar de la compresión (contrato del HTML único, 5).
  { id: "html", rotulo: "Archivo HTML" },
  // Solo con enlace público (contrato de publicación en Cloudflare, 3.7). La comprobación final va en el resultado.
  { id: "subir", rotulo: "Subida" },
  { id: "activar", rotulo: "Activación del enlace" },
] as const;

export type EtapaDelArmado = (typeof ETAPAS_DEL_ARMADO)[number]["id"];
export type EstadoDeEtapa = "pendiente" | "en_curso" | "hecha" | "fallida" | "cancelada";
export type DestinoDelArmado = "zip" | "html" | "enlace";

const FUERA_DEL_DESTINO: Record<DestinoDelArmado, readonly EtapaDelArmado[]> = {
  zip: ["html", "subir", "activar"],
  html: ["comprimir", "subir", "activar"],
  enlace: ["html"],
};

/** Etapas que recorre el diálogo según el destino: el zip termina en la compresión y el HTML en su archivo. */
export function etapasDelDestino(destino: DestinoDelArmado = "zip"): readonly (typeof ETAPAS_DEL_ARMADO)[number][] {
  return ETAPAS_DEL_ARMADO.filter((e) => !FUERA_DEL_DESTINO[destino].includes(e.id));
}

export type AvanceDelArmado = {
  etapa: EtapaDelArmado;
  /** Avance dentro del tramo de cifras (estados) o de la subida (archivos): i de n. */
  hechos: number | null;
  total: number | null;
};

/** "312 de 1,024" con separador de miles del motor (coma) o sin él. */
function cuentaDelMensaje(m: string): [number, number] | null {
  const c = /(\d[\d,.]*)\s+de\s+(\d[\d,.]*)/.exec(m);
  if (!c) return null;
  const a = Number(c[1].replace(/[,.]/g, ""));
  const b = Number(c[2].replace(/[,.]/g, ""));
  return Number.isFinite(a) && Number.isFinite(b) ? [a, b] : null;
}

/**
 * Tramo del armado que anuncia el mensaje del motor; `null` si el mensaje no lo dice. Con enlace el motor suma
 * "Preparando los archivos para la subida", "Subida: 312 de 1,024 archivos", "Activación del enlace" y
 * "Comprobando el enlace" (`.cf_publicar_carpeta`); "Comprobando la cuenta de Cloudflare" es el arranque.
 */
export function etapaDelMensaje(mensaje: string | null | undefined): AvanceDelArmado | null {
  const m = (mensaje ?? "").toLowerCase();
  const cuenta = cuentaDelMensaje(m);
  if (/subida/.test(m)) return { etapa: "subir", hechos: cuenta ? cuenta[0] : null, total: cuenta ? cuenta[1] : null };
  if (/activaci|comprobando el enlace/.test(m)) return { etapa: "activar", hechos: null, total: null };
  // Antes que la revisión: "Revisando el archivo HTML" es del tramo del archivo, no de la revisión de lo que viaja.
  if (/archivo html/.test(m)) return { etapa: "html", hechos: null, total: null };
  if (/calculando/.test(m)) return { etapa: "cifras", hechos: cuenta ? cuenta[0] : null, total: cuenta ? cuenta[1] : null };
  if (/comprim/.test(m)) return { etapa: "comprimir", hechos: null, total: null };
  if (/verificando|datos personales|lista de lo que/.test(m)) return { etapa: "revision", hechos: null, total: null };
  if (/base/.test(m)) return { etapa: "base", hechos: null, total: null };
  return null;
}

/** Siguiente avance: el del mensaje, o el anterior si el mensaje no ubica el tramo. Nunca retrocede de tramo. */
export function siguienteAvance(previo: AvanceDelArmado | null, mensaje: string | null | undefined): AvanceDelArmado {
  const leido = etapaDelMensaje(mensaje);
  const inicial: AvanceDelArmado = { etapa: "base", hechos: null, total: null };
  if (!leido) return previo ?? inicial;
  if (previo && indiceDeEtapa(leido.etapa) < indiceDeEtapa(previo.etapa)) return previo;
  return leido;
}

const indiceDeEtapa = (e: EtapaDelArmado) => ETAPAS_DEL_ARMADO.findIndex((x) => x.id === e);

/**
 * Tramos del porcentaje total del zip: base 0 a 5, cifras 5 a 85, revisión 85 a 95, compresión 95 a 100. El HTML
 * único ocupa el tramo de la compresión (el motor anuncia su archivo en 96 % y su revisión en 98 %).
 */
const TRAMOS_ZIP: Record<EtapaDelArmado, [number, number]> = { base: [0, 5], cifras: [5, 85], revision: [85, 95], comprimir: [95, 100], html: [95, 100], subir: [100, 100], activar: [100, 100] };
/**
 * Con enlace el armado ocupa hasta el 56 % y la subida y la activación el resto, como el porcentaje del motor
 * (`.tablero_enlace_progreso_armado` escala el armado a 0 a 55 %; la subida va de 60 a 88 % y la activación desde 90).
 */
const TRAMOS_ENLACE: Record<EtapaDelArmado, [number, number]> = { base: [0, 3], cifras: [3, 47], revision: [47, 52], comprimir: [52, 56], html: [52, 56], subir: [56, 90], activar: [90, 100] };

const CON_CUENTA: readonly EtapaDelArmado[] = ["cifras", "subir"];

/** Porcentaje total del armado (0 a 100). */
export function porcentajeDelArmado(avance: AvanceDelArmado | null, terminado = false, destino: DestinoDelArmado = "zip"): number {
  if (terminado) return 100;
  if (!avance) return 0;
  const [desde, hasta] = (destino === "enlace" ? TRAMOS_ENLACE : TRAMOS_ZIP)[avance.etapa];
  if (CON_CUENTA.includes(avance.etapa) && avance.hechos !== null && avance.total) {
    return Math.round(desde + ((hasta - desde) * Math.min(avance.hechos, avance.total)) / avance.total);
  }
  return desde;
}

/** Fracción hecha de cada tramo (0 a 1), para su barra. */
export function fraccionDeEtapa(etapa: EtapaDelArmado, avance: AvanceDelArmado | null, final: "hecho" | "fallo" | "cancelado" | null): number {
  const i = indiceDeEtapa(etapa);
  const actual = avance ? indiceDeEtapa(avance.etapa) : 0;
  if (final === "hecho" || i < actual) return 1;
  if (i > actual) return 0;
  if (CON_CUENTA.includes(etapa) && avance?.hechos !== null && avance?.total) return Math.min(1, (avance.hechos ?? 0) / avance.total);
  return final ? 0.5 : 0.35;
}

/** Estado de cada tramo según el avance y cómo terminó el armado. */
export function estadoDeEtapa(etapa: EtapaDelArmado, avance: AvanceDelArmado | null, final: "hecho" | "fallo" | "cancelado" | null): EstadoDeEtapa {
  if (final === "hecho") return "hecha";
  const i = indiceDeEtapa(etapa);
  const actual = avance ? indiceDeEtapa(avance.etapa) : 0;
  if (i < actual) return "hecha";
  if (i > actual) return "pendiente";
  if (final === "fallo") return "fallida";
  if (final === "cancelado") return "cancelada";
  return "en_curso";
}

/** Detalle del tramo en curso: "12 de 20 archivos", "312 de 1,024 archivos". */
export function detalleDeEtapa(etapa: EtapaDelArmado, avance: AvanceDelArmado | null): string | null {
  if (!CON_CUENTA.includes(etapa) || avance?.etapa !== etapa || avance.hechos === null || !avance.total) return null;
  return `${formatoConteo(avance.hechos)} de ${formatoConteo(avance.total)} ${avance.total === 1 ? "archivo" : "archivos"}`;
}

/** Desde la activación el tablero puede quedar publicado: cancelar ya no deja la cuenta como estaba. */
export function sePuedeCancelar(avance: AvanceDelArmado | null): boolean {
  return avance?.etapa !== "activar";
}

// --- Peso y tiempo -------------------------------------------------------------------

/**
 * "378 KB", "1.2 MB": el peso como lo escribe el resultado del kit de entregables (`pesoLegible`), que es el que
 * muestra el archivo recién publicado. Un solo formato para la misma cifra en el resultado, en Publicados y en las
 * estimaciones (QA desde el disco, 2026-11-24: el mismo zip decía "378 KB" y "377.5 kB").
 */
export function textoDelPeso(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  return pesoLegible(bytes) ?? "0 KB";
}

/** "Menos de un minuto", "Unos 2 minutos". */
export function textoDelTiempo(segundos: number): string {
  if (!Number.isFinite(segundos) || segundos < 60) return "Menos de un minuto";
  const min = Math.round(segundos / 60);
  return min <= 1 ? "Cerca de un minuto" : `Unos ${min} minutos`;
}

/** La nota corta de la tarjeta de peso: cabe en una línea de la tarjeta también a 1024 px. */
export function textoDelArmado(segundos: number): string {
  if (!Number.isFinite(segundos) || segundos < 60) return "Se arma en 1 min o menos";
  return `Se arma en unos ${Math.round(segundos / 60)} min`;
}

/** "3 bloques", "1 bloque". */
export function plural(n: number, singular: string, varios = `${singular}s`): string {
  return formatoConteoDe(n, singular, varios);
}

// --- Combinaciones de filtros --------------------------------------------------------

/**
 * Combinaciones de filtros del tablero: cada categoría de un filtro y, si se combinan dos, cada par. Es la única
 * cifra que la pantalla llama así (Contenido, la revisión antes de publicar, el alcance y "Efecto en el estudio").
 * El motor cuenta además la vista sin filtro (`estados`, un archivo más), que aquí no es una combinación.
 */
export function combinacionesDeFiltros(resumen: Pick<ResumenDelPaquete, "estados" | "efecto">): number {
  return resumen.efecto ? resumen.efecto.grupos : Math.max(0, resumen.estados - 1);
}

/** El máximo de combinaciones de filtros: el tope del motor sin la vista sin filtro. */
const maximoDeCombinaciones = (resumen: Pick<ResumenDelPaquete, "tope">) => Math.max(0, resumen.tope - 1);

/** ¿El tablero no tiene nada que publicar? Sin páginas, o con páginas y ningún bloque. */
export function tableroSinContenido(resumen: Pick<ResumenDelPaquete, "paginas" | "bloques">): boolean {
  return !resumen.paginas || !resumen.bloques;
}

// --- Efecto en el estudio ------------------------------------------------------------

export type CifraDelEfecto = { id: string; valor: number; rotulo: string; nota: string | null; tono: "aviso" | null };

/**
 * Cifras de "Efecto en el estudio" (contrato E8, 13.7): cuántas combinaciones de filtros hay y, con la regla de
 * partida, cuántas llevan la nota de base pequeña o no tienen casos. Solo conteos, nada se publica. Con la regla
 * estricta, las tres categorías del mínimo de casos.
 */
export function cifrasDelEfecto(efecto: EfectoEnElEstudio): CifraDelEfecto[] {
  const grupos: CifraDelEfecto = { id: "grupos", valor: efecto.grupos, rotulo: efecto.grupos === 1 ? "Combinación de filtros" : "Combinaciones de filtros", nota: "Cada categoría de un filtro y, si se combinan dos, cada par", tono: null };
  if (efecto.modo === "estricta") {
    const sup = efecto.suprimir ?? 5;
    return [
      grupos,
      { id: "completas", valor: efecto.completas ?? 0, rotulo: "Con conteo y porcentaje", nota: `${efecto.umbral} casos o más`, tono: null },
      { id: "base_insuficiente", valor: efecto.base_insuficiente ?? 0, rotulo: "Solo con conteos", nota: `De ${sup} a ${efecto.umbral - 1} casos`, tono: (efecto.base_insuficiente ?? 0) > 0 ? "aviso" : null },
      { id: "sin_publicar", valor: efecto.sin_publicar ?? 0, rotulo: "Sin cifras", nota: `Menos de ${sup} casos`, tono: (efecto.sin_publicar ?? 0) > 0 ? "aviso" : null },
    ];
  }
  return [
    grupos,
    { id: "base_pequena", valor: efecto.base_pequena ?? 0, rotulo: "Combinaciones con base pequeña", nota: `La combinación tiene de 1 a ${efecto.umbral - 1} casos: sus cifras llevan la nota de base pequeña`, tono: (efecto.base_pequena ?? 0) > 0 ? "aviso" : null },
    { id: "sin_casos", valor: efecto.sin_casos ?? 0, rotulo: "Sin casos", nota: "No muestran cifras", tono: (efecto.sin_casos ?? 0) > 0 ? "aviso" : null },
  ];
}

/** La línea de la revisión previa sobre las cifras: "1 de 9 combinaciones de filtros tiene base pequeña (menos de 30 casos)". */
export function lineaDelEfecto(efecto: EfectoEnElEstudio | null): string {
  if (!efecto || efecto.grupos === 0) return "El tablero no declara filtros: cada cifra es del estudio completo.";
  const de = `de ${plural(efecto.grupos, "combinación de filtros", "combinaciones de filtros")}`;
  if (efecto.modo === "estricta") {
    const sin = efecto.sin_publicar ?? 0;
    return sin ? `${sin} ${de} no ${sin === 1 ? "muestra" : "muestran"} cifras por tener menos de ${efecto.suprimir ?? 5} casos.` : `Ninguna ${de.slice(3)} queda sin cifras.`;
  }
  const chica = efecto.base_pequena ?? 0;
  const cero = efecto.sin_casos ?? 0;
  const partes: string[] = [];
  if (chica) partes.push(`${chica} ${de} ${chica === 1 ? "tiene" : "tienen"} base pequeña (menos de ${efecto.umbral} casos) y ${chica === 1 ? "lleva" : "llevan"} la nota`);
  if (cero) partes.push(`${cero} no ${cero === 1 ? "tiene" : "tienen"} casos`);
  if (!partes.length) return `Las ${plural(efecto.grupos, "combinación de filtros", "combinaciones de filtros")} tienen ${efecto.umbral} casos o más.`;
  return `${partes.join("; ")}. Ninguna cifra se oculta.`;
}

/**
 * Lo que costaría combinar dos filtros: "Con dos serían 98 combinaciones en lugar de 15: 41 tendrían menos de 30
 * casos", y el peso de los datos con uno y con dos. `null` si ya combina dos o hay menos de dos filtros.
 */
export function lineaDeDosFiltros(resumen: Pick<ResumenDelPaquete, "con_dos_filtros" | "estados" | "efecto" | "tope" | "peso_estimado_bytes">): string | null {
  const d = resumen.con_dos_filtros;
  if (!d) return null;
  const serian = `El lector usa un filtro a la vez. Con dos serían ${formatoConteo(d.combinaciones)} combinaciones en lugar de ${formatoConteo(combinacionesDeFiltros(resumen))}`;
  if (d.pasa_tope || d.peso_estimado_bytes === null) return `${serian}, más que el máximo de ${formatoConteo(maximoDeCombinaciones(resumen))}.`;
  const chicas = d.con_base_pequena ?? 0;
  const casos = chicas ? `${formatoConteo(chicas)} ${chicas === 1 ? "tendría" : "tendrían"}` : "ninguna tendría";
  return `${serian}: ${casos} menos de ${d.umbral} casos. Los datos pesarían ${textoDelPeso(d.peso_estimado_bytes)} en lugar de ${textoDelPeso(resumen.peso_estimado_bytes)}.`;
}

// --- Fallos en llano -------------------------------------------------------------------

/** Sin página de lectura instalada: el archivo HTML único no se puede elegir (contrato del HTML único, 3.4). */
export const TEXTO_HTML_SIN_VISOR = "El archivo HTML necesita la página de lectura, que esta instalación no incluye.";
/** `E_TABLERO_HTML_VISOR`: la página de lectura instalada no se puede incrustar. */
export const TEXTO_HTML_VISOR = "La página de lectura de esta instalación no se puede incluir en un solo archivo. Publica como carpeta o zip.";

export type CausaDelFallo = {
  causa: string;
  /** Con avisos en recorridos, la lista va aparte y lleva el enlace a Recorridos. */
  conRecorridos: boolean;
};

/**
 * Causa en llano de un fallo del armado por su código (`E_*`). El tope de combinaciones dice cuántas serían con el
 * resumen previo, que trae el mismo conteo (13.6). Un código sin traducción deja la causa que escribió el motor.
 */
export function causaDelFallo(codigo: string | null, causaDelMotor: string, resumen: ResumenDelPaquete | null): CausaDelFallo {
  switch (codigo) {
    case "E_TABLERO_RECORRIDO":
      return { causa: "Un recorrido tiene escenas que apuntan a algo que ya no está en el tablero o en la base. Corrígelas en Recorridos y vuelve a publicar.", conRecorridos: true };
    case "E_TABLERO_PAQUETE_TOPE":
      return {
        causa: resumen && resumen.estados
          ? `El tablero tendría ${formatoConteo(Math.max(0, resumen.estados - 1))} combinaciones de filtros y el máximo es ${formatoConteo(maximoDeCombinaciones(resumen))}. ${resumen.filtros.cruzar_dos ? "Quita la combinación de dos filtros o declara menos filtros en Datos." : "Declara menos filtros o filtros con menos categorías en Datos."}`
          : "El tablero tendría más combinaciones de filtros que el máximo. Quita la combinación de dos filtros o declara menos filtros en Datos.",
        conRecorridos: false,
      };
    case "E_TABLERO_BASE_SIN_FIJAR":
      return { causa: "El estudio tiene varias bases y el tablero no fija la suya: publicado, sus cifras dependerían de la base activa en Analítica. Fija la base con el aviso de arriba y vuelve a publicar.", conRecorridos: false };
    case "E_TABLERO_BASE":
      return { causa: "El tablero usa una base que ya no está en el estudio. Cambia la base de esas páginas o gráficos en el Dashboard y vuelve a publicar.", conRecorridos: false };
    case "E_TABLERO_PAQUETE_PII":
      return { causa: "Un texto del tablero parece un dato personal (un correo, un teléfono o un documento de identidad). Revisa los títulos, rótulos y notas antes de publicar.", conRecorridos: false };
    case "E_TABLERO_PAQUETE_VACIO":
      return {
        causa: resumen && resumen.paginas > 0
          ? "El tablero no tiene bloques: no hay nada que publicar. Añade al menos un bloque en el Dashboard."
          : "El tablero no tiene páginas: no hay nada que publicar. Arma al menos una página en el Dashboard.",
        conRecorridos: false,
      };
    case "E_TABLERO_IMAGEN_NO_EXISTE":
      return { causa: "Una imagen del tablero ya no está en el proyecto. Vuelve a subirla o quítala del tablero.", conRecorridos: false };
    case "E_TABLERO_HTML_SIN_VISOR":
      return { causa: TEXTO_HTML_SIN_VISOR, conRecorridos: false };
    case "E_TABLERO_HTML_VISOR":
      return { causa: TEXTO_HTML_VISOR, conRecorridos: false };
    case "E_TABLERO_TERRITORIO":
      return { causa: `El territorio declarado no se puede dibujar. ${causaDelMotor}`, conRecorridos: false };
    default:
      return { causa: causaDelMotor || "No se pudo armar el tablero publicado. Reintenta.", conRecorridos: false };
  }
}

/**
 * Sin la base del tablero fijada (varias bases, contrato E3, 15.7) el motor no calcula las combinaciones ni el peso y
 * los manda en cero: la pantalla dice que faltan, nunca un cero (prueba con un estudio real, R16).
 */
export const cifrasSinBaseFijada = (resumen: Pick<ResumenDelPaquete, "bases">): boolean => resumen.bases?.sin_fijar === true;
export const VALOR_SIN_BASE_FIJADA = "Sin calcular";
export const NOTA_SIN_BASE_FIJADA = "Se calcula al fijar la base del tablero";

/** ¿El resumen previo ya dice que el armado va a fallar? Devuelve el código del fallo previsto. */
export function falloPrevisto(resumen: ResumenDelPaquete): string | null {
  if (tableroSinContenido(resumen)) return "E_TABLERO_PAQUETE_VACIO";
  // Varias bases (contrato E3, 15.7): sin base fijada o con una base que ya no está, el armado falla.
  if (resumen.bases?.sin_fijar) return "E_TABLERO_BASE_SIN_FIJAR";
  if (resumen.bases?.faltantes.length) return "E_TABLERO_BASE";
  if (resumen.pasa_tope) return "E_TABLERO_PAQUETE_TOPE";
  if (avisosDeRecorridos(resumen) > 0) return "E_TABLERO_RECORRIDO";
  return null;
}

/**
 * Cuántos avisos tienen las escenas de los recorridos. El resumen los trae en `recorridos.avisos`, aparte de la cuenta de
 * recorridos que viajan (`viaja.recorridos`); un motor anterior solo los trae como `total`, con el mismo valor. No es el
 * número de recorridos: leerlo así hacía decir "0 recorridos" a la vez que viajaban dos (S13).
 */
export function avisosDeRecorridos(resumen: Pick<ResumenDelPaquete, "recorridos">): number {
  const cuerpo = resumen.recorridos.cuerpo;
  const avisos = cuerpo && typeof cuerpo === "object" && !Array.isArray(cuerpo) ? (cuerpo as Record<string, unknown>).avisos : undefined;
  return typeof avisos === "number" && Number.isFinite(avisos) && avisos >= 0 ? avisos : resumen.recorridos.total;
}

/** La fila de los recorridos que viajan: cuántos, con cuántas escenas y, si los hay, los avisos por corregir. */
export function textoDeLosRecorridos(resumen: Pick<ResumenDelPaquete, "recorridos" | "viaja">): string {
  const { recorridos, pasos } = resumen.viaja;
  if (!recorridos) return "Sin recorridos";
  const avisos = avisosDeRecorridos(resumen);
  const base = `${plural(recorridos, "recorrido")} con ${plural(pasos, "escena")}`;
  return avisos > 0 ? `${base} y ${plural(avisos, "aviso")} por corregir` : base;
}

/** Causa de una línea de por qué no se puede publicar, para el botón apagado de la barra. */
export function causaCortaDelFallo(codigo: string, resumen: ResumenDelPaquete): string {
  switch (codigo) {
    case "E_TABLERO_PAQUETE_VACIO":
      return resumen.paginas > 0 ? "El tablero no tiene bloques" : "El tablero no tiene páginas";
    case "E_TABLERO_BASE_SIN_FIJAR":
      return "Falta fijar la base del tablero";
    case "E_TABLERO_BASE":
      return "El tablero usa una base que ya no está en el estudio";
    case "E_TABLERO_PAQUETE_TOPE":
      return "El tablero supera el máximo de combinaciones de filtros";
    case "E_TABLERO_RECORRIDO":
      return "Un recorrido tiene escenas por corregir";
    default:
      return "El tablero no se puede publicar todavía";
  }
}

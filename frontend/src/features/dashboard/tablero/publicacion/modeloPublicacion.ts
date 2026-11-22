/**
 * Decisiones puras de Publicación (plan de construcción, etapa E8; contrato del motor, sección 13): en qué etapa va
 * el armado según el avance del job, cómo se dice el peso y el tiempo estimados, qué causa en llano tiene un fallo y
 * qué cifras muestra "Efecto en el estudio". Sin React ni red.
 *
 * El motor arma el tablero publicado en cuatro tramos y los anuncia con su mensaje
 * (`.tablero_paquete_armar` y `tablero_paquete_job_runner`): "Preparando la base" y "Base preparada",
 * "Calculando estados: i de n", "Verificando la lista de lo que puede viajar" y "Revisando datos personales",
 * "Comprimiendo". El porcentaje no basta para ubicar el tramo (en el cálculo vuelve a empezar de 0), así que
 * se lee el mensaje; uno desconocido conserva el tramo anterior.
 */

import { formatoConteo, formatoConteoDe } from "../../../../lib/formatoNumero";
import type { EfectoEnElEstudio, ResumenDelPaquete } from "../modelo/tipos";

export const ETAPAS_DEL_ARMADO = [
  { id: "base", rotulo: "Base del estudio" },
  { id: "cifras", rotulo: "Cifras por combinación de filtros" },
  { id: "revision", rotulo: "Revisión de lo que viaja y de datos personales" },
  { id: "comprimir", rotulo: "Compresión" },
] as const;

export type EtapaDelArmado = (typeof ETAPAS_DEL_ARMADO)[number]["id"];
export type EstadoDeEtapa = "pendiente" | "en_curso" | "hecha" | "fallida" | "cancelada";

export type AvanceDelArmado = {
  etapa: EtapaDelArmado;
  /** Avance dentro del tramo de cifras: archivo i de n. */
  hechos: number | null;
  total: number | null;
};

/** Tramo del armado que anuncia el mensaje del motor; `null` si el mensaje no lo dice. */
export function etapaDelMensaje(mensaje: string | null | undefined): AvanceDelArmado | null {
  const m = (mensaje ?? "").toLowerCase();
  const cuenta = /(\d+)\s+de\s+(\d+)/.exec(m);
  if (/calculando/.test(m)) return { etapa: "cifras", hechos: cuenta ? Number(cuenta[1]) : null, total: cuenta ? Number(cuenta[2]) : null };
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

/** Tramos del porcentaje total: base 0 a 5, cifras 5 a 85, revisión 85 a 95, compresión 95 a 100. */
const TRAMOS: Record<EtapaDelArmado, [number, number]> = { base: [0, 5], cifras: [5, 85], revision: [85, 95], comprimir: [95, 100] };

/** Porcentaje total del armado (0 a 100). */
export function porcentajeDelArmado(avance: AvanceDelArmado | null, terminado = false): number {
  if (terminado) return 100;
  if (!avance) return 0;
  const [desde, hasta] = TRAMOS[avance.etapa];
  if (avance.etapa === "cifras" && avance.hechos !== null && avance.total) {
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
  if (etapa === "cifras" && avance?.hechos !== null && avance?.total) return Math.min(1, (avance.hechos ?? 0) / avance.total);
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

/** Detalle del tramo en curso: "12 de 20 archivos". */
export function detalleDeEtapa(etapa: EtapaDelArmado, avance: AvanceDelArmado | null): string | null {
  if (etapa !== "cifras" || avance?.etapa !== "cifras" || avance.hechos === null || !avance.total) return null;
  return `${avance.hechos} de ${avance.total} ${avance.total === 1 ? "archivo" : "archivos"}`;
}

// --- Peso y tiempo -------------------------------------------------------------------

/** "416.6 kB": un decimal y unidades del sistema internacional de la captura aprobada. */
export function textoDelPeso(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 kB";
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} kB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

/** "Menos de un minuto", "Unos 2 minutos". */
export function textoDelTiempo(segundos: number): string {
  if (!Number.isFinite(segundos) || segundos < 60) return "Menos de un minuto";
  const min = Math.round(segundos / 60);
  return min <= 1 ? "Cerca de un minuto" : `Unos ${min} minutos`;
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
    { id: "base_pequena", valor: efecto.base_pequena ?? 0, rotulo: "Con base pequeña", nota: `De 1 a ${efecto.umbral - 1} casos: sus cifras llevan la nota de base pequeña`, tono: (efecto.base_pequena ?? 0) > 0 ? "aviso" : null },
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

// --- Fallos en llano -------------------------------------------------------------------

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
      return { causa: "Un recorrido tiene láminas que apuntan a algo que ya no está en el tablero o en la base. Corrígelas en Recorridos y vuelve a publicar.", conRecorridos: true };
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
      return { causa: "El tablero usa una base que ya no está en el estudio. Cambia la base de esas páginas o gráficos en Diseño y vuelve a publicar.", conRecorridos: false };
    case "E_TABLERO_PAQUETE_PII":
      return { causa: "Un texto del tablero parece un dato personal (un correo, un teléfono o un documento de identidad). Revisa los títulos, rótulos y notas antes de publicar.", conRecorridos: false };
    case "E_TABLERO_PAQUETE_VACIO":
      return {
        causa: resumen && resumen.paginas > 0
          ? "El tablero no tiene bloques: no hay nada que publicar. Añade al menos un bloque en Diseño."
          : "El tablero no tiene páginas: no hay nada que publicar. Arma al menos una página en Diseño.",
        conRecorridos: false,
      };
    case "E_TABLERO_IMAGEN_NO_EXISTE":
      return { causa: "Una imagen del tablero ya no está en el proyecto. Vuelve a subirla o quítala del tablero.", conRecorridos: false };
    case "E_TABLERO_TERRITORIO":
      return { causa: `El territorio declarado no se puede dibujar. ${causaDelMotor}`, conRecorridos: false };
    default:
      return { causa: causaDelMotor || "No se pudo armar el tablero publicado. Reintenta.", conRecorridos: false };
  }
}

/** ¿El resumen previo ya dice que el armado va a fallar? Devuelve el código del fallo previsto. */
export function falloPrevisto(resumen: ResumenDelPaquete): string | null {
  if (tableroSinContenido(resumen)) return "E_TABLERO_PAQUETE_VACIO";
  // Varias bases (contrato E3, 15.7): sin base fijada o con una base que ya no está, el armado falla.
  if (resumen.bases?.sin_fijar) return "E_TABLERO_BASE_SIN_FIJAR";
  if (resumen.bases?.faltantes.length) return "E_TABLERO_BASE";
  if (resumen.pasa_tope) return "E_TABLERO_PAQUETE_TOPE";
  if (resumen.recorridos.total > 0) return "E_TABLERO_RECORRIDO";
  return null;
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
      return "Un recorrido tiene láminas por corregir";
    default:
      return "El tablero no se puede publicar todavía";
  }
}

/**
 * Rondas de supervisión (Control › Supervisión). Cada ronda lleva a todos los
 * sospechosos (cortas, efectivas sin envío y marcados por el analista) y
 * sortea el resto hasta un porcentaje de las efectivas nuevas (30 % por
 * defecto), por operador con mínimo 1; queda guardada y numerada. Motor:
 * `api/R/monitoreo_supervision_rondas.R` y `monitoreo_supervision_dirigida.R`.
 *
 * Bloques: `supervision_rondas` (una fila por ronda), `supervision_base`
 * (las efectivas con la ronda que las eligió), `supervision_casos` y
 * `supervision_reparto` (con su `Ronda`), `supervision_resumen`.
 */
import type { MonitoreoAcreditacionReports, MonitoreoSource } from "../../../../../api/client";
import { normalizarConteoPorMotivo, type ConteoPorMotivo, type MotivoDeSeleccion, type RondaDeSupervisionApi } from "../../../../../api/monitoreoTelefonico";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import { filasDeBloque } from "../navegacion/bloques";
import type { CasoSorteado, RepartoDeEnumerador } from "./supervisionModel";

export type FilaDeRonda = {
  numero: number;
  guardada: boolean;
  generadaEl: string;
  porcentaje: number | null;
  semilla: number | null;
  universo: number;
  corte: string;
  sorteados: number;
  agregados: number;
  casos: number;
  publicadaEn: string;
  publicadaEl: string;
  /** Última lectura de su pestaña: `leida`, `pestana_borrada`, `sin_pestana` o "" si nunca se leyó. */
  lectura: string;
  leidaEl: string;
  /** `dirigida`: sospechosos más azar. `sorteo`: guardada antes del 2026-11-17, sin buscar sospechosos. */
  seleccion: "dirigida" | "sorteo";
  porMotivo: ConteoPorMotivo;
  /** La campaña telefónica del corte (`telefonica.<id>`), o "" si la ronda no la trae. */
  campana: string;
  /** Multiactor: el público de la ronda (su Actor); "" en el telefónico y en la Ronda 1 sin guardar. */
  publico?: string;
};

/** Largo máximo de la nota de un marcado (`.MONITOREO_SUPERVISION_NOTA_MAX` en el motor). */
export const NOTA_MAXIMA = 300;

/** Porcentaje de las efectivas nuevas que la ronda llena por defecto (decisión de Gonzalo, 2026-11-17). */
export const PORCENTAJE_POR_DEFECTO = 30;

export const ROTULO_DE_MOTIVO: Record<MotivoDeSeleccion, string> = {
  corta: "Corta",
  efectiva_sin_envio: "Efectiva sin envío",
  marcado: "Marcado por el analista",
  sospecha: "Sospecha sin motivo registrado",
  aleatorio: "Al azar",
};

export function motivoDe(valor: unknown): MotivoDeSeleccion {
  const crudo = valor == null ? "" : String(valor).trim();
  return crudo === "corta" || crudo === "efectiva_sin_envio" || crudo === "marcado" || crudo === "sospecha" ? crudo : "aleatorio";
}

function conConteo(cantidad: number, uno: string, varios: string) {
  return `${formatoConteo(cantidad)} ${cantidad === 1 ? uno : varios}`;
}

/**
 * "12 por sospecha (5 cortas, 4 sin envío, 3 marcados) y 30 al azar". Los tres
 * motivos van siempre, también en cero: así se ve que se buscaron. Una ronda
 * guardada antes de la selección dirigida no buscó sospechosos y no lo dice.
 */
export function lineaDeMotivos(conteo: ConteoPorMotivo, seleccion: FilaDeRonda["seleccion"] = "dirigida", marcadosConSospecha = 0) {
  const azar = `${formatoConteo(conteo.aleatorio)} al azar`;
  if (seleccion !== "dirigida") {
    return conteo.marcado ? `${azar} y ${conConteo(conteo.marcado, "agregado", "agregados")} por el analista` : azar;
  }
  const sospecha = conteo.corta + conteo.efectiva_sin_envio + conteo.marcado + conteo.sospecha;
  const detalle = [
    conConteo(conteo.corta, "corta", "cortas"),
    `${formatoConteo(conteo.efectiva_sin_envio)} sin envío`,
    // Con marcados contados como cortos o sin envío, "0 marcados" a secas contradice al paso 2.
    `${conConteo(conteo.marcado, "marcado", "marcados")}${marcadosConSospecha ? " sin otro motivo" : ""}`,
    // Un sospechoso que perdió su motivo se nombra aparte, sólo si lo hay.
    ...(conteo.sospecha ? [`${formatoConteo(conteo.sospecha)} sin motivo registrado`] : []),
  ].join(", ");
  return `${sospecha ? formatoConteo(sospecha) : "Ninguno"} por sospecha (${detalle}) y ${azar}`;
}

/** Los marcados que ya se cuentan entre los sospechosos; vacío si no hay ninguno. */
export function notaDeMarcadosConSospecha(conSospecha: number, marcados: number): string {
  if (conSospecha <= 0) return "";
  const cola = "entre los sospechosos y se cuenta una sola vez.";
  if (marcados === 1) return `El caso marcado ya está ${cola}`;
  if (conSospecha === 1) return `1 de los ${formatoConteo(marcados)} marcados ya está ${cola}`;
  const sujeto = conSospecha === marcados ? `Los ${formatoConteo(marcados)} marcados` : `${formatoConteo(conSospecha)} de los ${formatoConteo(marcados)} marcados`;
  return `${sujeto} ya están entre los sospechosos y se cuentan una sola vez.`;
}

export type CasoDeLaBase = {
  codigo: string;
  progres: string;
  enumerador: string;
  categoria: string;
  fechaKobo: string;
  responseId: string;
  /** La ronda que ya lo eligió, o null si sigue disponible. */
  ronda: number | null;
};

function texto(valor: unknown) {
  return valor == null ? "" : String(valor).trim();
}

function numero(valor: unknown): number | null {
  const crudo = texto(valor);
  if (!crudo) return null;
  const n = Number(crudo);
  return Number.isFinite(n) ? n : null;
}

export function rondasDesdeBloques(reports: MonitoreoAcreditacionReports | null | undefined): FilaDeRonda[] {
  return filasDeBloque(reports, ["supervision_rondas"]).flatMap((fila) => {
    const n = numero(fila.Ronda);
    if (n == null) return [];
    return [{
      numero: n,
      guardada: texto(fila.Guardada) === "Sí",
      generadaEl: texto(fila["Generada el"]),
      porcentaje: numero(fila.Porcentaje),
      semilla: numero(fila.Semilla),
      universo: numero(fila.Universo) ?? 0,
      corte: texto(fila.Corte),
      sorteados: numero(fila.Sorteados) ?? 0,
      agregados: numero(fila.Agregados) ?? 0,
      casos: numero(fila.Casos) ?? 0,
      publicadaEn: texto(fila["Publicada en"]),
      publicadaEl: texto(fila["Publicada el"]),
      lectura: texto(fila.Lectura),
      leidaEl: texto(fila["Leída el"]),
      campana: texto(fila["Campaña"]),
      publico: texto(fila["Público"]),
      seleccion: texto(fila["Selección"]) === "dirigida" ? "dirigida" as const : "sorteo" as const,
      porMotivo: normalizarConteoPorMotivo({
        corta: fila.Cortas, efectiva_sin_envio: fila["Sin envío"], marcado: fila.Marcados, sospecha: fila["Sospecha sin motivo"],
        // Un corte anterior a estas columnas: lo sorteado es el azar y lo agregado, lo marcado.
        aleatorio: fila["Al azar"] ?? fila.Sorteados,
        ...(fila.Marcados == null ? { marcado: fila.Agregados } : {}),
      }),
    }];
  }).sort((a, b) => a.numero - b.numero);
}

/** Las rondas que devuelve la API tras generar o publicar, con la forma del bloque. */
export function rondasDesdeApi(rondas: readonly RondaDeSupervisionApi[]): FilaDeRonda[] {
  return rondas.map((ronda) => {
    const origen = ronda.casos.map((caso) => texto(caso.Origen));
    return {
      numero: ronda.numero,
      guardada: true,
      generadaEl: ronda.generada_el,
      porcentaje: ronda.porcentaje,
      semilla: ronda.semilla,
      universo: ronda.universo,
      corte: ronda.corte,
      sorteados: origen.filter((o) => o === "sorteo").length,
      agregados: origen.filter((o) => o === "analista").length,
      casos: ronda.casos.length,
      publicadaEn: ronda.publicada?.pestana ?? "",
      publicadaEl: ronda.publicada?.en ?? "",
      lectura: ronda.resultados?.estado ?? "",
      leidaEl: ronda.resultados?.leido_el ?? "",
      seleccion: ronda.seleccion,
      porMotivo: ronda.porMotivo,
      campana: ronda.corte_campana,
      publico: ronda.publico,
    };
  });
}

/** Los casos de una ronda recién devuelta por la API, con la forma de `supervision_casos`. */
export function casosDeRondaApi(ronda: RondaDeSupervisionApi): CasoSorteado[] {
  return ronda.casos.map((caso, i) => ({
    n: numero(caso.N) ?? i + 1,
    codigo: texto(caso.CodPulso),
    progres: texto(caso.proGres),
    enumerador: texto(caso.Enumerador),
    categoria: texto(caso["Categoría"]),
    fechaKobo: texto(caso["Fecha Kobo"]),
    resultado: "",
    statusFinal: "",
    coincide: "",
    observacion: "",
    supervisor: "",
    controles: "",
    controlesQueNoCoinciden: [],
    ronda: ronda.numero,
    origen: texto(caso.Origen),
    motivo: motivoDe(caso.motivo_seleccion),
    motivos: (Array.isArray(caso.motivos) ? caso.motivos : [caso.motivos]).map(motivoDe),
  }));
}

/** El reparto de una ronda recién devuelta por la API, con la forma de `supervision_reparto`. */
export function repartoDeRondaApi(ronda: RondaDeSupervisionApi): RepartoDeEnumerador[] {
  return ronda.reparto.map((fila) => ({
    enumerador: texto(fila.Enumerador),
    efectivas: numero(fila.Efectivas) ?? 0,
    casos: numero(fila.Casos) ?? 0,
    minimo: fila["Mínimo"] === true || /^(true|sí|si)$/i.test(texto(fila["Mínimo"])),
    ronda: ronda.numero,
    porSospecha: numero(fila["Por sospecha"]) ?? 0,
    alAzar: numero(fila["Al azar"]) ?? numero(fila.Casos) ?? 0,
  }));
}

export function baseDeSupervision(reports: MonitoreoAcreditacionReports | null | undefined): CasoDeLaBase[] {
  return filasDeBloque(reports, ["supervision_base"]).map((fila) => ({
    codigo: texto(fila.CodPulso),
    progres: texto(fila.proGres),
    enumerador: texto(fila.Enumerador) || "Sin enumerador",
    categoria: texto(fila["Categoría"]),
    fechaKobo: texto(fila["Fecha Kobo"]),
    responseId: texto(fila["Response ID"]),
    ronda: numero(fila.Ronda),
  })).filter((caso) => caso.codigo);
}

export function efectivasSinRonda(reports: MonitoreoAcreditacionReports | null | undefined) {
  const fila = filasDeBloque(reports, ["supervision_resumen"]).find((item) => texto(item.Indicador) === "Efectivas sin ronda");
  return fila ? numero(fila.Valor) : null;
}

/**
 * El código como lo compara el motor (`.monitoreo_nombre_clave`): sin tildes,
 * mayúsculas, espacios ni signos. "DSC-001" y "DSC001" son el mismo caso.
 */
export function claveDeCodigo(codigo: string) {
  return codigo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/**
 * Sospechosos que la próxima ronda incluiría aunque no haya efectivas nuevas:
 * las cortas sin ronda (lo cuenta el motor en `supervision_resumen`), las
 * efectivas de la hoja sin envío que ninguna ronda llevó y los marcados. Solo
 * decide si "Nueva ronda" se puede abrir; las cifras las da la vista previa.
 */
export function haySospechososPendientes(reports: MonitoreoAcreditacionReports | null | undefined, marcados: number) {
  if (marcados > 0) return true;
  const cortas = filasDeBloque(reports, ["supervision_resumen"]).find((item) => texto(item.Indicador) === "Cortas sin ronda");
  if ((numero(cortas?.Valor) ?? 0) > 0) return true;
  const clave = (valor: unknown) => claveDeCodigo(texto(valor));
  const supervisados = new Set(filasDeBloque(reports, ["supervision_casos"]).filter((fila) => texto(fila.Ronda)).map((fila) => clave(fila.CodPulso)));
  return filasDeBloque(reports, ["discrepancias_telefonicas"])
    .some((fila) => texto(fila.Sentido) === "hoja_sin_kobo" && clave(fila.CodPulso) && !supervisados.has(clave(fila.CodPulso)));
}

/** Avisos de la hoja de supervisión (hoy: una ronda publicada cuya pestaña se borró). */
export function avisosDeSupervision(reports: MonitoreoAcreditacionReports | null | undefined) {
  return filasDeBloque(reports, ["supervision_avisos"])
    .map((fila) => ({ ronda: numero(fila.Ronda), aviso: texto(fila.Aviso) }))
    .filter((fila) => fila.aviso);
}

/** La hoja de supervisión conectada (rol `supervision`), si la hay. */
export function hojaDeSupervision(fuentes: readonly MonitoreoSource[] = []) {
  return fuentes.find((fuente) => fuente.enabled && fuente.role === "supervision") ?? null;
}

const MENSAJES: Record<string, string> = {
  E_MONITOREO_SUPERVISION_PORCENTAJE: "El porcentaje tiene que estar entre 1 y 100.",
  E_MONITOREO_SUPERVISION_AGREGADO: "Uno de los casos agregados no es una efectiva de este corte.",
  E_MONITOREO_SUPERVISION_REPETIDO: "Uno de los casos agregados ya salió en una ronda anterior.",
  E_MONITOREO_SUPERVISION_SIN_NUEVAS: "No hay efectivas nuevas desde la última ronda.",
  E_MONITOREO_SUPERVISION_RONDA: "Esa ronda no está guardada: genérala antes de publicarla.",
  E_MONITOREO_SUPERVISION_HOJA: "No hay hoja de supervisión conectada: conéctala en Insumos, Fuentes.",
  E_MONITOREO_SUPERVISION_PESTANA_OCUPADA: "La hoja ya tiene una pestaña con el nombre de esta ronda; no se toca.",
  E_MONITOREO_SUPERVISION_PUBLICADA: "Esta ronda ya está publicada; no se reescribe.",
  E_MONITOREO_SUPERVISION_PREGUNTA: "Una de las preguntas elegidas no está en la encuesta.",
  E_MONITOREO_SUPERVISION_MARCADO_CODIGO: "Falta el código del caso.",
  E_MONITOREO_SUPERVISION_MARCADO_NOTA: `La nota pasa del máximo de ${NOTA_MAXIMA} caracteres.`,
  E_MONITOREO_SUPERVISION_MARCADO_DESCONOCIDO: "Ese código no está en el corte: no es una efectiva de la plataforma ni un caso de la hoja.",
  E_MONITOREO_SUPERVISION_MARCADO_AUSENTE: "Un caso marcado ya no está en el corte: quítalo de la lista de marcados.",
};

/**
 * El error en palabras: el mensaje del motor sin el « · E_…» del final o, si
 * sólo llegó la clave, su traducción. Nunca la clave cruda.
 */
export function mensajeDeError(error: unknown) {
  const crudo = error instanceof Error ? error.message : String(error ?? "");
  const codigo = (error as { code?: string } | null)?.code ?? /(E_[A-Z_]+)/.exec(crudo)?.[1] ?? "";
  const sinClave = crudo.replace(/\s*·\s*E_[A-Z_]+\s*$/, "").trim();
  if (sinClave && !/^E_[A-Z_]+$/.test(sinClave)) return sinClave;
  return MENSAJES[codigo] ?? "No se pudo completar la acción.";
}

/** La hoja de supervisión está conectada pero no trae filas: qué falta según el punto de la ronda. */
export function textoHojaSinResultados(ronda: Pick<FilaDeRonda, "guardada" | "publicadaEn"> | null | undefined): string {
  if (!ronda || !ronda.guardada) return "Hoja de supervisión conectada, sin resultados todavía. Guarda la ronda y publícala para escribir sus casos en la hoja.";
  if (!ronda.publicadaEn) return "Hoja de supervisión conectada, sin resultados todavía. Publica la ronda para escribir sus casos en la hoja.";
  return "Ronda publicada en la hoja de supervisión. Los resultados aparecen al actualizar el corte cuando el equipo registre las rellamadas.";
}

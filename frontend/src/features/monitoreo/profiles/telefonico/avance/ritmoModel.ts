/**
 * Avance › Ritmo del telefónico: las efectivas de Kobo por día y categoría,
 * los llamados que registra la hoja en el mismo eje de fechas, el mapa de
 * calor categoría por día y cómo vienen escritas las fechas de la hoja.
 *
 * Modelo puro sobre bloques que ya viajan: `avance_efectivo_variable_dia`
 * (Kobo por variable de cuota y fecha), `avance_efectivo_dia` (Kobo por fecha,
 * respaldo sin variable) y `estatus_dia` (status de la hoja por fecha del
 * último intento, con las fechas como las tecleó el equipo). La hora de
 * inicio de las efectivas no viaja en el corte y no se dibuja.
 */

import type { MonitoreoAcreditacionReports, MonitoreoStateRule } from "../../../../../api/client";
import { fechaDeColumna } from "../control/barridoModel";
import { clasificadorDeStatus, type FamiliaDelCliente } from "../control/familiasDelCliente";
import { filasDeBloque } from "../navegacion/bloques";
import { variableDeCuotas } from "../segmentoDeCuotas";
import { ROTULO_DE_META_UNICA, esVariableDeMetaUnica } from "../metaUnica";
import { formatoConteo } from "../../../../../lib/formatoNumero";
import * as formatoFecha from "../../../../../lib/formatoFecha";

type Fila = Record<string, unknown>;

function texto(valor: unknown) {
  return valor == null ? "" : String(valor).trim();
}

function numero(valor: unknown) {
  const n = Number(texto(valor).replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
}

export function fechaCorta(iso: string) {
  return formatoFecha.fechaCorta(iso.slice(0, 10)) || iso;
}

/** Año que tiene más casos: lo demás es una fecha tecleada de otro año. */
function anioDominante(porIso: Map<string, number>) {
  const porAnio = new Map<string, number>();
  porIso.forEach((casos, iso) => porAnio.set(iso.slice(0, 4), (porAnio.get(iso.slice(0, 4)) ?? 0) + casos));
  return [...porAnio.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export type SerieKobo = {
  /** Fechas ISO con efectivas, en orden. */
  fechas: string[];
  /** Categorías de la variable de cuota, de más a menos efectivas. */
  categorias: Array<{ nombre: string; total: number }>;
  /** Efectivas por categoría y fecha ISO. */
  celdas: Record<string, Record<string, number>>;
  porFecha: Record<string, number>;
  total: number;
  /** Fechas sin parsear (o «Sin fecha»), que no entran al eje. */
  sinFecha: number;
  /** Valores del eje sin cuota («Sin dato», o un valor sin meta): no entran a la serie. */
  fueraDeCuota: Array<{ nombre: string; casos: number }>;
  /** De `fueraDeCuota`, las que además no tienen fecha (ya cuentan como fuera de cuota). */
  fueraDeCuotaSinFecha: number;
  /**
   * De dónde sale la serie por variable: Kobo, o «Completa» de la hoja cuando la plataforma no trae
   * respuestas (el motor usa el mismo numerador que el total de Avance › Cuotas).
   */
  origen: "kobo" | "hoja";
};

function claveDeValor(valor: unknown) {
  return texto(valor).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ");
}

export function serieKobo(
  reports: MonitoreoAcreditacionReports | null | undefined,
  segmento: string,
  /** Si viene, sólo cuentan los valores con cuota (como el diario de Avance › Cuotas). */
  valoresDeCuota?: ReadonlySet<string>,
): SerieKobo {
  const porVariable = filasDeBloque(reports, ["avance_efectivo_variable_dia"])
    .filter((fila) => !segmento || texto(fila.Variable).toLocaleLowerCase("es") === segmento.toLocaleLowerCase("es"));
  const filas: Array<{ categoria: string; fecha: string; casos: number }> = porVariable.length
    ? porVariable.map((fila) => ({ categoria: texto(fila.Valor) || "Sin dato", fecha: texto(fila.Fecha), casos: numero(fila.Efectivas ?? fila["Efectivas Kobo"]) }))
    : filasDeBloque(reports, ["avance_efectivo_dia"]).map((fila) => ({ categoria: "Efectivas", fecha: texto(fila.Fecha), casos: numero(fila["Efectivas Kobo"] ?? fila.Efectivas) }));
  const celdas: Record<string, Record<string, number>> = {};
  const porFecha: Record<string, number> = {};
  const totales = new Map<string, number>();
  let sinFecha = 0;
  const fueraDeCuota = new Map<string, number>();
  let fueraDeCuotaSinFecha = 0;
  filas.forEach(({ categoria, fecha, casos }) => {
    if (!casos) return;
    if (porVariable.length && valoresDeCuota?.size && !valoresDeCuota.has(claveDeValor(categoria))) {
      // Con fecha o sin ella: lo que no tiene cuota se declara, no se pierde.
      fueraDeCuota.set(categoria, (fueraDeCuota.get(categoria) ?? 0) + casos);
      if (!fechaDeColumna(fecha)) fueraDeCuotaSinFecha += casos;
      return;
    }
    const iso = fechaDeColumna(fecha);
    if (!iso) {
      sinFecha += casos;
      return;
    }
    celdas[categoria] = celdas[categoria] ?? {};
    celdas[categoria][iso] = (celdas[categoria][iso] ?? 0) + casos;
    porFecha[iso] = (porFecha[iso] ?? 0) + casos;
    totales.set(categoria, (totales.get(categoria) ?? 0) + casos);
  });
  const fechas = Object.keys(porFecha).sort();
  // Sin una sola efectiva de Kobo y con efectivas en la serie, la serie es la de la hoja.
  const origen = porVariable.length
    && porVariable.some((fila) => numero(fila.Efectivas) > 0)
    && porVariable.every((fila) => numero(fila["Efectivas Kobo"]) === 0) ? "hoja" : "kobo";
  return {
    fechas,
    categorias: [...totales.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es")).map(([nombre, total]) => ({ nombre, total })),
    celdas,
    porFecha,
    total: fechas.reduce((suma, iso) => suma + porFecha[iso], 0),
    sinFecha,
    fueraDeCuota: [...fueraDeCuota.entries()].sort((a, b) => b[1] - a[1]).map(([nombre, casos]) => ({ nombre, casos })),
    fueraDeCuotaSinFecha,
    origen,
  };
}

export type FamiliaDeLlamada = Exclude<FamiliaDelCliente, "sin-llamar">;

export const FAMILIAS_DE_LLAMADA: readonly FamiliaDeLlamada[] = ["efectiva", "parcial", "rechazo", "reintentable", "terminal"];

export type SerieHoja = {
  /** Llamados por fecha ISO del año dominante y familia del status. */
  porFecha: Record<string, Record<FamiliaDeLlamada, number>>;
  totalPorFecha: Record<string, number>;
  /** Última fecha con llamados registrados, ISO, o null. */
  ultima: string | null;
};

export function serieHoja(reports: MonitoreoAcreditacionReports | null | undefined, reglas: readonly MonitoreoStateRule[]): SerieHoja {
  const clasificar = clasificadorDeStatus(reglas);
  const crudo = new Map<string, Record<FamiliaDeLlamada, number>>();
  const totales = new Map<string, number>();
  filasDeBloque(reports, ["estatus_dia"]).forEach((fila: Fila) => {
    const status = texto(fila.Estado ?? fila.Estatus);
    const { familia } = clasificar(status);
    if (familia === "sin-llamar") return;
    Object.entries(fila).forEach(([columna, valor]) => {
      if (["Estado", "Estatus", "Total"].includes(columna) || columna.startsWith("_")) return;
      const iso = fechaDeColumna(columna);
      const casos = numero(valor);
      if (!iso || !casos) return;
      const actual = crudo.get(iso) ?? { efectiva: 0, parcial: 0, rechazo: 0, reintentable: 0, terminal: 0 };
      actual[familia] += casos;
      crudo.set(iso, actual);
      totales.set(iso, (totales.get(iso) ?? 0) + casos);
    });
  });
  const anio = anioDominante(totales);
  const porFecha: SerieHoja["porFecha"] = {};
  const totalPorFecha: Record<string, number> = {};
  [...crudo.entries()].filter(([iso]) => iso.slice(0, 4) === anio).forEach(([iso, familias]) => {
    porFecha[iso] = familias;
    totalPorFecha[iso] = totales.get(iso) ?? 0;
  });
  const fechas = Object.keys(porFecha).sort();
  return { porFecha, totalPorFecha, ultima: fechas.at(-1) ?? null };
}

export type FormatoDeFecha = { etiqueta: string; casos: number; aviso: boolean };

/**
 * Cómo vienen escritas las fechas de la hoja: cada columna de `estatus_dia` es
 * una fecha tal como se tecleó. Se agrupan por forma, y aparte las de otro año
 * y los llamados sin fecha. `dias` cuenta los días distintos del año dominante
 * y `columnas` cuántos valores distintos trae la hoja.
 */
export function formatosDeFecha(reports: MonitoreoAcreditacionReports | null | undefined) {
  const porColumna = new Map<string, number>();
  filasDeBloque(reports, ["estatus_dia"]).forEach((fila: Fila) => {
    const status = texto(fila.Estado ?? fila.Estatus).toLocaleLowerCase("es");
    if (status === "no barrido") return;
    Object.entries(fila).forEach(([columna, valor]) => {
      if (["Estado", "Estatus", "Total"].includes(columna) || columna.startsWith("_")) return;
      const casos = numero(valor);
      if (casos) porColumna.set(columna, (porColumna.get(columna) ?? 0) + casos);
    });
  });
  const porIso = new Map<string, number>();
  porColumna.forEach((casos, columna) => {
    const iso = fechaDeColumna(columna);
    if (iso) porIso.set(iso, (porIso.get(iso) ?? 0) + casos);
  });
  const anio = anioDominante(porIso);
  const grupos = new Map<string, FormatoDeFecha>();
  const sumar = (etiqueta: string, casos: number, aviso: boolean) => {
    const actual = grupos.get(etiqueta) ?? { etiqueta, casos: 0, aviso };
    actual.casos += casos;
    grupos.set(etiqueta, actual);
  };
  porColumna.forEach((casos, columna) => {
    const iso = fechaDeColumna(columna);
    if (!iso) sumar("Llamados sin fecha", casos, true);
    else if (iso.slice(0, 4) !== anio) sumar(`Con año ${iso.slice(0, 4)} (fuera del periodo)`, casos, true);
    else if (/^\d{4}-/.test(columna)) sumar("Año, mes y día (2026-07-01)", casos, false);
    else if (/^\d{1,2}-/.test(columna)) sumar("Con guion (17-11-2026)", casos, false);
    else if (/^\d\//.test(columna)) sumar("Día con un dígito (1/07/2026)", casos, false);
    else sumar("Día con dos dígitos (01/07/2026)", casos, false);
  });
  return {
    formatos: [...grupos.values()].sort((a, b) => Number(a.aviso) - Number(b.aviso) || b.casos - a.casos),
    /** Cada valor tal como viene en la hoja, con sus llamados: lo que hay que corregir en ella. */
    valores: [...porColumna.entries()]
      .map(([valor, casos]) => ({ valor, casos, aviso: !fechaDeColumna(valor) || fechaDeColumna(valor)?.slice(0, 4) !== anio }))
      .sort((a, b) => b.casos - a.casos || a.valor.localeCompare(b.valor, "es")),
    columnas: porColumna.size,
    dias: [...porIso.keys()].filter((iso) => iso.slice(0, 4) === anio).length,
  };
}

export type ResumenDeRitmo = {
  dias: number;
  promedio: number | null;
  pico: { fecha: string; casos: number } | null;
  /** Fecha ISO en que el acumulado alcanza la meta, o null. */
  metaCruzada: string | null;
  acumulado: Record<string, number>;
};

export function resumenDeRitmo(serie: Pick<SerieKobo, "fechas" | "porFecha" | "total">, meta: number | null): ResumenDeRitmo {
  let acumulado = 0;
  let metaCruzada: string | null = null;
  const porFecha: Record<string, number> = {};
  serie.fechas.forEach((iso) => {
    acumulado += serie.porFecha[iso] ?? 0;
    porFecha[iso] = acumulado;
    if (meta && !metaCruzada && acumulado >= meta) metaCruzada = iso;
  });
  const pico = serie.fechas.reduce<{ fecha: string; casos: number } | null>((mejor, iso) => (
    !mejor || (serie.porFecha[iso] ?? 0) > mejor.casos ? { fecha: iso, casos: serie.porFecha[iso] ?? 0 } : mejor
  ), null);
  return {
    dias: serie.fechas.length,
    promedio: serie.fechas.length ? serie.total / serie.fechas.length : null,
    pico,
    metaCruzada,
    acumulado: porFecha,
  };
}

/** Segmento de cuota del corte (Sede, Actor…): la misma variable que Avance › Cuotas (`variableDeCuotas`). */
export function segmentoDeCuotas(reports: MonitoreoAcreditacionReports | null | undefined, elegida?: string | null) {
  return variableDeCuotas(filasDeBloque(reports, ["cuotas_variable", "cuotas_telefonicas", "cuotas_por_variable"])
    .map((fila) => ({ variable: texto(fila.Variable), meta: fila.Meta })), "Cuota", elegida);
}

/**
 * La serie diaria de efectivas que comparten Ritmo, el calendario de Cuotas,
 * la vista del PDF de Entregas y los chips: la de las categorías de cuota,
 * que es la que suma Avance › Cuotas y FALTAN. Una efectiva de Kobo que no cae
 * en ninguna categoría no entra a la serie; se cuenta aparte (`sinCategoria`)
 * para que la vista lo declare en vez de mostrar dos totales.
 */
export function serieDiariaDelCorte(reports: MonitoreoAcreditacionReports | null | undefined, elegida?: string | null) {
  const segmento = segmentoDeCuotas(reports, elegida);
  // Los valores con cuota del eje: el mismo filtro que el diario de Avance › Cuotas.
  const valoresDeCuota = new Set(
    filasDeBloque(reports, ["cuotas_variable", "cuotas_telefonicas", "cuotas_por_variable"])
      .filter((fila) => texto(fila.Variable).toLocaleLowerCase("es") === segmento.toLocaleLowerCase("es"))
      .map((fila) => claveDeValor(fila.Valor ?? fila["Categoría"] ?? fila.Categoria))
      .filter(Boolean),
  );
  const serie = serieKobo(reports, segmento, valoresDeCuota);
  const fuera = serie.fueraDeCuota.reduce((suma, item) => suma + item.casos, 0);
  // Todas las efectivas de Kobo del corte, con fecha o sin ella: es lo que
  // cuenta «Válidas». Cada una cae en la serie, sin fecha, fuera de cuota o
  // sin categoría, y los cuatro sumandos cuadran con el total.
  const diario = filasDeBloque(reports, ["avance_efectivo_dia"]);
  const totalDeKobo = diario.reduce((suma, fila) => suma + numero(fila["Efectivas Kobo"] ?? fila.Efectivas), 0);
  // El bloque por variable no publica las efectivas sin fecha; el diario sí.
  const sinFechaDelDiario = diario.reduce((suma, fila) => (
    fechaDeColumna(texto(fila.Fecha)) ? suma : suma + numero(fila["Efectivas Kobo"] ?? fila.Efectivas)
  ), 0);
  // Una efectiva sin fecha y sin cuota ya está en «fuera de cuota»: contarla
  // también como «sin fecha» la restaba dos veces y escondía una sin categoría.
  const sinFecha = Math.max(serie.sinFecha, sinFechaDelDiario - serie.fueraDeCuotaSinFecha);
  return {
    segmento,
    /** El corte no reparte por cuotas (`metaUnica.ts`): la serie tiene una sola categoría, el total. */
    metaUnica: esVariableDeMetaUnica(segmento),
    serie,
    totalDeKobo,
    /** Efectivas de Kobo sin fecha: no entran al eje de días. */
    sinFecha,
    /** Efectivas de Kobo que no caen en ningún valor del eje. */
    sinCategoria: Math.max(0, totalDeKobo - serie.total - sinFecha - fuera),
    /** Efectivas en valores del eje sin cuota. */
    fueraDeCuota: serie.fueraDeCuota,
  };
}

/** Efectivas por día de la serie compartida, en orden. */
export function efectivasPorDia(reports: MonitoreoAcreditacionReports | null | undefined): Array<{ fecha: string; casos: number }> {
  const { serie } = serieDiariaDelCorte(reports);
  return serie.fechas.map((fecha) => ({ fecha, casos: serie.porFecha[fecha] ?? 0 }));
}

/** El segmento es la meta única, por clave o ya rotulado: no nombra una categoría. */
function sinSegmento(segmento: string) {
  return esVariableDeMetaUnica(segmento) || segmento.trim() === ROTULO_DE_META_UNICA;
}

/**
 * «1 efectiva de Kobo sin actor no entra a la serie», y las de valores sin
 * cuota («2 en Sin dato, sin cuota»); vacío si todo cae en un valor con cuota.
 */
export function notaSinCategoria(
  sinCategoria: number,
  segmento: string,
  fueraDeCuota: ReadonlyArray<{ nombre: string; casos: number }> = [],
  sinFecha = 0,
) {
  // Con meta única no hay categoría que le falte a la efectiva: se dice sólo que no entra.
  const sinNombre = sinSegmento(segmento) ? "" : ` sin ${segmento.toLocaleLowerCase("es")}`;
  const fmt = (n: number) => formatoConteo(n);
  const partes = [
    sinCategoria ? `${fmt(sinCategoria)} ${sinCategoria === 1 ? "efectiva" : "efectivas"} de la plataforma${sinNombre}` : "",
    ...fueraDeCuota.map((item) => `${fmt(item.casos)} en "${item.nombre}", que no tiene cuota`),
    sinFecha ? `${fmt(sinFecha)} sin fecha` : "",
  ].filter(Boolean);
  if (!partes.length) return "";
  if (partes.length === 1 && sinCategoria) return `${partes[0]} no ${sinCategoria === 1 ? "entra" : "entran"} a la serie`;
  return `No entran a la serie: ${partes.join(" y ")}`;
}

/**
 * Detalle bajo «Válidas» en las salidas (cuenta todas las efectivas de Kobo):
 * «69 con cuota y 1 sin actor» cuando alguna no entra a la serie (sin fecha,
 * en un valor sin cuota o sin categoría); vacío si no hay diferencia.
 */
export function notaDeValidasTelefonica(reports: MonitoreoAcreditacionReports | null | undefined): string | undefined {
  const { serie, sinCategoria, sinFecha, fueraDeCuota, segmento } = serieDiariaDelCorte(reports);
  const fuera = fueraDeCuota.reduce((suma, item) => suma + item.casos, 0);
  if (!sinCategoria && !fuera && !sinFecha) return undefined;
  const nombre = segmento.toLocaleLowerCase("es");
  const fmt = (n: number) => formatoConteo(n);
  return [
    `${fmt(serie.total)} con cuota`,
    sinFecha ? `${fmt(sinFecha)} sin fecha` : "",
    fuera ? `${fmt(fuera)} en ${nombre} sin cuota` : "",
    sinCategoria ? (sinSegmento(segmento) ? `${fmt(sinCategoria)} fuera de la serie` : `${fmt(sinCategoria)} sin ${nombre}`) : "",
  ].filter(Boolean).join(", ").replace(/, ([^,]*)$/, " y $1");
}

/** La nota de lo que no entra a la serie compartida, para Ritmo, Cuotas y Entregas. */
export function notaDeLaSerie(reports: MonitoreoAcreditacionReports | null | undefined) {
  const { sinCategoria, segmento, fueraDeCuota, sinFecha } = serieDiariaDelCorte(reports);
  return notaSinCategoria(sinCategoria, segmento, fueraDeCuota, sinFecha);
}

/** Cómo se reparte la hoja de barrido por estado, para decir por qué Ritmo no tiene serie. */
export function estadosDeLaHoja(reports: MonitoreoAcreditacionReports | null | undefined) {
  const porEstado = new Map<string, number>();
  filasDeBloque(reports, ["estatus_telefonico"]).forEach((fila: Fila) => {
    const estado = texto(fila.Estatus ?? fila.Estado) || "Sin estado";
    porEstado.set(estado, (porEstado.get(estado) ?? 0) + numero(fila.Casos));
  });
  const estados = [...porEstado.entries()]
    .map(([estado, casos]) => ({ estado, casos }))
    .filter((item) => item.casos > 0)
    .sort((a, b) => b.casos - a.casos || a.estado.localeCompare(b.estado, "es"));
  return { estados, filas: estados.reduce((suma, item) => suma + item.casos, 0) };
}

/** Por qué no hay serie: lo que dice la hoja y lo que dice Kobo, sin suponer. */
export function motivoSinSerie(
  hoja: { estados: ReadonlyArray<{ estado: string; casos: number }>; filas: number },
  efectivasSinFecha: number,
) {
  const partes: string[] = [];
  if (!hoja.filas) partes.push("La hoja de barrido no trae filas en este corte");
  else if (hoja.estados.length === 1) {
    const [unico] = hoja.estados;
    partes.push(`Las ${n(hoja.filas)} filas de la hoja de barrido están en "${unico.estado}" y ninguna tiene fecha de llamada`);
  } else partes.push(`Ninguna de las ${n(hoja.filas)} filas de la hoja de barrido tiene fecha de llamada`);
  partes.push(
    efectivasSinFecha
      ? `La plataforma trae ${n(efectivasSinFecha)} ${efectivasSinFecha === 1 ? "efectiva" : "efectivas"} sin fecha`
      : "La plataforma no trae efectivas en este corte",
  );
  return `${partes.join(". ")}.`;
}

function n(valor: number) {
  return formatoConteo(valor);
}

const UN_DIA_MS = 86_400_000;
const MAXIMO_DE_DIAS_DEL_EJE = 120;

function isoMasDias(iso: string, dias: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + dias * UN_DIA_MS).toISOString().slice(0, 10);
}

/**
 * El eje de días de Ritmo con la ventana del campo (19 nov 2026): del primer día del campo (o del primer dato,
 * si es anterior) al cierre (o al último dato, si es posterior), sin saltar días. Antes el eje terminaba en el
 * último día con datos y la fecha de fin del estudio no se veía. `desdeFuturo` es el índice del primer día
 * posterior al corte, o -1 si no hay días por delante. Sin ventana, el eje es el de los datos.
 */
export function ejeHastaElCierre(
  fechas: readonly string[],
  ventana: { inicio: string; cierre: string; corte: string } | null,
): { fechas: string[]; desdeFuturo: number } {
  const ordenadas = [...fechas].sort();
  if (!ventana) return { fechas: ordenadas, desdeFuturo: -1 };
  const desde = [ordenadas[0], ventana.inicio].filter(Boolean).sort()[0] as string;
  const hasta = [ordenadas.at(-1), ventana.cierre].filter(Boolean).sort().at(-1) as string;
  const dias = Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / UN_DIA_MS) + 1;
  if (!Number.isFinite(dias) || dias <= 0 || dias > MAXIMO_DE_DIAS_DEL_EJE) return { fechas: ordenadas, desdeFuturo: -1 };
  const eje = Array.from({ length: dias }, (_, i) => isoMasDias(desde, i));
  return { fechas: eje, desdeFuturo: eje.findIndex((iso) => iso > ventana.corte) };
}

/**
 * Meta de una categoría del eje (19 nov 2026), para ver Ritmo de una sola cuota: sale de la misma fila de
 * cuota que lee Avance › Cuotas (`Variable` = eje, `Valor` = categoría). Sin fila o sin meta, null.
 */
export function metaDeCategoria(reports: MonitoreoAcreditacionReports | null | undefined, segmento: string, categoria: string): number | null {
  const eje = segmento.toLocaleLowerCase("es");
  const clave = claveDeValor(categoria);
  const fila = filasDeBloque(reports, ["cuotas_variable", "cuotas_telefonicas", "cuotas_por_variable"])
    .find((f) => texto(f.Variable).toLocaleLowerCase("es") === eje && claveDeValor(f.Valor ?? f["Categoría"] ?? f.Categoria) === clave);
  const meta = fila ? numero(fila.Meta) : 0;
  return meta > 0 ? meta : null;
}

/**
 * Cuándo fue el pico, con sus empates: "el 10/11", "el 10/11 y el 16/11" o
 * "en 3 días". Nombrar solo el primero hacía creer que el otro día rindió
 * menos (Sesión 4: el 10/11 y el 16/11 llegaron a 36).
 */
export function cuandoFueElPico(porFecha: Readonly<Record<string, number>>, casos: number): string {
  const fechas = Object.keys(porFecha).filter((fecha) => porFecha[fecha] === casos).sort();
  if (fechas.length > 2) return `en ${formatoConteo(fechas.length)} días`;
  return fechas.map((fecha) => `el ${fechaCorta(fecha)}`).join(" y ");
}

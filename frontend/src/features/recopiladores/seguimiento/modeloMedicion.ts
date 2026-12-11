// Modelo puro de la medición de envíos: cifras de las tarjetas, geometría de
// los gráficos (curvas acumuladas e histograma por hora), edición de series y
// recordatorios y qué falta para cada acción. Sin React.
//
// Cifras (CLAUDE.md, Redacción): "k de n" con separador de millares de es-PE y
// decimal con punto. Las tasas llegan del backend en 0 a 100; las calcula el
// backend y aquí sólo se escriben.

import type {
  CampanaCatalogo,
  CriterioDeSeries,
  EfectoDeRecordatorio,
  EstadoMedicion,
  RecordatorioDeMedicion,
  ResultadoDeRecordatorio,
  ResultadoDeSerie,
  ResultadosMedicion,
  Serie,
  ViaDeEntrada,
} from "../../../api/mailMedicion";
import { SIN_CIFRA, formatoConteo } from "../../../lib/formatoNumero";

const plural = (v: number, a: string, b: string) => (v === 1 ? a : b);
const DOS = new Intl.NumberFormat("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const UNO = new Intl.NumberFormat("es-PE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// ---- Cifras -------------------------------------------------------------------------

/** "784 de 18,648". */
export function kDeN(k: number, n: number): string {
  return `${formatoConteo(k)} de ${formatoConteo(n)}`;
}

/** Razón de odds con dos decimales: "1.32". */
export function formatoOr(or: number | null | undefined): string {
  return or == null || !Number.isFinite(or) ? SIN_CIFRA : DOS.format(or);
}

/** Valor p: "0.001", "< 0.001", "0.45". */
export function formatoP(p: number | null | undefined): string {
  if (p == null || !Number.isFinite(p)) return SIN_CIFRA;
  if (p < 0.001) return "< 0.001";
  return p < 0.1 ? p.toFixed(3) : p.toFixed(2);
}

const conSigno = (x: number) => `${x < 0 ? "\u2212" : "+"}${DOS.format(Math.abs(x))}`;

/** "IC 95 %: +0.22 a +0.84" */
export function textoIntervalo(li: number | null | undefined, ls: number | null | undefined): string {
  if (li == null || ls == null || !Number.isFinite(li) || !Number.isFinite(ls)) return "";
  return `IC 95 %: ${conSigno(li)} a ${conSigno(ls)}`;
}

/** "p = 0.001; p ajustado = 0.007" */
export function textoP(p: number | null | undefined, pHolm?: number | null): string {
  const f = (x: number) => (x < 0.001 ? "< 0.001" : `= ${formatoP(x)}`);
  return [p != null && Number.isFinite(p) ? `p ${f(p)}` : "", pHolm != null && Number.isFinite(pHolm) ? `p ajustado ${f(pHolm)}` : ""]
    .filter(Boolean).join("; ");
}

/** La hora con mayor tasa de un efecto orientado y lo que la supera, en puntos y en relativo. */
export function ladoMayor(e: EfectoDeRecordatorio): { alta: string; baja: string; puntos: number | null; relativo: number | null; li: number | null; ls: number | null } {
  const arriba = (e.dif ?? 0) >= 0;
  const rel = e.relativo == null ? null : arriba ? e.relativo : 100 * (1 / (1 + e.relativo / 100) - 1);
  return {
    alta: arriba ? e.tarde : e.temprana,
    baja: arriba ? e.temprana : e.tarde,
    puntos: e.dif == null ? null : Math.abs(e.dif),
    relativo: rel,
    li: arriba ? e.li : e.ls == null ? null : -e.ls,
    ls: arriba ? e.ls : e.li == null ? null : -e.li,
  };
}

/** "a favor de 8:00 p. m. (tasa 26 % mayor)" */
export function textoAFavor(e: EfectoDeRecordatorio): string {
  const m = ladoMayor(e);
  if (m.puntos == null) return "";
  const rel = m.relativo == null || !Number.isFinite(m.relativo) ? "" : ` (tasa ${Math.round(m.relativo)} % mayor)`;
  return `a favor de ${m.alta}${rel}`;
}

/** "0.53 puntos a favor de 8:00 p. m. (tasa 26 % mayor)" */
export function textoDiferencia(e: EfectoDeRecordatorio): string {
  const m = ladoMayor(e);
  if (m.puntos == null) return "";
  return `${DOS.format(m.puntos)} puntos ${textoAFavor(e)}`;
}

/** Horas hasta completar: "3.5 h"; bajo una hora, en minutos ("40 min"). */
export function formatoHoras(h: number | null | undefined): string {
  if (h == null || !Number.isFinite(h)) return SIN_CIFRA;
  if (h < 1) return `${Math.round(h * 60)} min`;
  return `${UNO.format(h)} h`;
}

/** Nombre del brazo para la vista: el editado, si no la hora real, si no "Brazo 1". */
export function nombreDeBrazo(nombre: string, hora: string, i: 0 | 1): string {
  return nombre.trim() || hora.trim() || `Brazo ${i + 1}`;
}

/**
 * La píldora de un recordatorio: la hora con mayor tasa a 24 horas. En verde sólo con p ajustado por
 * Holm menor que 0.05; mientras no pasan 24 horas, "por ahora". La evidencia va en cifras, no en rótulos.
 */
export function pildoraDeEfecto(e: EfectoDeRecordatorio | null | undefined): { texto: string; tono: "gana" | "neutro" | "tendencia" } {
  if (!e || e.dif == null) return { texto: "Sin datos", tono: "neutro" };
  const { alta } = ladoMayor(e);
  if (!e.completa) return { texto: `Mayor tasa por ahora: ${alta}`, tono: "tendencia" };
  return { texto: `Mayor tasa: ${alta}`, tono: e.p_holm != null && e.p_holm < 0.05 ? "gana" : "neutro" };
}

// ---- Cabecera de las pestañas -----------------------------------------------------------

export type CifrasDeFlujo = {
  catalogo: number;
  leidas: number;
  porLeer: number;
  completas: number;
  series: number;
  leidoEn: string;
};

export function cifrasDeFlujo(estado: EstadoMedicion): CifrasDeFlujo {
  return {
    catalogo: estado.catalogo.length,
    leidas: estado.catalogo.filter((c) => c.leida).length,
    porLeer: estado.resumen.por_leer,
    completas: estado.resumen.completas,
    series: estado.series.length,
    leidoEn: estado.leido_en,
  };
}

/** Recordatorios comparados y cuántos tienen p ajustado por Holm menor que 0.05, para la cabecera. */
export function cifrasDeRecordatorios(r: ResultadosMedicion | null): { comparados: number | null; total: number; conAjuste: number | null } {
  if (!r) return { comparados: null, total: 0, conAjuste: null };
  const comparables = r.recordatorios.filter((x) => x.comparable);
  return {
    comparados: comparables.length,
    total: r.recordatorios.length,
    conAjuste: comparables.length ? r.analisis.efectos.filter((e) => e.p_holm != null && e.p_holm < 0.05).length : null,
  };
}

/** El efecto de un recordatorio en una ventana, por su etiqueta. */
export function efectoDe(r: ResultadosMedicion | null, etiqueta: string, ventana: "h24" | "h2" = "h24"): EfectoDeRecordatorio | null {
  if (!r) return null;
  return (ventana === "h24" ? r.analisis.efectos : r.analisis.efectos_2h).find((e) => e.etiqueta === etiqueta) ?? null;
}

// ---- Qué falta ----------------------------------------------------------------------------

/** Por qué no se puede leer todavía; vacío si se puede. */
export function faltaParaLeer(audiencia: string, mailchimp: boolean): string {
  if (!audiencia) return "Falta la audiencia de Mailchimp: se elige en Salida a campo, Envío por Mailchimp, paso Audiencia.";
  if (!mailchimp) return "Falta conectar Mailchimp.";
  return "";
}

/** La línea de lo leído: cuándo y cuántas campañas faltan. */
export function lineaDeLectura(estado: EstadoMedicion, fecha: (iso: string) => string): string {
  const partes: string[] = [];
  partes.push(estado.leido_en ? `Leído el ${fecha(estado.leido_en)}.` : "Todavía no se lee Mailchimp.");
  const p = estado.resumen.por_leer;
  if (p > 0) partes.push(`Falta leer ${formatoConteo(p)} ${plural(p, "campaña", "campañas")} de la medición.`);
  return partes.join(" ");
}

// ---- Series ------------------------------------------------------------------------------

export const CRITERIOS_DE_SERIES: readonly { por: CriterioDeSeries; rotulo: string }[] = [
  { por: "via", rotulo: "Por dirección" },
  { por: "publico", rotulo: "Por público" },
  { por: "recordatorio", rotulo: "Por recordatorio" },
  { por: "hora", rotulo: "Por hora de envío" },
  { por: "dia", rotulo: "Por día" },
];

/** Un id que no choca con los existentes: "s1", "s2"... */
export function idDeSerieNueva(series: readonly Pick<Serie, "id">[]): string {
  const usados = new Set(series.map((s) => s.id));
  let i = series.length + 1;
  while (usados.has(`s${i}`)) i += 1;
  return `s${i}`;
}

export function serieNueva(series: readonly Serie[], campanas: readonly string[]): Serie {
  const id = idDeSerieNueva(series);
  return { id, nombre: `Serie ${series.length + 1}`, campanas: [...new Set(campanas)], via: "", publico: "" };
}

/** Las campañas de una serie dichas con su título, en el orden del catálogo. */
export function titulosDeSerie(serie: Pick<Serie, "campanas">, catalogo: readonly CampanaCatalogo[]): string[] {
  const porId = new Map(catalogo.map((c) => [c.id, c]));
  return serie.campanas.map((id) => {
    const c = porId.get(id);
    return c ? `${c.titulo}${c.hora ? ` (${c.hora})` : ""}` : id;
  });
}

// ---- Recordatorios -----------------------------------------------------------------------

/** Una fila nueva de la grilla: la siguiente ronda, con su etiqueta "R<n>" y los dos brazos vacíos. */
export function recordatorioNuevo(recs: readonly RecordatorioDeMedicion[]): RecordatorioDeMedicion {
  const max = recs.reduce((m, r) => Math.max(m, r.ronda ?? 0), 0);
  const ronda = max + 1;
  return { ronda, etiqueta: `R${ronda}`, brazos: [{ nombre: "", campanas: [] }, { nombre: "", campanas: [] }], cruce: false };
}

/** Cambia un campo de un recordatorio sin mutar la lista. */
export function conRecordatorio(
  recs: readonly RecordatorioDeMedicion[],
  i: number,
  cambio: (r: RecordatorioDeMedicion) => RecordatorioDeMedicion,
): RecordatorioDeMedicion[] {
  return recs.map((r, j) => (j === i ? cambio(r) : r));
}

/** Alterna una campaña en un brazo; una campaña no puede estar en los dos brazos a la vez. */
export function alternarCampanaEnBrazo(r: RecordatorioDeMedicion, brazo: 0 | 1, id: string, on: boolean): RecordatorioDeMedicion {
  const otro = brazo === 0 ? 1 : 0;
  const brazos = r.brazos.map((b, j) => {
    if (j === brazo) return { ...b, campanas: on ? [...new Set([...b.campanas, id])] : b.campanas.filter((x) => x !== id) };
    if (j === otro && on) return { ...b, campanas: b.campanas.filter((x) => x !== id) };
    return b;
  }) as RecordatorioDeMedicion["brazos"];
  return { ...r, brazos };
}

/** Las campañas que se ofrecen para un recordatorio: las de su ronda primero, luego el resto. */
export function campanasParaRecordatorio(r: Pick<RecordatorioDeMedicion, "etiqueta" | "ronda">, catalogo: readonly CampanaCatalogo[]): CampanaCatalogo[] {
  const etiqueta = r.etiqueta.trim().toUpperCase();
  const deLaRonda = (c: CampanaCatalogo) => Boolean(c.ronda) && (c.ronda?.toUpperCase() === etiqueta || c.ronda?.toUpperCase() === `R${r.ronda ?? ""}`);
  return [...catalogo.filter(deLaRonda), ...catalogo.filter((c) => !deLaRonda(c))];
}

/** "2026-11-13T07:30" en hora de Lima (UTC-5, sin horario de verano) como instante. */
export function instanteDeLima(programado: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(programado.trim());
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]) + 5, Number(m[5]));
}

/** Las campañas enviadas desde el primer envío al correo personal; sin fecha, todas. */
export function campanasDesde(catalogo: readonly CampanaCatalogo[], desde: string): CampanaCatalogo[] {
  const t0 = instanteDeLima(desde);
  if (t0 == null) return [...catalogo];
  return catalogo.filter((c) => {
    const t = Date.parse(c.enviado);
    return Number.isNaN(t) || t >= t0;
  });
}

// ---- Gráficos ----------------------------------------------------------------------------

/** Colores de las series: los dos brazos de la casa y dos de la secuencia de datos; desde la quinta, con trazo. */
const COLORES = ["var(--pulso-data-brazo-a)", "var(--pulso-data-brazo-b)", "var(--pulso-data-seq-3)", "var(--pulso-data-seq-1)"] as const;
const TRAZOS = ["", "6 4", "2 3"] as const;

export function estiloDeSerie(i: number): { color: string; trazo: string } {
  return { color: COLORES[i % COLORES.length], trazo: TRAZOS[Math.floor(i / COLORES.length) % TRAZOS.length] };
}

/** Un tope "redondo" para el eje de porcentajes y sus marcas. */
export function escalaDePct(maximo: number): { tope: number; marcas: number[] } {
  const m = Math.max(maximo, 1);
  const pasos = [1, 2, 2.5, 5, 10, 20, 25, 50];
  const paso = pasos.find((p) => m / p <= 5) ?? 25;
  const tope = Math.min(100, Math.ceil(m / paso) * paso);
  const marcas: number[] = [];
  for (let v = 0; v <= tope + 1e-9; v += paso) marcas.push(Number(v.toFixed(2)));
  return { tope, marcas };
}

export type Lienzo = { ancho: number; alto: number; izq: number; der: number; arr: number; aba: number };

export const LIENZO_CURVAS: Lienzo = { ancho: 720, alto: 260, izq: 44, der: 12, arr: 12, aba: 30 };
export const HORAS_DE_LA_CURVA = 72;

/** El trazo SVG de una curva acumulada de 0 a 72 horas. */
export function trazoDeCurva(puntos: readonly { horas: number; pct: number }[], tope: number, l: Lienzo = LIENZO_CURVAS): string {
  const w = l.ancho - l.izq - l.der;
  const h = l.alto - l.arr - l.aba;
  const x = (horas: number) => l.izq + (Math.min(Math.max(horas, 0), HORAS_DE_LA_CURVA) / HORAS_DE_LA_CURVA) * w;
  const y = (pct: number) => l.arr + h - (Math.min(Math.max(pct, 0), tope) / (tope || 1)) * h;
  const ordenados = [...puntos].filter((p) => p.horas <= HORAS_DE_LA_CURVA).sort((a, b) => a.horas - b.horas);
  return ordenados.map((p, i) => `${i ? "L" : "M"}${x(p.horas).toFixed(1)} ${y(p.pct).toFixed(1)}`).join(" ");
}

export function xDeHoras(horas: number, l: Lienzo = LIENZO_CURVAS): number {
  return l.izq + (horas / HORAS_DE_LA_CURVA) * (l.ancho - l.izq - l.der);
}

export function yDePct(pct: number, tope: number, l: Lienzo = LIENZO_CURVAS): number {
  const h = l.alto - l.arr - l.aba;
  return l.arr + h - (pct / (tope || 1)) * h;
}

/** El máximo de las curvas de todas las series (para la escala compartida). */
export function maximoDeCurvas(series: readonly Pick<ResultadoDeSerie, "curva">[]): number {
  return series.reduce((m, s) => s.curva.reduce((mm, p) => Math.max(mm, p.pct), m), 0);
}

/** Alto relativo de cada barra del histograma (0 a 100) y la hora con más completas. */
export function barrasPorHora(por_hora: readonly number[]): { altos: number[]; pico: number | null; total: number } {
  const max = Math.max(0, ...por_hora);
  const total = por_hora.reduce((a, b) => a + b, 0);
  return {
    altos: por_hora.map((v) => (max > 0 ? (100 * v) / max : 0)),
    pico: max > 0 ? por_hora.indexOf(max) : null,
    total,
  };
}

/** "9 h" en el reloj de 24 horas, como el eje del histograma. */
export const rotuloDeHora = (h: number) => `${h} h`;

/** Los tramos de la barra apilada de por dónde entraron las completas. */
export function tramosDeVia(v: ViaDeEntrada): { id: "institucional" | "personal" | "sin_clic"; rotulo: string; n: number; pct: number }[] {
  return [
    { id: "institucional" as const, rotulo: "Correo institucional", n: v.institucional, pct: v.pct_institucional },
    { id: "personal" as const, rotulo: "Correo personal", n: v.personal, pct: v.pct_personal },
    { id: "sin_clic" as const, rotulo: "Sin clic", n: v.sin_clic, pct: v.pct_sin_clic },
  ];
}

/** ¿Una ventana mira menos horas de las que dice? La de 24 h con el envío todavía fresco. */
export function avisoDeVentana(r: Pick<ResultadoDeRecordatorio, "ventanas">): string {
  return r.ventanas.h24.completa ? "" : "Todavía no pasan 24 horas desde el envío.";
}

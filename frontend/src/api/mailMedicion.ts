// Material de campo > Correo > Seguimiento: medición de envíos. El flujo de
// respuesta por serie de campañas, las pruebas de horario por recordatorio y la
// prueba de canal (correo personal 80/20), sobre lo que se lee de Mailchimp y
// SurveyMonkey. Contrato congelado el 2026-11-20 (`contrato-medicion-envios.md`).
//
// Base: /api/recopiladores/mail-seguimiento/medicion. Ninguna respuesta trae
// correos, sólo conteos. Backend: api/R/collection_mail_medicion*.R y
// router_recopiladores_medicion.R.
//
// R serializa un vector de largo 1 como escalar, uno vacío como `{}` o `[]` y
// un NA como `null` o "NA": los normalizadores leen todo eso como ausente.

import { apiFetch, handle, headers } from "./core";
import { normalizeInicioDeJob, type InicioDeJob } from "./mailchimpSync";

const BASE = "/api/recopiladores/mail-seguimiento/medicion";

// ---------- Lectores defensivos ----------

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const uno = (v: unknown): unknown => (Array.isArray(v) && v.length === 1 ? v[0] : v);
const str = (v: unknown): string => {
  const x = uno(v);
  return typeof x === "string" ? (x === "NA" ? "" : x) : typeof x === "number" && Number.isFinite(x) ? String(x) : "";
};
const numOrNull = (v: unknown): number | null => {
  const x = uno(v);
  if (typeof x === "number" && Number.isFinite(x)) return x;
  if (typeof x === "string" && x.trim() && x !== "NA") {
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
  }
  return null;
};
const num = (v: unknown, porDefecto = 0): number => numOrNull(v) ?? porDefecto;
const bool = (v: unknown): boolean => uno(v) === true;
/** Lista de R: un arreglo, un escalar suelto (vector de largo 1) o nada (`{}`). */
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : v == null || (isRecord(v) && !Object.keys(v).length) ? [] : [v]);
const textos = (v: unknown): string[] => lista(v).map(str).map((s) => s.trim()).filter(Boolean);
const registros = (v: unknown): Record<string, unknown>[] => lista(v).filter(isRecord);
/** Un vector numérico de largo fijo (24 horas, 7 días): lo que falta va en cero. */
const vector = (v: unknown, largo: number): number[] => {
  const xs = lista(v).map((x) => num(x));
  return Array.from({ length: largo }, (_, i) => xs[i] ?? 0);
};

// ---------- Estado (GET /medicion) ----------

export type CampanaCatalogo = {
  id: string;
  titulo: string;
  /** ISO del envío. */
  enviado: string;
  /** "martes 17 de noviembre". */
  fecha: string;
  /** "8:00 p. m.". */
  hora: string;
  enviados: number | null;
  leida: boolean;
  destinatarios: number;
  clics: number;
  /** "R3" si el título nombra un recordatorio. */
  ronda: string | null;
};

export type ViaDeSerie = "" | "institucional" | "personal";

export type Serie = { id: string; nombre: string; campanas: string[]; via: ViaDeSerie; publico: string };

export type BrazoDeRecordatorio = { nombre: string; campanas: string[] };

export type RecordatorioDeMedicion = {
  ronda: number | null;
  etiqueta: string;
  brazos: [BrazoDeRecordatorio, BrazoDeRecordatorio];
  cruce: boolean;
};

export type CanalDeMedicion = {
  /** "2026-11-13T07:30", hora de Lima; vacío si falta. */
  desde: string;
  campanas: string[];
};

export type ColumnasImportadas = { token: string; publico: string; estrato: string; grupo: string; brazo: string };

export type Importado = {
  archivo: string;
  filas: number;
  duplicados: number;
  en: string;
  columnas: ColumnasImportadas;
};

export type ResumenDeMedicion = {
  personas_importadas: number;
  /** De la asignación importada: dentro de la prueba de horarios y en cada brazo del canal. */
  personas_en_prueba: number;
  brazo_personal: number;
  brazo_control: number;
  campanas_leidas: number;
  completas: number;
  referidas: number;
  por_leer: number;
};

export type EstadoMedicion = {
  catalogo: CampanaCatalogo[];
  series: Serie[];
  recordatorios: RecordatorioDeMedicion[];
  canal: CanalDeMedicion;
  encuestas: string[];
  variable: string;
  dominios: string[];
  /** "" = ahora. */
  corte: string;
  leido_en: string;
  importado: Importado | null;
  resumen: ResumenDeMedicion;
};

function normalizeCampanaCatalogo(r: Record<string, unknown>): CampanaCatalogo | null {
  const id = str(r.id).trim();
  if (!id) return null;
  const ronda = str(r.ronda).trim();
  return {
    id,
    titulo: str(r.titulo) || id,
    enviado: str(r.enviado).trim(),
    fecha: str(r.fecha),
    hora: str(r.hora),
    enviados: numOrNull(r.enviados),
    leida: bool(r.leida),
    destinatarios: num(r.destinatarios),
    clics: num(r.clics),
    ronda: ronda || null,
  };
}

const VIAS: readonly ViaDeSerie[] = ["institucional", "personal"];
const via = (v: unknown): ViaDeSerie => {
  const x = str(v).trim().toLowerCase() as ViaDeSerie;
  return VIAS.includes(x) ? x : "";
};

export function normalizeSerie(r: Record<string, unknown>): Serie | null {
  const id = str(r.id).trim();
  if (!id) return null;
  return { id, nombre: str(r.nombre).trim() || id, campanas: textos(r.campanas), via: via(r.via), publico: str(r.publico).trim() };
}

function normalizeBrazo(v: unknown): BrazoDeRecordatorio {
  const b = isRecord(v) ? v : {};
  return { nombre: str(b.nombre).trim(), campanas: textos(b.campanas) };
}

export function normalizeRecordatorio(r: Record<string, unknown>): RecordatorioDeMedicion {
  const brazos = lista(r.brazos);
  const ronda = numOrNull(r.ronda);
  return {
    ronda: ronda == null ? null : Math.round(ronda),
    etiqueta: str(r.etiqueta).trim(),
    brazos: [normalizeBrazo(brazos[0]), normalizeBrazo(brazos[1])],
    cruce: bool(r.cruce),
  };
}

function normalizeImportado(v: unknown): Importado | null {
  if (!isRecord(v) || !Object.keys(v).length) return null;
  const c = isRecord(v.columnas) ? v.columnas : {};
  return {
    archivo: str(v.archivo),
    filas: num(v.filas),
    duplicados: num(v.duplicados),
    en: str(v.en),
    columnas: { token: str(c.token), publico: str(c.publico), estrato: str(c.estrato), grupo: str(c.grupo), brazo: str(c.brazo) },
  };
}

export function normalizeEstadoMedicion(raw: unknown): EstadoMedicion {
  const r = isRecord(raw) ? raw : {};
  const canal = isRecord(r.canal) ? r.canal : {};
  const res = isRecord(r.resumen) ? r.resumen : {};
  return {
    catalogo: registros(r.catalogo).map(normalizeCampanaCatalogo).filter((c): c is CampanaCatalogo => c !== null),
    series: registros(r.series).map(normalizeSerie).filter((s): s is Serie => s !== null),
    recordatorios: registros(r.recordatorios).map(normalizeRecordatorio),
    canal: { desde: str(canal.desde).trim(), campanas: textos(canal.campanas) },
    encuestas: textos(r.encuestas),
    variable: str(r.variable).trim(),
    dominios: textos(r.dominios),
    corte: str(r.corte).trim(),
    leido_en: str(r.leido_en).trim(),
    importado: normalizeImportado(r.importado),
    resumen: {
      personas_importadas: num(res.personas_importadas),
      personas_en_prueba: num(res.personas_en_prueba),
      brazo_personal: num(res.brazo_personal),
      brazo_control: num(res.brazo_control),
      campanas_leidas: num(res.campanas_leidas),
      completas: num(res.completas),
      referidas: num(res.referidas),
      por_leer: num(res.por_leer),
    },
  };
}

// ---------- Importar asignación ----------

export type ImportacionDeAsignacion = {
  filas: number;
  duplicados: number;
  columnas: ColumnasImportadas;
  publicos: { publico: string; n: number }[];
  en_prueba: number;
  brazo_personal: number;
  brazo_control: number;
};

export function normalizeImportacion(raw: unknown): ImportacionDeAsignacion {
  const r = isRecord(raw) ? raw : {};
  const c = isRecord(r.columnas) ? r.columnas : {};
  const p = isRecord(r.publicos) ? r.publicos : {};
  return {
    filas: num(r.filas),
    duplicados: num(r.duplicados),
    columnas: { token: str(c.token), publico: str(c.publico), estrato: str(c.estrato), grupo: str(c.grupo), brazo: str(c.brazo) },
    publicos: Object.entries(p)
      .map(([publico, n]) => ({ publico, n: num(n) }))
      .filter((x) => x.publico && x.n > 0)
      .sort((a, b) => b.n - a.n || a.publico.localeCompare(b.publico)),
    en_prueba: num(r.en_prueba),
    brazo_personal: num(r.brazo_personal),
    brazo_control: num(r.brazo_control),
  };
}

// ---------- Leer (job) ----------

export type InicioDeLectura = InicioDeJob & { campanas: number; encuestas: number };

export function normalizeInicioDeLectura(raw: unknown): InicioDeLectura {
  const r = isRecord(raw) ? raw : {};
  return { ...normalizeInicioDeJob(raw), campanas: num(r.campanas), encuestas: num(r.encuestas) };
}

export type ResultadoDeLectura = { campanas: number; completas: number; catalogo: number; leido_en: string };

export function normalizeResultadoDeLectura(raw: unknown): ResultadoDeLectura {
  const r = isRecord(raw) ? raw : {};
  return { campanas: num(r.campanas), completas: num(r.completas), catalogo: num(r.catalogo), leido_en: str(r.leido_en) };
}

// ---------- Resultados ----------

export type VeredictoDeFila = "A" | "B" | "empate" | "sin_datos";
const VEREDICTOS: readonly VeredictoDeFila[] = ["A", "B", "empate", "sin_datos"];

/** Una comparación A contra B (un público o el total). Tasas en 0 a 100. */
export type FilaMedida = {
  publico: string;
  nA: number; xA: number; pctA: number | null;
  nB: number; xB: number; pctB: number | null;
  dif_pp: number | null; dif_li: number | null; dif_ls: number | null;
  veredicto: VeredictoDeFila;
  pocos_casos: boolean;
};

export function normalizeFilaMedida(raw: unknown): FilaMedida | null {
  if (!isRecord(raw) || !Object.keys(raw).length) return null;
  const v = str(raw.veredicto) as VeredictoDeFila;
  return {
    publico: str(raw.publico),
    nA: num(raw.nA), xA: num(raw.xA), pctA: numOrNull(raw.pctA),
    nB: num(raw.nB), xB: num(raw.xB), pctB: numOrNull(raw.pctB),
    dif_pp: numOrNull(raw.dif_pp), dif_li: numOrNull(raw.dif_li), dif_ls: numOrNull(raw.dif_ls),
    veredicto: VEREDICTOS.includes(v) ? v : "sin_datos",
    pocos_casos: bool(raw.pocos_casos),
  };
}

const filasMedidas = (v: unknown) => lista(v).map(normalizeFilaMedida).filter((f): f is FilaMedida => f !== null);

export type MetodoDePrueba = "cmh" | "fisher" | "";

export type VentanaDeRecordatorio = {
  horas: number;
  /** `false`: todavía no pasan esas horas desde el envío de algún brazo. */
  completa: boolean;
  total: FilaMedida | null;
  publicos: FilaMedida[];
  metodo: MetodoDePrueba;
  metodo_txt: string;
  or: number | null;
  or_li: number | null;
  or_ls: number | null;
  /** Nombre del brazo a cuyo favor va la razón de odds. */
  or_favor: string;
  p: number | null;
  p_txt: string;
  ganador: string;
};

function normalizeVentana(raw: unknown, horas: number): VentanaDeRecordatorio {
  const v = isRecord(raw) ? raw : {};
  const metodo = str(v.metodo);
  return {
    horas: num(v.horas, horas),
    completa: bool(v.completa),
    total: normalizeFilaMedida(v.total),
    publicos: filasMedidas(v.publicos),
    metodo: metodo === "cmh" || metodo === "fisher" ? metodo : "",
    metodo_txt: str(v.metodo_txt).trim(),
    or: numOrNull(v.or),
    or_li: numOrNull(v.or_li),
    or_ls: numOrNull(v.or_ls),
    or_favor: str(v.or_favor).trim(),
    p: numOrNull(v.p),
    p_txt: str(v.p_txt).trim(),
    ganador: str(v.ganador).trim(),
  };
}

export type CampanaDeBrazo = { id: string; titulo: string; hora: string; destinatarios: number };

export type ResultadoDeRecordatorio = {
  ronda: number;
  etiqueta: string;
  comparable: boolean;
  motivo: string;
  brazoA: string;
  brazoB: string;
  horaA: string;
  horaB: string;
  fecha: string;
  dia: string;
  ventanas: { h2: VentanaDeRecordatorio; h24: VentanaDeRecordatorio };
  curva: { horas: number; pctA: number; pctB: number }[];
  excluidos: { publico: string; motivo: string }[];
  campanas: [CampanaDeBrazo[], CampanaDeBrazo[]];
  descartados: { en_ambos: number; fuera_de_la_prueba: number; completas_previas: number };
  horas_alcanzadas: number;
  cruce: boolean;
};

const campanasDeBrazo = (v: unknown): CampanaDeBrazo[] => registros(v)
  .map((c) => ({ id: str(c.id).trim(), titulo: str(c.titulo), hora: str(c.hora), destinatarios: num(c.destinatarios) }))
  .filter((c) => c.id);

function normalizeResultadoDeRecordatorio(r: Record<string, unknown>): ResultadoDeRecordatorio {
  const v = isRecord(r.ventanas) ? r.ventanas : {};
  const cs = lista(r.campanas);
  const d = isRecord(r.descartados) ? r.descartados : {};
  const ronda = Math.round(num(r.ronda));
  return {
    ronda,
    etiqueta: str(r.etiqueta).trim() || `R${ronda}`,
    comparable: bool(r.comparable),
    motivo: str(r.motivo).trim(),
    brazoA: str(r.brazoA).trim(),
    brazoB: str(r.brazoB).trim(),
    horaA: str(r.horaA),
    horaB: str(r.horaB),
    fecha: str(r.fecha),
    dia: str(r.dia),
    ventanas: { h2: normalizeVentana(v.h2, 2), h24: normalizeVentana(v.h24, 24) },
    curva: registros(r.curva).map((c) => ({ horas: num(c.horas), pctA: num(c.pctA), pctB: num(c.pctB) })),
    excluidos: registros(r.excluidos).map((e) => ({ publico: str(e.publico), motivo: str(e.motivo) })).filter((e) => e.publico),
    campanas: [campanasDeBrazo(cs[0]), campanasDeBrazo(cs[1])],
    descartados: { en_ambos: num(d.en_ambos), fuera_de_la_prueba: num(d.fuera_de_la_prueba), completas_previas: num(d.completas_previas) },
    horas_alcanzadas: num(r.horas_alcanzadas),
    cruce: bool(r.cruce),
  };
}

export type ResultadoDeSerie = {
  id: string;
  nombre: string;
  campanas: string[];
  envios: number;
  via: string;
  publico: string;
  n: number;
  k: number;
  pct: number | null;
  k2: number;
  pct2: number | null;
  k24: number;
  pct24: number | null;
  con_clic: number;
  pct_clic: number | null;
  sin_clic: number;
  mediana_h: number | null;
  en_2h_de_las_completas: number | null;
  /** 0 a 72 horas desde el envío. */
  curva: { horas: number; pct: number }[];
  hora_del_dia: number[];
  /** Domingo primero. */
  dia_semana: number[];
  horas_envio: string[];
};

function normalizeResultadoDeSerie(r: Record<string, unknown>): ResultadoDeSerie | null {
  const id = str(r.id).trim();
  if (!id) return null;
  return {
    id,
    nombre: str(r.nombre).trim() || id,
    campanas: textos(r.campanas),
    envios: num(r.envios),
    via: str(r.via),
    publico: str(r.publico),
    n: num(r.n),
    k: num(r.k),
    pct: numOrNull(r.pct),
    k2: num(r.k2),
    pct2: numOrNull(r.pct2),
    k24: num(r.k24),
    pct24: numOrNull(r.pct24),
    con_clic: num(r.con_clic),
    pct_clic: numOrNull(r.pct_clic),
    sin_clic: num(r.sin_clic),
    mediana_h: numOrNull(r.mediana_h),
    en_2h_de_las_completas: numOrNull(r.en_2h_de_las_completas),
    curva: registros(r.curva)
      .map((c) => ({ horas: num(c.horas), pct: num(c.pct) }))
      .sort((a, b) => a.horas - b.horas),
    hora_del_dia: vector(r.hora_del_dia, 24),
    dia_semana: vector(r.dia_semana, 7),
    horas_envio: textos(r.horas_envio),
  };
}

export type ComparacionDeSeries = { a: string; b: string; dif_pp: number | null; or: number | null; or_favor: string; p: number | null; p_txt: string };

export type ViaDeEntrada = {
  institucional: number;
  personal: number;
  sin_clic: number;
  total: number;
  pct_institucional: number;
  pct_personal: number;
  pct_sin_clic: number;
};

const normalizeVia = (v: unknown): ViaDeEntrada => {
  const x = isRecord(v) ? v : {};
  return {
    institucional: num(x.institucional),
    personal: num(x.personal),
    sin_clic: num(x.sin_clic),
    total: num(x.total),
    pct_institucional: num(x.pct_institucional),
    pct_personal: num(x.pct_personal),
    pct_sin_clic: num(x.pct_sin_clic),
  };
};

export type PruebaDeCanal =
  | { hay: false; motivo: string }
  | {
    hay: true;
    desde: string;
    desde_txt: string;
    dias: number | null;
    total: FilaMedida | null;
    publicos: FilaMedida[];
    metodo: string;
    metodo_txt: string;
    or: number | null;
    or_favor: string;
    p: number | null;
    p_txt: string;
    via_personal: ViaDeEntrada;
    via_control: ViaDeEntrada;
    completas_previas: number;
  };

export function normalizeCanal(raw: unknown): PruebaDeCanal {
  const c = isRecord(raw) ? raw : {};
  if (!bool(c.hay)) return { hay: false, motivo: str(c.motivo).trim() };
  return {
    hay: true,
    desde: str(c.desde),
    desde_txt: str(c.desde_txt),
    dias: numOrNull(c.dias),
    total: normalizeFilaMedida(c.total),
    publicos: filasMedidas(c.publicos),
    metodo: str(c.metodo),
    metodo_txt: str(c.metodo_txt).trim(),
    or: numOrNull(c.or),
    or_favor: str(c.or_favor).trim(),
    p: numOrNull(c.p),
    p_txt: str(c.p_txt).trim(),
    via_personal: normalizeVia(c.via_personal),
    via_control: normalizeVia(c.via_control),
    completas_previas: num(c.completas_previas),
  };
}

/** Efecto de un recordatorio, orientado: tasa de la hora más tarde menos la de la más temprana. */
export type EfectoDeRecordatorio = {
  etiqueta: string;
  temprana: string;
  tarde: string;
  pct_temprana: number | null;
  pct_tarde: number | null;
  /** Puntos porcentuales, con su intervalo del 95 %. */
  dif: number | null;
  li: number | null;
  ls: number | null;
  /** Cambio porcentual de la tasa de la hora más tarde frente a la más temprana. */
  relativo: number | null;
  p: number | null;
  /** Holm, sobre todos los recordatorios comparados. */
  p_holm: number | null;
  /** Diferencia mínima detectable, en puntos (80 % de potencia, 5 % de significación). */
  dmd: number | null;
  completa: boolean;
};

export type FranjaCombinada = {
  franja_temprana: string;
  franja_tarde: string;
  publico: string;
  recordatorios: string[];
  pct_temprana: number | null;
  pct_tarde: number | null;
  dif: number | null;
  li: number | null;
  ls: number | null;
  p: number | null;
  p_holm: number | null;
};

export type RendimientoDeRecordatorio = {
  etiqueta: string;
  fecha: string;
  destinatarios: number;
  completas_24: number;
  tasa_24: number | null;
  completa_24: boolean;
  atribuidas: number;
  parte_atribuidas: number | null;
  cambio_relativo: number | null;
};

export type AnalisisMedicion = {
  efectos: EfectoDeRecordatorio[];
  efectos_2h: EfectoDeRecordatorio[];
  franjas: FranjaCombinada[];
  franjas_publico: FranjaCombinada[];
  rendimiento: RendimientoDeRecordatorio[];
};

const efectos = (v: unknown): EfectoDeRecordatorio[] => registros(v).map((e) => ({
  etiqueta: str(e.etiqueta).trim(), temprana: str(e.temprana).trim(), tarde: str(e.tarde).trim(),
  pct_temprana: numOrNull(e.pct_temprana), pct_tarde: numOrNull(e.pct_tarde),
  dif: numOrNull(e.dif), li: numOrNull(e.li), ls: numOrNull(e.ls), relativo: numOrNull(e.relativo),
  p: numOrNull(e.p), p_holm: numOrNull(e.p_holm), dmd: numOrNull(e.dmd), completa: bool(e.completa),
})).filter((e) => e.etiqueta);

const franjas = (v: unknown): FranjaCombinada[] => registros(v).map((f) => ({
  franja_temprana: str(f.franja_temprana), franja_tarde: str(f.franja_tarde), publico: str(f.publico),
  recordatorios: textos(f.recordatorios), pct_temprana: numOrNull(f.pct_temprana), pct_tarde: numOrNull(f.pct_tarde),
  dif: numOrNull(f.dif), li: numOrNull(f.li), ls: numOrNull(f.ls), p: numOrNull(f.p), p_holm: numOrNull(f.p_holm),
})).filter((f) => f.franja_temprana && f.franja_tarde);

export function normalizeAnalisis(raw: unknown): AnalisisMedicion {
  const a = isRecord(raw) ? raw : {};
  return {
    efectos: efectos(a.efectos),
    efectos_2h: efectos(a.efectos_2h),
    franjas: franjas(a.franjas),
    franjas_publico: franjas(a.franjas_publico),
    rendimiento: registros(a.rendimiento).map((r) => ({
      etiqueta: str(r.etiqueta).trim(), fecha: str(r.fecha), destinatarios: num(r.destinatarios),
      completas_24: num(r.completas_24), tasa_24: numOrNull(r.tasa_24), completa_24: bool(r.completa_24),
      atribuidas: num(r.atribuidas), parte_atribuidas: numOrNull(r.parte_atribuidas), cambio_relativo: numOrNull(r.cambio_relativo),
    })).filter((r) => r.etiqueta),
  };
}

export type ResultadosMedicion = {
  corte: string;
  corte_txt: string;
  recordatorios: ResultadoDeRecordatorio[];
  series: ResultadoDeSerie[];
  comparaciones: ComparacionDeSeries[];
  canal: PruebaDeCanal;
  hora_del_dia: { total: number; por_hora: number[]; laborables: number[]; fin_de_semana: number[]; horas_de_envio: number[] };
  atribucion: { completas: number; por_clic: number; sin_clic: number; sin_envio: number };
  dominios: string[];
  analisis: AnalisisMedicion;
  conclusiones: string[];
};

export function normalizeResultadosMedicion(raw: unknown): ResultadosMedicion {
  const r = isRecord(raw) ? raw : {};
  const h = isRecord(r.hora_del_dia) ? r.hora_del_dia : {};
  const a = isRecord(r.atribucion) ? r.atribucion : {};
  return {
    corte: str(r.corte),
    corte_txt: str(r.corte_txt),
    recordatorios: registros(r.recordatorios).map(normalizeResultadoDeRecordatorio),
    series: registros(r.series).map(normalizeResultadoDeSerie).filter((s): s is ResultadoDeSerie => s !== null),
    comparaciones: registros(r.comparaciones).map((c) => ({
      a: str(c.a), b: str(c.b), dif_pp: numOrNull(c.dif_pp), or: numOrNull(c.or), or_favor: str(c.or_favor).trim(),
      p: numOrNull(c.p), p_txt: str(c.p_txt).trim(),
    })).filter((c) => c.a && c.b),
    canal: normalizeCanal(r.canal),
    hora_del_dia: {
      total: num(h.total),
      por_hora: vector(h.por_hora, 24),
      laborables: vector(h.laborables, 24),
      fin_de_semana: vector(h.fin_de_semana, 24),
      horas_de_envio: lista(h.horas_de_envio).map((x) => num(x)),
    },
    atribucion: { completas: num(a.completas), por_clic: num(a.por_clic), sin_clic: num(a.sin_clic), sin_envio: num(a.sin_envio) },
    dominios: textos(r.dominios),
    analisis: normalizeAnalisis(r.analisis),
    conclusiones: textos(r.conclusiones),
  };
}

// ---------- Llamadas ----------

const conCuerpo = (method: "POST" | "PUT", url: string, body: unknown = {}) => apiFetch(url, {
  method,
  headers: headers({ "Content-Type": "application/json" }),
  body: JSON.stringify(body),
});

export async function apiMedicion(): Promise<EstadoMedicion> {
  return normalizeEstadoMedicion(await handle<unknown>(await apiFetch(BASE, { headers: headers() })));
}

/** Cada clave presente reemplaza la guardada; las ausentes no se tocan. */
export type CambioDeMedicion = {
  series?: Serie[];
  recordatorios?: RecordatorioDeMedicion[];
  canal?: CanalDeMedicion;
  encuestas?: string[];
  variable?: string;
  dominios?: string[];
  corte?: string;
};

export async function apiGuardarMedicion(cambio: CambioDeMedicion): Promise<EstadoMedicion> {
  return normalizeEstadoMedicion(await handle<unknown>(await conCuerpo("PUT", BASE, cambio)));
}

/** Asignación hecha fuera de la app: CSV, XLSX o RDS en la parte `file`. */
export async function apiImportarAsignacion(archivo: File): Promise<ImportacionDeAsignacion> {
  const fd = new FormData();
  fd.append("file", archivo, archivo.name);
  return normalizeImportacion(await handle<unknown>(await apiFetch(`${BASE}/importar`, { method: "POST", headers: headers(), body: fd })));
}

/** Recordatorios desde el plan de la prueba de horarios (los borradores ya creados). */
export async function apiRecordatoriosDesdePlan(): Promise<EstadoMedicion> {
  return normalizeEstadoMedicion(await handle<unknown>(await conCuerpo("POST", `${BASE}/desde-plan`)));
}

/** Destinatarios, clics y completas (job); el resultado se lee con `normalizeResultadoDeLectura`. */
export async function apiLeerMedicion(input: { todas?: boolean } = {}): Promise<InicioDeLectura> {
  return normalizeInicioDeLectura(await handle<unknown>(await conCuerpo("POST", `${BASE}/leer`, input)));
}

export async function apiResultadosMedicion(): Promise<ResultadosMedicion> {
  return normalizeResultadosMedicion(await handle<unknown>(await apiFetch(`${BASE}/resultados`, { headers: headers() })));
}

export type CriterioDeSeries = "via" | "publico" | "recordatorio" | "hora" | "dia";

/** Series propuestas por un criterio; no las guarda. */
export async function apiSeriesRapidas(input: { campanas: string[]; por: CriterioDeSeries }): Promise<Serie[]> {
  const r = await handle<unknown>(await conCuerpo("POST", `${BASE}/series-rapidas`, input));
  return registros(isRecord(r) ? r.series : null).map(normalizeSerie).filter((s): s is Serie => s !== null);
}

/** El informe de las pruebas en PDF: `{file_id, filename}`, para el kit de entregables. */
export async function apiInformeDeMedicion(): Promise<unknown> {
  return handle<unknown>(await conCuerpo("POST", `${BASE}/informe`));
}

// Telefónica › Supervisión (ADR 0155 §2, etapa 6): los cortes de supervisión sin React.
//
// Un corte cubre las encuestas de unos días (fechas ISO inclusivas). Su nombre se deriva del orden
// por fecha inicial ("Corte I", "Corte II"...) y siempre va con sus fechas; nunca "Ronda N". Dos
// cortes no se cruzan: cada encuesta va en un solo corte. El estado lo calcula el backend al leer;
// si no llega, se calcula aquí con la fecha de hoy, que se inyecta para poder probarlo.

import type { ChromeStatusTone } from "../../../components/ModuleCommandBar";
import type { CasoDeSupervision, CorteDeSupervision, EstadoDeCorte } from "../../../api/materialTelefonicaSupervision";
import { fechaCorta as fechaCortaApp, rangoDeFechas } from "../../../lib/formatoFecha";

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const DIA_MS = 86_400_000;

/** Milisegundos UTC de una fecha ISO; `null` si no es una fecha real. */
function aMs(iso: string): number | null {
  const m = ISO.exec(iso);
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(ms);
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]) ? ms : null;
}

function deMs(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function esFechaValida(iso: string): boolean {
  return aMs(iso) !== null;
}

/** Hoy en la zona del equipo, como fecha ISO. */
export function hoyIso(ahora: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${ahora.getFullYear()}-${p(ahora.getMonth() + 1)}-${p(ahora.getDate())}`;
}

export function sumarDias(iso: string, dias: number): string {
  const ms = aMs(iso);
  return ms === null ? iso : deMs(ms + dias * DIA_MS);
}

/** "2026-11-26" pasa a "26 nov" (`lib/formatoFecha`). */
export function fechaCorta(iso: string): string {
  return ISO.test(iso) ? fechaCortaApp(iso) : iso;
}

/** "26 al 28 nov", "30 nov al 2 dic". */
export function rangoCorto(corte: Pick<CorteDeSupervision, "desde" | "hasta">): string {
  return rangoDeFechas(corte.desde, corte.hasta);
}

const ROMANOS: ReadonlyArray<[number, string]> = [
  [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
  [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
];

export function romano(n: number): string {
  let resto = Math.max(1, Math.trunc(n));
  let out = "";
  for (const [valor, letra] of ROMANOS) {
    while (resto >= valor) {
      out += letra;
      resto -= valor;
    }
  }
  return out;
}

export type CorteConNombre = CorteDeSupervision & { nombre: string };

/** Los cortes en orden de fecha inicial; el nombre es el del backend o, si no llegó, el de ese orden. */
export function nombrarCortes(cortes: readonly CorteDeSupervision[]): CorteConNombre[] {
  return [...cortes]
    .sort((a, b) => a.desde.localeCompare(b.desde) || a.hasta.localeCompare(b.hasta))
    .map((c, i) => ({ ...c, nombre: c.nombre || `Corte ${romano(i + 1)}` }));
}

/** "Corte II, encuestas del 26-11 al 28-11". */
export function tituloDelCorte(corte: CorteConNombre): string {
  return `${corte.nombre}, encuestas del ${rangoCorto(corte)}`;
}

export const AVISO_FECHAS_FALTAN = "Faltan las fechas del corte";
export const AVISO_FECHAS_AL_REVES = "La fecha final va después de la inicial";

export type ValidacionDeCorte =
  | { ok: true; corte: Pick<CorteDeSupervision, "id" | "desde" | "hasta"> }
  | { ok: false; aviso: string };

/** Fechas inclusivas: un corte de un solo día vale; el que se cruza con otro, no. */
export function validarCorteNuevo(desde: string, hasta: string, cortes: readonly CorteDeSupervision[]): ValidacionDeCorte {
  const a = aMs(desde);
  const b = aMs(hasta);
  if (a === null || b === null) return { ok: false, aviso: AVISO_FECHAS_FALTAN };
  if (b < a) return { ok: false, aviso: AVISO_FECHAS_AL_REVES };
  const cruce = nombrarCortes(cortes).find((k) => {
    const ka = aMs(k.desde);
    const kb = aMs(k.hasta);
    return ka !== null && kb !== null && !(b < ka || a > kb);
  });
  if (cruce) return { ok: false, aviso: `Esas fechas se cruzan con el ${cruce.nombre}: cada encuesta va en un solo corte` };
  return { ok: true, corte: { id: `corte-${desde}`, desde, hasta } };
}

/** Las fechas que propone el formulario: tres días desde el día después del último corte (o desde hoy). */
export function fechasPorDefecto(cortes: readonly CorteDeSupervision[], hoy: string): { desde: string; hasta: string } {
  const ultimo = nombrarCortes(cortes).reduce<string>((m, c) => (c.hasta > m ? c.hasta : m), "");
  const siguiente = ultimo ? sumarDias(ultimo, 1) : hoy;
  const desde = siguiente > hoy ? siguiente : hoy;
  return { desde, hasta: sumarDias(desde, 2) };
}

/**
 * El estado por fechas: antes de empezar, próximo; mientras corre, encuestas en curso; cerrado, espera
 * la selección de Monitoreo hasta que hay casos, y queda generada cuando la base ya se construyó.
 */
export function estadoCalculado(corte: Pick<CorteDeSupervision, "desde" | "hasta" | "casos" | "generada">, hoy: string): EstadoDeCorte {
  if (hoy < corte.desde) return "proximo";
  if (hoy <= corte.hasta) return "en_curso";
  if (corte.generada) return "generada";
  return corte.casos === null ? "esperando" : "lista";
}

/** El rótulo del backend (`estado_texto`); sin él, el de la casa para el estado vigente. */
export function rotuloDelEstado(corte: Pick<CorteDeSupervision, "estado_texto">, estado: EstadoDeCorte): string {
  return corte.estado_texto || ROTULO_DE_ESTADO[estado];
}

/** El que manda el backend; si no llegó, el calculado. */
export function estadoDelCorte(corte: CorteDeSupervision, hoy: string): EstadoDeCorte {
  return corte.estado ?? estadoCalculado(corte, hoy);
}

export const ROTULO_DE_ESTADO: Readonly<Record<EstadoDeCorte, string>> = {
  proximo: "Próximo",
  en_curso: "Encuestas en curso",
  esperando: "Esperando la selección de Monitoreo",
  lista: "Lista para generar",
  generada: "Generada",
  subida: "Subida a Drive",
};

export const TONO_DE_ESTADO: Readonly<Record<EstadoDeCorte, ChromeStatusTone>> = {
  proximo: "neutral",
  en_curso: "info",
  esperando: "warn",
  lista: "warn",
  generada: "success",
  subida: "success",
};

/** El orden de la leyenda; "Subida a Drive" solo aparece si algún corte lo está (etapa 7). */
export const ORDEN_DE_ESTADOS: readonly EstadoDeCorte[] = ["subida", "generada", "lista", "esperando", "en_curso", "proximo"];

export function estadosDeLaLeyenda(presentes: readonly EstadoDeCorte[]): EstadoDeCorte[] {
  return ORDEN_DE_ESTADOS.filter((e) => e !== "subida" || presentes.includes("subida"));
}

/**
 * Las fechas de un corte se cambian, o el corte se quita, mientras Monitoreo no eligió sus casos ni se generó su base:
 * es la misma regla que aplica el backend (E_COLLECTION_TELEFONICA_SUPERVISION_CORTE_EN_USO).
 */
export function sePuedeEditar(corte: Pick<CorteDeSupervision, "casos" | "generada">, estado: EstadoDeCorte): boolean {
  return (estado === "proximo" || estado === "en_curso" || estado === "esperando") && corte.casos === null && !corte.generada;
}

/** Con casos elegidos, la base se puede generar. */
export function sePuedeGenerar(corte: CorteDeSupervision, estado: EstadoDeCorte): boolean {
  return (estado === "lista" || estado === "generada" || estado === "subida") && (corte.casos ?? 0) > 0;
}

// ---- Cronograma -------------------------------------------------------------------------------------

const DIAS_DE_LA_SEMANA = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/** `rotulo` es "lu 23-11"; `dia` y `fecha` son sus dos partes, que la cabecera apila para caber en compacto. */
export type DiaDelCronograma = { iso: string; rotulo: string; dia: string; fecha: string; finDeSemana: boolean; hoy: boolean };

/**
 * Un día por columna, desde el primer corte (o hoy) hasta el último (o hoy), con al menos `minimo`
 * días para que un solo corte corto no ocupe todo el ancho.
 */
export function diasDelCronograma(cortes: readonly CorteDeSupervision[], hoy: string, minimo = 14): DiaDelCronograma[] {
  const fechas = [hoy, ...cortes.flatMap((c) => [c.desde, c.hasta])].filter(esFechaValida).sort();
  if (!fechas.length) return [];
  const inicio = fechas[0];
  let fin = fechas[fechas.length - 1];
  const largo = Math.round(((aMs(fin) ?? 0) - (aMs(inicio) ?? 0)) / DIA_MS) + 1;
  if (largo < minimo) fin = sumarDias(inicio, minimo - 1);
  const dias: DiaDelCronograma[] = [];
  for (let iso = inicio; iso <= fin; iso = sumarDias(iso, 1)) {
    const dow = new Date(aMs(iso) ?? 0).getUTCDay();
    const dia = DIAS_DE_LA_SEMANA[dow];
    dias.push({ iso, rotulo: `${dia} ${fechaCorta(iso)}`, dia, fecha: fechaCorta(iso), finDeSemana: dow === 0 || dow === 6, hoy: iso === hoy });
  }
  return dias;
}

/** Las columnas (desde 0) que ocupa el corte en el cronograma. */
export function columnasDelCorte(corte: Pick<CorteDeSupervision, "desde" | "hasta">, dias: readonly DiaDelCronograma[]): { inicio: number; fin: number } {
  const inicio = Math.max(0, dias.findIndex((d) => d.iso >= corte.desde));
  let fin = dias.length - 1;
  for (let i = dias.length - 1; i >= 0; i -= 1) {
    if (dias[i].iso <= corte.hasta) { fin = i; break; }
  }
  return { inicio, fin: Math.max(inicio, fin) };
}

// ---- Casos y motivos --------------------------------------------------------------------------------

/** Los sospechosos de un operador, con sus motivos y cuántos quedan en la base. */
export type GrupoDeSospechosos = {
  operador: string;
  casos: CasoDeSupervision[];
  elegidos: number;
  /** Los motivos distintos del grupo, en el orden en que aparecen. */
  motivos: string[];
};

/** Los sospechosos por operador, primero el que tiene más; el empate se ordena por nombre. */
export function agruparSospechosos(casos: readonly CasoDeSupervision[]): GrupoDeSospechosos[] {
  const grupos = new Map<string, CasoDeSupervision[]>();
  for (const c of casos) {
    if (c.motivo !== "sospecha") continue;
    const operador = c.responsable || "Sin operador";
    grupos.set(operador, [...(grupos.get(operador) ?? []), c]);
  }
  return [...grupos.entries()]
    .map(([operador, lista]) => ({
      operador,
      casos: lista,
      elegidos: lista.filter((c) => c.supervisar).length,
      motivos: [...new Set(lista.map((c) => c.detalle).filter(Boolean))],
    }))
    .sort((a, b) => b.casos.length - a.casos.length || a.operador.localeCompare(b.operador, "es"));
}

// ---- Base del supervisor ----------------------------------------------------------------------------

/** Las columnas que llena el supervisor: al final, fijas y con este nombre, porque Monitoreo las lee. */
export const COLUMNAS_DEL_SUPERVISOR = [
  "¿Entra en supervisión?",
  "Responsable de la supervisión",
  "Status de la supervisión",
  "Intentos de supervisión",
  "Fecha de supervisión",
  "Observaciones de supervisión",
  "Status final",
] as const;

export type GrupoDeLaBase = "cliente" | "barrido" | "plataforma" | "supervisor";

export const ROTULO_DE_GRUPO_DE_LA_BASE: Readonly<Record<GrupoDeLaBase, string>> = {
  cliente: "Base del cliente",
  barrido: "Del barrido",
  plataforma: "De la plataforma",
  supervisor: "La llena el supervisor",
};

export type ColumnaDeLaBase = { nombre: string; grupo: GrupoDeLaBase; protegida: boolean };

/**
 * Las columnas de la base en su orden: la llave, las del barrido elegidas, las de la plataforma y al
 * final las del supervisor. Una columna del barrido que viene de la base del cliente se reconoce por
 * su grupo en el libro (`deLaBase`); las que llena el supervisor son las únicas sin proteger.
 */
export function columnasDeLaBase(
  llave: string,
  barrido: readonly string[],
  plataforma: readonly string[],
  deLaBase: (columna: string) => boolean,
): ColumnaDeLaBase[] {
  const vistas = new Set<string>();
  const out: ColumnaDeLaBase[] = [];
  const poner = (nombre: string, grupo: GrupoDeLaBase) => {
    if (!nombre || vistas.has(nombre)) return;
    vistas.add(nombre);
    out.push({ nombre, grupo, protegida: grupo !== "supervisor" });
  };
  poner(llave, "cliente");
  // Salen de la selección de Monitoreo y van siempre (`.msup_columnas_de_la_base`).
  poner("Enumerador", "barrido");
  poner("Fecha de la llamada", "barrido");
  for (const c of barrido) poner(c, deLaBase(c) ? "cliente" : "barrido");
  for (const c of plataforma) poner(c, "plataforma");
  for (const c of COLUMNAS_DEL_SUPERVISOR) poner(c, "supervisor");
  return out;
}

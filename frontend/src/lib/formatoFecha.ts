// Formato único de fechas de la app (es-PE), sin Intl: el ICU reducido de algunos entornos de Node y Electron
// daría otro texto. Una fecha se escribe siempre igual en todas las superficies:
//
//   fechaCorta("2026-12-10")           → "10 dic"
//   fechaDia("2026-12-10")             → "jue 10 dic"
//   fechaYHora("2026-12-06T16:53")     → "6 dic, 16:53"            (cortes y registros)
//   fechaConHora("2026-12-06T16:53")   → "dom 6 dic, 16:53"        (envíos y citas, donde importa el día)
//   fechaCompleta("2026-12-06T16:53")  → "6 de diciembre de 2026, 16:53"  (al pasar el cursor)
//   fechaLarga("2026-12-10")           → "jueves 10 de diciembre"
//   fechaConAnio("2026-11-15")         → "15 nov 2026"
//   rangoDeFechas("2026-12-06", "2026-12-08") → "6 al 8 dic"
//
// El año se agrega solo cuando no es el de `hoy` (salvo en `fechaConAnio`, que siempre lo lleva). Una fecha sola
// ("AAAA-MM-DD") se lee como día local; un instante con hora se pasa a la hora del equipo. Lo que no se puede leer
// devuelve "" para que la superficie decida su vacío. En una interfaz, `components/Fecha` escribe la forma corta y deja
// la completa en su ayuda.

const DIAS_CORTOS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"] as const;
const DIAS_LARGOS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"] as const;
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"] as const;
const MESES_LARGOS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre",
] as const;

const SOLO_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
const FECHA_Y_HORA_LOCAL = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/;

type Entrada = string | Date | null | undefined;

/** El día de hoy para decidir si se escribe el año. Las pruebas lo fijan (`pruebas.setup.ts`). */
export const reloj = { hoy: () => new Date() };

/** La fecha como `Date` local, o `null` si no se puede leer. */
export function leerFecha(valor: Entrada): Date | null {
  if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? null : valor;
  if (!valor) return null;
  const texto = valor.trim();
  const solo = SOLO_FECHA.exec(texto);
  if (solo) {
    const [a, m, d] = [Number(solo[1]), Number(solo[2]), Number(solo[3])];
    const fecha = new Date(a, m - 1, d);
    return fecha.getMonth() === m - 1 && fecha.getDate() === d ? fecha : null;
  }
  // "AAAA-MM-DDTHH:MM" sin zona es hora local (lo que dan los <input type="datetime-local">).
  const local = FECHA_Y_HORA_LOCAL.exec(texto);
  if (local) {
    const fecha = new Date(Number(local[1]), Number(local[2]) - 1, Number(local[3]), Number(local[4]), Number(local[5]));
    return Number.isNaN(fecha.getTime()) ? null : fecha;
  }
  // Un texto sin año ("16 nov, 18:10", ya escrito) se leería en 2001, y "10/11/2026" como 11 de octubre.
  if (!/\d{4}/.test(texto) || /^\d{1,2}[/-]\d{1,2}[/-]/.test(texto)) return null;
  const fecha = new Date(texto);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

/** Lima va en UTC−5 todo el año: no tiene horario de verano. */
const DESFASE_LIMA_MS = 5 * 3_600_000;

/**
 * El mismo instante leído en el reloj de Lima, para los cortes y las lecturas del campo. Una marca sin zona
 * ("2026-11-16 18:10") ya es hora de Lima, y una con zona ("...T23:10:00Z") se pasa a ella. No depende del huso del
 * equipo ni del ICU del entorno.
 */
export function enLima(valor: string | null | undefined): string | null {
  const texto = String(valor ?? "").trim();
  const fecha = leerFecha(texto);
  if (!fecha) return null;
  if (!/([zZ]|[+-]\d{2}:?\d{2})$/.test(texto) || SOLO_FECHA.test(texto)) return texto;
  return new Date(fecha.getTime() - DESFASE_LIMA_MS).toISOString().slice(0, 16);
}

const esSoloFecha = (valor: Entrada) => typeof valor === "string" && SOLO_FECHA.test(valor.trim());

function conAnio(base: string, fecha: Date, hoy: Date): string {
  return fecha.getFullYear() === hoy.getFullYear() ? base : `${base} ${fecha.getFullYear()}`;
}

const dos = (n: number) => String(n).padStart(2, "0");

/** "10 dic" (con el año si no es el de `hoy`). */
export function fechaCorta(valor: Entrada, hoy: Date = reloj.hoy()): string {
  const f = leerFecha(valor);
  return f ? conAnio(`${f.getDate()} ${MESES_CORTOS[f.getMonth()]}`, f, hoy) : "";
}

/** "jue 10 dic" (con el año si no es el de `hoy`). */
export function fechaDia(valor: Entrada, hoy: Date = reloj.hoy()): string {
  const f = leerFecha(valor);
  return f ? `${DIAS_CORTOS[f.getDay()]} ${fechaCorta(f, hoy)}` : "";
}

/** "dom 6 dic, 16:53": día y hora del equipo (24 h). */
export function fechaConHora(valor: Entrada, hoy: Date = reloj.hoy()): string {
  const f = leerFecha(valor);
  return f ? `${fechaDia(f, hoy)}, ${horaDe(f)}` : "";
}

/** "6 dic, 16:53": día y hora (24 h) de un corte o de un registro. Una fecha sola queda en "6 dic". */
export function fechaYHora(valor: Entrada, hoy: Date = reloj.hoy()): string {
  const f = leerFecha(valor);
  if (!f) return "";
  return esSoloFecha(valor) ? fechaCorta(f, hoy) : `${fechaCorta(f, hoy)}, ${horaDe(f)}`;
}

/** "6 de diciembre de 2026, 16:53": siempre con el año, y con la hora si la fecha la trae. */
export function fechaCompleta(valor: Entrada): string {
  const f = leerFecha(valor);
  if (!f) return "";
  const dia = `${f.getDate()} de ${MESES_LARGOS[f.getMonth()]} de ${f.getFullYear()}`;
  return esSoloFecha(valor) ? dia : `${dia}, ${horaDe(f)}`;
}

/** "16:53" (24 h). */
export function horaDe(valor: Entrada): string {
  const f = leerFecha(valor);
  return f ? `${dos(f.getHours())}:${dos(f.getMinutes())}` : "";
}

/** "jueves 10 de diciembre" (con "de 2027" si no es el año de `hoy`). */
export function fechaLarga(valor: Entrada, hoy: Date = reloj.hoy()): string {
  const f = leerFecha(valor);
  if (!f) return "";
  const base = `${DIAS_LARGOS[f.getDay()]} ${f.getDate()} de ${MESES_LARGOS[f.getMonth()]}`;
  return f.getFullYear() === hoy.getFullYear() ? base : `${base} de ${f.getFullYear()}`;
}

/** "15 nov 2026": siempre con el año (fechas de registro, como el envío de una muestra). */
export function fechaConAnio(valor: Entrada): string {
  const f = leerFecha(valor);
  return f ? `${f.getDate()} ${MESES_CORTOS[f.getMonth()]} ${f.getFullYear()}` : "";
}

/** "6 al 8 dic", "28 nov al 3 dic"; un solo día da "6 dic". */
export function rangoDeFechas(desde: Entrada, hasta: Entrada, hoy: Date = reloj.hoy()): string {
  const a = leerFecha(desde);
  const b = leerFecha(hasta);
  if (!a || !b) return fechaCorta(a ?? b, hoy);
  if (a.toDateString() === b.toDateString()) return fechaCorta(a, hoy);
  const mismoMes = a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
  const inicio = mismoMes ? String(a.getDate()) : fechaCorta(a, hoy);
  return `${inicio} al ${fechaCorta(b, hoy)}`;
}

/** El nombre corto del día ("jue") de una fecha. */
export function diaDeLaSemana(valor: Entrada): string {
  const f = leerFecha(valor);
  return f ? DIAS_CORTOS[f.getDay()] : "";
}

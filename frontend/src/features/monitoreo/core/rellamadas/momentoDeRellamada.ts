/**
 * Cuándo pidió la persona que la vuelvan a llamar, y la franja que le toca hoy.
 *
 * El momento sale, en este orden, de lo que alguien eligió en la app, de las columnas "Fecha de rellamada" y "Hora de
 * rellamada" de la hoja y de la observación del operador. De la observación solo se lee un momento pedido ("llamar el
 * sábado"): una frase que cuenta lo ocurrido ("apagado en la mañana") no lo es. Lo que no se reconoce queda sin momento.
 */

export type Momento = {
  /** Día desde el que se puede llamar (AAAA-MM-DD); `null` si la persona pidió una hora de cualquier día. */
  fecha: string | null;
  /** Hora desde la que se puede llamar (0 a 23); `null` si no pidió una. */
  hora: number | null;
};

export type Franja = "ahora" | "hoy" | "noche" | "semana" | "sabado" | "proxima" | "sin";

export const FRANJAS: ReadonlyArray<{ id: Franja; etiqueta: string }> = [
  { id: "ahora", etiqueta: "Ahora" },
  { id: "hoy", etiqueta: "Hoy, más tarde" },
  { id: "noche", etiqueta: "Hoy en la noche" },
  { id: "semana", etiqueta: "Esta semana" },
  { id: "sabado", etiqueta: "Sábado" },
  { id: "proxima", etiqueta: "Próxima semana" },
  { id: "sin", etiqueta: "Sin momento" },
];

export const ETIQUETA_DE_FRANJA = Object.fromEntries(FRANJAS.map((f) => [f.id, f.etiqueta])) as Record<Franja, string>;

/** Desde las 18:00 se considera la noche. */
export const HORA_DE_LA_NOCHE = 18;
const HORA_DE_LA_TARDE = 12;

const DIAS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "se", "oct", "nov", "dic"];

export function normal(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

function aFecha(clave: string | null | undefined): Date | null {
  const p = clave?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return p ? new Date(Number(p[1]), Number(p[2]) - 1, Number(p[3])) : null;
}

export function claveDeFecha(f: Date): string {
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;
}

function sumar(f: Date, dias: number): Date {
  return new Date(f.getFullYear(), f.getMonth(), f.getDate() + dias);
}

/** El lunes de la semana siguiente a la de `f`. */
function lunesSiguiente(f: Date): Date {
  return sumar(f, ((8 - f.getDay()) % 7) || 7);
}

/** Pide una llamada, y no la descarta ("no volver a llamar"). */
const PIDE = /\b(?:llam|contact|comunic|marcar|volver|disponible|hablar|agend)/;
const NIEGA = /\bno (?:volver a |lo |la |se le )*(?:llam|contact|marcar)/;

function horaDelTexto(t: string): number | null {
  const h = t.match(/\b(?:despues de|desde|a partir de|a|pasadas)? ?las? (\d{1,2})(?:[:.,]\d{2})? ?(a\.? ?m\.?|p\.? ?m\.?|de la (?:manana|tarde|noche)|h(?:oras|rs|s)?\b)?/)
    ?? t.match(/\b(\d{1,2})(?:[:.,]\d{2})? ?(a\.? ?m\.?|p\.? ?m\.?)/);
  if (h) {
    const n = Number(h[1]);
    if (n > 23) return null;
    const parte = (h[2] ?? "").replace(/[. ]/g, "");
    if (n >= 13) return n;
    if (/^(?:pm|delatarde|delanoche)$/.test(parte)) return n === 12 ? 12 : n + 12;
    if (/^(?:am|delamanana)$/.test(parte)) return n === 12 ? 0 : n;
    // Sin "a. m." ni "p. m.", la hora en que se llama a una persona: de 8 a 12 en la mañana y de 1 a 7 en la tarde.
    return n >= 1 && n <= 7 ? n + 12 : n;
  }
  if (/\b(?:en|por|de) la noche\b/.test(t)) return HORA_DE_LA_NOCHE;
  if (/\b(?:en|por) la tarde\b/.test(t)) return HORA_DE_LA_TARDE;
  if (/\b(?:en|por) la manana\b/.test(t)) return 8;
  return null;
}

function fechaDelTexto(t: string, anotado: Date): Date | null {
  const dia = t.match(/\b(\d{1,2})[/-](\d{1,2})\b/);
  const conMes = t.match(new RegExp(`\\b(\\d{1,2}) de (${MESES.join("|")})[a-z]*\\b`));
  if (dia || conMes) {
    const d = Number((dia ?? conMes)![1]);
    const m = dia ? Number(dia[2]) - 1 : MESES.indexOf(conMes![2]);
    const f = new Date(anotado.getFullYear(), m, d);
    if (f.getMonth() !== m || f.getDate() !== d) return null;
    // Anotado en diciembre para enero.
    return f.getTime() < sumar(anotado, -180).getTime() ? new Date(anotado.getFullYear() + 1, m, d) : f;
  }
  if (/\b(?:proxima semana|semana (?:que viene|proxima|siguiente|entrante)|otra semana)\b/.test(t)) return lunesSiguiente(anotado);
  if (/\bpasado manana\b/.test(t)) return sumar(anotado, 2);
  if (/(?<!\bla )(?<!\blas )\bmanana\b/.test(t)) return sumar(anotado, 1);
  if (/\bfin de semana\b/.test(t)) return sumar(anotado, ((6 - anotado.getDay() + 7) % 7) || 7);
  const cual = DIAS.findIndex((nombre) => new RegExp(`\\b${nombre}s?\\b`).test(t));
  if (cual >= 0) return sumar(anotado, ((cual - anotado.getDay() + 7) % 7) || 7);
  if (/\b(?:hoy|esta noche)\b/.test(t)) return anotado;
  return null;
}

/** El momento que pide la observación, contado desde el día en que se anotó; `null` si no pide ninguno. */
export function momentoDeLaObservacion(observacion: string, fechaDelIntento: string | null): Momento | null {
  const t = normal(observacion);
  if (!t || !PIDE.test(t) || NIEGA.test(t)) return null;
  // Se lee desde el pedido en adelante: "apagado en la mañana, llamar el sábado" es el sábado.
  const pedido = t.slice(t.search(PIDE));
  const hora = horaDelTexto(pedido);
  const anotado = aFecha(fechaDelIntento);
  const fecha = anotado ? fechaDelTexto(pedido, anotado) : null;
  return fecha || hora != null ? { fecha: fecha ? claveDeFecha(fecha) : null, hora } : null;
}

/** Las dos columnas de la hoja: fecha AAAA-MM-DD y hora "18:30", "6 p. m." o "18". */
export function momentoDeLasColumnas(fecha: string | null, hora: string | null): Momento | null {
  const f = aFecha(fecha);
  const t = normal(hora ?? "");
  const suelta = t.match(/^(\d{1,2})(?::\d{2}){0,2}$/);
  const h = suelta ? Number(suelta[1]) : t ? horaDelTexto(`a las ${t}`) : null;
  const buena = h != null && h >= 0 && h <= 23 ? h : null;
  return f || buena != null ? { fecha: f ? claveDeFecha(f) : null, hora: buena } : null;
}

/** La franja de un momento a la hora `ahora`: lo que ya llegó es "ahora". */
export function franjaDe(momento: Momento | null, ahora: Date): Franja {
  if (!momento || (!momento.fecha && momento.hora == null)) return "sin";
  const hoy = claveDeFecha(ahora);
  if (momento.fecha && momento.fecha > hoy) {
    const f = aFecha(momento.fecha)!;
    if (f.getTime() >= lunesSiguiente(ahora).getTime()) return "proxima";
    return f.getDay() === 6 ? "sabado" : "semana";
  }
  // La fecha pasó o es hoy: queda la hora, que vale para cualquier día.
  if (momento.hora == null || ahora.getHours() >= momento.hora) return "ahora";
  return momento.hora >= HORA_DE_LA_NOCHE ? "noche" : "hoy";
}

/** El momento que corresponde a una franja elegida a mano, contado desde `ahora`. */
export function momentoDeLaFranja(franja: Exclude<Franja, "sin">, ahora: Date): Momento {
  const hoy = claveDeFecha(ahora);
  if (franja === "ahora") return { fecha: hoy, hora: null };
  if (franja === "hoy") return { fecha: hoy, hora: Math.min(ahora.getHours() + 1, 23) };
  if (franja === "noche") return { fecha: hoy, hora: HORA_DE_LA_NOCHE };
  if (franja === "semana") return { fecha: claveDeFecha(sumar(ahora, 1)), hora: null };
  if (franja === "sabado") return { fecha: claveDeFecha(sumar(ahora, ((6 - ahora.getDay() + 7) % 7) || 7)), hora: null };
  return { fecha: claveDeFecha(lunesSiguiente(ahora)), hora: null };
}

/** Las franjas que se pueden elegir a esta hora: una que ya pasó ("Hoy en la noche" a las 20:00) no se ofrece. */
export function franjasElegibles(ahora: Date): Franja[] {
  return FRANJAS.map((f) => f.id).filter((id) => id === "sin" || franjaDe(momentoDeLaFranja(id, ahora), ahora) === id);
}

/**
 * La hora con la que se arma la agenda: la del equipo mientras el corte es reciente. Con un proyecto abierto semanas
 * después se usa la del corte, igual que los días sin registro.
 */
export function horaDeLaAgenda(corteIso: string | null | undefined, equipo: Date = new Date()): Date {
  const corte = corteIso ? new Date(corteIso) : null;
  if (!corte || Number.isNaN(corte.getTime())) return equipo;
  return Math.abs(equipo.getTime() - corte.getTime()) <= 3 * 86_400_000 ? equipo : corte;
}

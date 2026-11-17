/**
 * Avance › Cuotas: si el ritmo alcanza para llegar a la meta al cierre del
 * campo. Puro: la ventana sale de las fechas del campo declaradas
 * (`strategy_phases`) y del corte; nada se proyecta más allá de dividir lo que
 * falta entre los días que quedan.
 */

export type VentanaDeCampo = {
  /** ISO `2026-11-09`. */
  inicio: string;
  cierre: string;
  corte: string;
  /** Días del campo, del inicio al cierre, contando los dos. */
  diasTotales: number;
  /** Días del inicio al corte, contando los dos (el día del corte entra entero). */
  diasTranscurridos: number;
  /** Días después del corte hasta el cierre, contando el cierre. */
  diasRestantes: number;
  /** Parte de la meta que corresponde al corte si el avance fuera parejo, de 0 a 100. */
  esperadoPct: number;
};

const DIA = 86_400_000;

function diaUtc(iso: string): number | null {
  const partes = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!partes) return null;
  return Date.UTC(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]));
}

/** El día local de una marca de tiempo (`synced_at`), como `2026-11-16`. */
export function diaLocal(valor: string | null | undefined): string | null {
  if (!valor) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return null;
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

/**
 * La ventana del campo: el primer inicio y el último cierre de las fases con
 * fecha, frente al día del corte. Sin fechas, o con un cierre anterior al
 * inicio, `null`: no hay contra qué medir el ritmo.
 */
export function ventanaDeCampo(
  fases: ReadonlyArray<{ start_date?: string | null; end_date?: string | null }>,
  corte: string | null | undefined,
): VentanaDeCampo | null {
  const inicios = fases.map((fase) => String(fase.start_date ?? "")).filter((valor) => diaUtc(valor) != null).sort();
  const cierres = fases.map((fase) => String(fase.end_date ?? "")).filter((valor) => diaUtc(valor) != null).sort();
  const diaDelCorte = diaLocal(corte);
  if (!inicios.length || !cierres.length || !diaDelCorte) return null;
  const inicio = inicios[0].slice(0, 10);
  const cierre = (cierres.at(-1) as string).slice(0, 10);
  const a = diaUtc(inicio) as number;
  const b = diaUtc(cierre) as number;
  const c = diaUtc(diaDelCorte) as number;
  if (b < a) return null;
  const diasTotales = Math.round((b - a) / DIA) + 1;
  const diasTranscurridos = Math.min(diasTotales, Math.max(0, Math.round((c - a) / DIA) + 1));
  return {
    inicio,
    cierre,
    corte: diaDelCorte,
    diasTotales,
    diasTranscurridos,
    diasRestantes: Math.max(0, Math.round((b - c) / DIA)),
    esperadoPct: (diasTranscurridos / diasTotales) * 100,
  };
}

export type RitmoAlCierre =
  | { estado: "cumplida" }
  | { estado: "cerrado" }
  | { estado: "sin-dato" }
  | { estado: "alcanza" | "no-alcanza"; necesario: number; actual: number };

/**
 * Lo que falta repartido en los días que quedan, frente a lo que se lleva por
 * día con envíos. Alcanza si el ritmo de hoy iguala o supera el necesario.
 */
export function ritmoAlCierre({
  efectivas,
  faltan,
  diasConEnvios,
  ventana,
}: {
  efectivas: number;
  faltan: number | null;
  diasConEnvios: number | null;
  ventana: VentanaDeCampo | null;
}): RitmoAlCierre {
  if (faltan === 0) return { estado: "cumplida" };
  if (faltan == null || !ventana) return { estado: "sin-dato" };
  if (ventana.diasRestantes <= 0) return { estado: "cerrado" };
  const necesario = faltan / ventana.diasRestantes;
  const actual = diasConEnvios && diasConEnvios > 0 ? efectivas / diasConEnvios : 0;
  return { estado: actual >= necesario ? "alcanza" : "no-alcanza", necesario, actual };
}

/**
 * Cuánto falta para cumplir las cuotas, con UNA definición para la cabecera,
 * Avance › Cuotas y Avance › Ritmo: la suma de lo que falta en cada cuota con
 * meta, sin compensar (`avanceContraMetas`). Lo que sobra en una región no
 * cubre lo que falta en otra: con Centro en 52 de 50, 226 de 400 son 176 por
 * hacer y no 174. Solo sin cuotas con meta se cae a meta del proyecto menos
 * efectivas, que con un único grupo es la misma cuenta.
 */
export function faltanParaLasCuotas({
  cuotas,
  meta,
  efectivas,
}: {
  /** El total de Avance › Cuotas (`construirCuotasFaltante().total`), si hay. */
  cuotas: { meta: number | null; faltan: number | null } | null;
  meta: number | null;
  efectivas: number;
}): number | null {
  if (cuotas && cuotas.meta != null && cuotas.meta > 0 && cuotas.faltan != null) return cuotas.faltan;
  return meta ? Math.max(0, meta - efectivas) : null;
}

/**
 * El tope común de las barras, en porcentaje de la meta: la meta (100 %) cae
 * en el mismo punto en todas las filas, con aire para la que la supera.
 */
export function topeComun(porcentajes: ReadonlyArray<number | null>): number {
  const mayor = Math.max(100, ...porcentajes.filter((valor): valor is number => valor != null && Number.isFinite(valor)));
  return mayor * 1.06;
}

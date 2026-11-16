/**
 * Pista de horario de una jornada: un eje de horas y una marca por formulario,
 * del ancho de lo que duró (tope de 90 min), en carriles para que ningún
 * número quede encima de otro. Pura: la dibuja `PistaDeHorario.tsx`.
 *
 * API (Historia de la UMP y GPS de la jornada):
 * - `segundosDeHora("16:58")`: segundos del día, o `null`.
 * - `armarPista(formularios)`: la pista con sus marcas (en % del ancho), sus
 *   carriles, las horas del eje y las pausas de más de 45 min.
 * - `repartirEnCarriles(tramos)`: el carril de cada tramo, sin solapes.
 */

export const TOPE_DE_DURACION_S = 90 * 60;
export const PAUSA_MINIMA_S = 45 * 60;
/** Ancho mínimo de una marca, en % de la pista: lo que ocupa su número. */
export const ANCHO_MINIMO_PCT = 3.6;

export function segundosDeHora(hora: string): number | null {
  const partes = String(hora ?? "").trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!partes) return null;
  return Number(partes[1]) * 3600 + Number(partes[2]) * 60 + Number(partes[3] ?? 0);
}

export type TramoEnPista = { x0: number; ancho: number };

/**
 * Primer carril libre para cada tramo, en el orden en que llegan (de
 * izquierda a derecha). Dos tramos del mismo carril no se tocan.
 */
export function repartirEnCarriles(tramos: readonly TramoEnPista[], holgura = 0.1): number[] {
  const finDeCarril: number[] = [];
  return tramos.map((tramo) => {
    let carril = finDeCarril.findIndex((fin) => fin <= tramo.x0 - holgura);
    if (carril < 0) {
      carril = finDeCarril.length;
      finDeCarril.push(0);
    }
    finDeCarril[carril] = tramo.x0 + tramo.ancho;
    return carril;
  });
}

export type FormularioEnPista = {
  id: string;
  /** "16:58": cuando se envió, que es el final del formulario. */
  hora: string;
  duracionSegundos: number | null;
};

export type MarcaEnPista = { id: string; inicio: number; fin: number; x0: number; ancho: number; carril: number; duracionSegundos: number | null };
export type HoraDelEje = { segundos: number; rotulo: string; x: number };
export type PausaEnPista = { x0: number; ancho: number; minutos: number };

export type Pista = {
  desde: number;
  hasta: number;
  marcas: MarcaEnPista[];
  carriles: number;
  horas: HoraDelEje[];
  pausas: PausaEnPista[];
};

const dosCifras = (n: number) => String(n).padStart(2, "0");

export function armarPista(formularios: readonly FormularioEnPista[], anchoMinimo = ANCHO_MINIMO_PCT): Pista {
  const conHora = formularios
    .map((formulario) => {
      const fin = segundosDeHora(formulario.hora);
      if (fin == null) return null;
      const duracion = Math.min(Math.max(0, formulario.duracionSegundos ?? 0), TOPE_DE_DURACION_S);
      return { id: formulario.id, inicio: fin - duracion, fin, duracionSegundos: formulario.duracionSegundos };
    })
    .filter((item): item is { id: string; inicio: number; fin: number; duracionSegundos: number | null } => item != null)
    .sort((a, b) => a.inicio - b.inicio || a.fin - b.fin);
  if (!conHora.length) return { desde: 0, hasta: 0, marcas: [], carriles: 0, horas: [], pausas: [] };
  const desde = Math.min(...conHora.map((item) => item.inicio)) - 300;
  const hasta = Math.max(Math.max(...conHora.map((item) => item.fin)) + 600, desde + 3600);
  const total = hasta - desde;
  const pct = (segundos: number) => ((segundos - desde) / total) * 100;
  const tramos = conHora.map((item) => ({ x0: pct(item.inicio), ancho: Math.max(anchoMinimo, pct(item.fin) - pct(item.inicio)) }));
  const carriles = repartirEnCarriles(tramos);
  const marcas = conHora.map((item, indice) => ({ ...item, x0: tramos[indice].x0, ancho: tramos[indice].ancho, carril: carriles[indice] }));
  const horas: HoraDelEje[] = [];
  for (let s = Math.ceil(desde / 3600) * 3600; s <= hasta; s += 3600) {
    horas.push({ segundos: s, rotulo: `${dosCifras(Math.floor(s / 3600) % 24)}:00`, x: pct(s) });
  }
  const pausas: PausaEnPista[] = [];
  for (let i = 1; i < conHora.length; i += 1) {
    const anterior = Math.max(...conHora.slice(0, i).map((item) => item.fin));
    const siguiente = conHora[i].inicio;
    if (siguiente - anterior >= PAUSA_MINIMA_S) pausas.push({ x0: pct(anterior), ancho: pct(siguiente) - pct(anterior), minutos: Math.round((siguiente - anterior) / 60) });
  }
  return { desde, hasta, marcas, carriles: Math.max(1, ...carriles.map((c) => c + 1)), horas, pausas };
}

/** "1 h 5 min" o "40 min". */
export function textoDeMinutos(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  return minutos % 60 ? `${horas} h ${minutos % 60} min` : `${horas} h`;
}

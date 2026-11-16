import { suaveSalida } from "./animacion";
import { conAlfa } from "./colores";
import { dibujarMarcador, type FormaDeMarcador } from "./marcador";

/**
 * Tarjeta emergente del formulario que acaba de llegar en la reproducción.
 * Una sola a la vez (la del último): entra con escala 0.94→1 y una subida de
 * 10 px en ≈ 220 ms, se queda, y se va en 320 ms. Quien la dibuja repinta
 * mientras `estadoDeTarjeta(...).viva` sea verdadero, así que su último cuadro
 * tiene alfa 0 y no deja rastro.
 *
 * API:
 * - `estadoDeTarjeta(ms)`: alfa, escala y desplazamiento a `ms` de su entrada.
 * - `dibujarTarjetaEmergente(ctx, x, y, datos, estado, tintas, anchoDelLienzo, arriba)`:
 *   la dibuja sobre el punto (x, y) en pantalla; si no cabe arriba (bajo la
 *   franja `arriba` de la miga) va abajo.
 * - `cajaDeTarjeta(x, y, anchoDelLienzo, arriba)`: la caja que ocupa, para que
 *   los rótulos de calles no se le monten.
 */

export const DURACION_DE_TARJETA_MS = 2700;
export const ENTRADA_DE_TARJETA_MS = 220;
export const SALIDA_DE_TARJETA_MS = 320;

export type EstadoDeTarjeta = { alfa: number; escala: number; subida: number; viva: boolean };

export function estadoDeTarjeta(ms: number): EstadoDeTarjeta {
  if (ms <= 0) return { alfa: 0, escala: 0.94, subida: 10, viva: true };
  if (ms >= DURACION_DE_TARJETA_MS) return { alfa: 0, escala: 1, subida: 0, viva: false };
  const entra = suaveSalida(ms / ENTRADA_DE_TARJETA_MS);
  const sale = Math.max(0, Math.min(1, (ms - (DURACION_DE_TARJETA_MS - SALIDA_DE_TARJETA_MS)) / SALIDA_DE_TARJETA_MS));
  return {
    alfa: Math.min(1, ms / ENTRADA_DE_TARJETA_MS) * (1 - sale),
    escala: 0.94 + 0.06 * entra,
    subida: (1 - entra) * 10 + sale * 6,
    viva: true,
  };
}

/**
 * La tarjeta que se cierra antes de su tiempo (`msDesdeCierre` desde el
 * cierre): sale en `SALIDA_DE_TARJETA_MS` desde el alfa que tenía. Sin cierre,
 * el estado tal cual.
 */
export function estadoConCierre(estado: EstadoDeTarjeta, msDesdeCierre: number | null): EstadoDeTarjeta {
  if (msDesdeCierre == null) return estado;
  if (msDesdeCierre >= SALIDA_DE_TARJETA_MS) return { ...estado, alfa: 0, viva: false };
  const sale = Math.max(0, msDesdeCierre) / SALIDA_DE_TARJETA_MS;
  return { ...estado, alfa: estado.alfa * (1 - sale), subida: estado.subida + sale * 6 };
}

/** `forma`: la del marcador en miniatura (cuadro, hombre; círculo, mujer), delante del texto del sexo. */
export type ChipDeTarjeta = { texto: string; punto?: string; forma?: FormaDeMarcador };

export type DatosDeTarjeta = {
  numero: number;
  forma: FormaDeMarcador;
  color: string;
  titulo: string;
  hora: string;
  chips: readonly ChipDeTarjeta[];
  resultado: ChipDeTarjeta;
};

export type TintasDeTarjeta = {
  superficie: string;
  superficie2: string;
  borde: string;
  texto: string;
  suave: string;
  sombra: string;
  tinta: string;
  fuente: string;
};

const ANCHO = 214;
const ALTO = 82;

/** Dónde queda la tarjeta (sin la animación de entrada) y si va bajo el punto. */
export function cajaDeTarjeta(x: number, y: number, anchoDelLienzo: number, arriba = 8): { x: number; y: number; w: number; h: number; abajo: boolean } {
  const bx = Math.max(8, Math.min(x - ANCHO / 2, anchoDelLienzo - ANCHO - 8));
  const by = y - 24 - ALTO;
  const abajo = by < arriba;
  return { x: bx, y: abajo ? y + 24 : by, w: ANCHO, h: ALTO, abajo };
}

export function dibujarTarjetaEmergente(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  datos: DatosDeTarjeta,
  estado: EstadoDeTarjeta,
  tintas: TintasDeTarjeta,
  anchoDelLienzo: number,
  arriba = 8,
) {
  if (estado.alfa <= 0.01) return;
  const caja = cajaDeTarjeta(x, y, anchoDelLienzo, arriba);
  const bx = caja.x;
  const abajo = caja.abajo;
  const by = abajo ? caja.y - estado.subida : caja.y + estado.subida;
  ctx.save();
  ctx.globalAlpha = estado.alfa;
  ctx.translate(x, y);
  ctx.scale(estado.escala, estado.escala);
  ctx.translate(-x, -y);
  // Sombra corta y una difusa, como las superficies flotantes del kit.
  ctx.fillStyle = tintas.superficie;
  ctx.shadowColor = conAlfa(tintas.sombra, 0.16);
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  ctx.roundRect(bx, by, ANCHO, ALTO, 12);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.beginPath();
  if (abajo) {
    ctx.moveTo(x - 7, by); ctx.lineTo(x, by - 7); ctx.lineTo(x + 7, by);
  } else {
    ctx.moveTo(x - 7, by + ALTO); ctx.lineTo(x, by + ALTO + 7); ctx.lineTo(x + 7, by + ALTO);
  }
  ctx.fill();
  ctx.strokeStyle = tintas.borde;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx + 0.5, by + 0.5, ANCHO - 1, ALTO - 1, 12);
  ctx.stroke();

  // Fila 1: el marcador en miniatura, el formulario y la hora.
  dibujarMarcador(ctx, bx + 20, by + 20, datos.numero, datos.color, { tinta: tintas.tinta, sombra: tintas.sombra }, { r: 9, forma: datos.forma, fuente: tintas.fuente });
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = tintas.texto;
  ctx.font = `700 13px ${tintas.fuente}`;
  ctx.fillText(datos.titulo, bx + 36, by + 20);
  ctx.textAlign = "right";
  ctx.fillStyle = tintas.suave;
  ctx.font = `600 12px ${tintas.fuente}`;
  ctx.fillText(datos.hora, bx + ANCHO - 12, by + 20);

  // Fila 2: chips (sexo, edad con el punto de su grupo).
  let cx = bx + 12;
  ctx.textAlign = "left";
  for (const chip of datos.chips) {
    ctx.font = `600 11.5px ${tintas.fuente}`;
    const conSigno = Boolean(chip.punto || chip.forma);
    const w = ctx.measureText(chip.texto).width + (conSigno ? 25 : 16);
    ctx.fillStyle = tintas.superficie2;
    ctx.beginPath();
    ctx.roundRect(cx, by + 36, w, 20, 10);
    ctx.fill();
    if (chip.forma) {
      // La forma del marcador en miniatura (8 px): cuadro el hombre, círculo la mujer.
      ctx.fillStyle = tintas.suave;
      if (chip.forma === "cuadro") {
        ctx.beginPath();
        ctx.roundRect(cx + 6, by + 42, 8, 8, 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(cx + 10, by + 46, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (chip.punto) {
      ctx.fillStyle = chip.punto;
      ctx.beginPath();
      ctx.arc(cx + 10, by + 46, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = tintas.texto;
    ctx.fillText(chip.texto, cx + (conSigno ? 18 : 8), by + 46.5);
    cx += w + 6;
  }

  // Fila 3: resultado y distancia.
  ctx.font = `500 11.5px ${tintas.fuente}`;
  if (datos.resultado.punto) {
    ctx.fillStyle = datos.resultado.punto;
    ctx.beginPath();
    ctx.arc(bx + 16, by + 67, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = tintas.suave;
  ctx.fillText(datos.resultado.texto, bx + 25, by + 67.5, ANCHO - 37);
  ctx.restore();
}

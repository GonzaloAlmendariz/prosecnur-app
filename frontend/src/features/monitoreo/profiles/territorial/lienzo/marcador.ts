/**
 * Marcador numerado del lienzo de Monitoreo (Recorrido por GPS y, después, GPS
 * de la jornada). Tamaño fijo en pantalla: se dibuja en coordenadas de
 * pantalla, no de mundo, así que mide lo mismo a cualquier zoom.
 *
 * La forma dice el sexo cuando importa (cuadro redondeado, hombre; círculo,
 * mujer o sin dato) y el relleno, la capa elegida. El número va siempre dentro.
 */

export type FormaDeMarcador = "circulo" | "cuadro";

/** Radios del diseño, en píxeles de pantalla: 22 px de diámetro un formulario, 24 una UMP, borde incluido. */
export const RADIO_DE_FORMULARIO = 11;
export const RADIO_DE_UMP = 12;
/** El número va en 11 px bold a cualquier tamaño de marcador. */
export const TAMANO_DEL_NUMERO = 11;

export type TintasDeMarcador = {
  /** Borde y número: el color de la superficie, que se lee sobre cualquier relleno de la paleta. */
  tinta: string;
  /** Sombra corta bajo el marcador y halo del elegido. */
  sombra: string;
};

export type OpcionesDeMarcador = {
  /** Radio en píxeles de pantalla; 12 da un marcador de 24 px. */
  r?: number;
  forma?: FormaDeMarcador;
  /** El elegido: un halo alrededor y un poco más grande. */
  activo?: boolean;
  /** Bajo el puntero. */
  sobre?: boolean;
  tenue?: boolean;
  fuente?: string;
};

export function trazarForma(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, forma: FormaDeMarcador) {
  ctx.beginPath();
  if (forma === "cuadro") ctx.roundRect(x - r, y - r, r * 2, r * 2, Math.max(2, r * 0.32));
  else ctx.arc(x, y, r, 0, Math.PI * 2);
}

export function dibujarMarcador(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  numero: string | number,
  relleno: string,
  tintas: TintasDeMarcador,
  { r = 12, forma = "circulo", activo = false, sobre = false, tenue = false, fuente = "system-ui, sans-serif" }: OpcionesDeMarcador = {},
) {
  const radio = r + (sobre ? 2 : 0) + (activo ? 3 : 0);
  if (radio <= 0.5) return;
  const texto = String(numero);
  ctx.save();
  ctx.globalAlpha = tenue ? 0.35 : 1;
  if (activo) {
    trazarForma(ctx, x, y, radio + 5, forma);
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = relleno;
    ctx.fill();
    ctx.globalAlpha = tenue ? 0.35 : 1;
  }
  trazarForma(ctx, x, y + 1, radio, forma);
  ctx.globalAlpha = (tenue ? 0.35 : 1) * 0.2;
  ctx.fillStyle = tintas.sombra;
  ctx.fill();
  ctx.globalAlpha = tenue ? 0.35 : 1;
  // El borde va por DENTRO del diámetro: con él, el marcador mide 22 px un formulario y 24 una UMP (la QA midió
  // 23 px con el borde por fuera, contra 19 a 22 de la maqueta).
  const borde = sobre || activo ? 2.5 : 2;
  trazarForma(ctx, x, y, radio, forma);
  ctx.fillStyle = relleno;
  ctx.fill();
  trazarForma(ctx, x, y, radio - borde / 2, forma);
  ctx.lineWidth = borde;
  ctx.strokeStyle = tintas.tinta;
  ctx.stroke();
  if (sobre) {
    trazarForma(ctx, x, y, radio + 2, forma);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = tintas.sombra;
    ctx.stroke();
  }
  ctx.fillStyle = tintas.tinta;
  ctx.font = `700 ${TAMANO_DEL_NUMERO}px ${fuente}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(texto, x, y + 0.5);
  ctx.restore();
}

/** Línea fina del marcador abierto en espiral a su lugar real, con un punto donde está. */
export function dibujarGuia(ctx: CanvasRenderingContext2D, desdeX: number, desdeY: number, hastaX: number, hastaY: number, color: string) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(desdeX, desdeY);
  ctx.lineTo(hastaX, hastaY);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(desdeX, desdeY, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

/** Flecha en el borde hacia un punto fuera de la vista. */
export function dibujarFlecha(ctx: CanvasRenderingContext2D, x: number, y: number, angulo: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angulo);
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(12, -6);
  ctx.lineTo(12, 6);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

/**
 * Marcador de un grupo de UMP que se tocan: el conteo sobre dos discos
 * apilados detrás, para que no se lea como el número de una UMP. Mismo borde
 * y sombra que el marcador simple.
 */
export function dibujarMarcadorDeGrupo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  conteo: number,
  relleno: string,
  tintas: TintasDeMarcador,
  { r = 13, sobre = false, fuente = "system-ui, sans-serif" }: { r?: number; sobre?: boolean; fuente?: string } = {},
) {
  ctx.save();
  for (const desfase of [6, 3]) {
    trazarForma(ctx, x + desfase, y - desfase, r, "circulo");
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = relleno;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2;
    ctx.strokeStyle = tintas.tinta;
    ctx.stroke();
  }
  ctx.restore();
  dibujarMarcador(ctx, x, y, conteo, relleno, tintas, { r, sobre, fuente });
}

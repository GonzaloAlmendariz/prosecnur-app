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

/** Cuánto más ancho es el elegido con su halo que un marcador simple: crece 3 px y el halo suma 5. */
export const HALO_DEL_ELEGIDO = 8;

/**
 * Lo que ocupa en pantalla un marcador de formulario tal como se dibuja: el
 * radio, 3 px más y el halo de 5 el elegido, 2 más y el aro de 2 bajo el
 * puntero, y la sombra corrida 1 px abajo.
 */
export function cajaDeMarcadorDibujado(x: number, y: number, { activo = false, sobre = false }: { activo?: boolean; sobre?: boolean } = {}): { x: number; y: number; w: number; h: number } {
  const radio = RADIO_DE_FORMULARIO + (activo ? HALO_DEL_ELEGIDO : 0) + (sobre ? 4 : 0);
  return { x: x - radio, y: y - radio, w: radio * 2, h: radio * 2 + 1 };
}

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

/**
 * Un radio que el Canvas acepta: `arc` y `roundRect` lanzan `IndexSizeError`
 * con un radio negativo y cortan el cuadro entero (los marcadores y la tarjeta
 * que venían después no se pintaban). Pasa en el rebote de llegada, cuando el
 * marcador mide menos que su borde.
 */
export function radioSeguro(r: number): number {
  return Number.isFinite(r) && r > 0 ? r : 0;
}

export function trazarForma(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, forma: FormaDeMarcador) {
  const radio = radioSeguro(r);
  ctx.beginPath();
  if (forma === "cuadro") ctx.roundRect(x - radio, y - radio, radio * 2, radio * 2, Math.min(radio, Math.max(2, radio * 0.32)));
  else ctx.arc(x, y, radio, 0, Math.PI * 2);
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
  // Con el marcador más chico que su borde (los primeros cuadros del rebote) el borde se angosta con él.
  const grosor = Math.min(borde, radio);
  trazarForma(ctx, x, y, radio - grosor / 2, forma);
  ctx.lineWidth = grosor;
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

/** De la posición de la flecha a su punta, en píxeles de pantalla (`dibujarFlecha`). */
export const LARGO_DE_FLECHA = 22;

/** Flecha en el borde hacia un punto fuera de la vista; la punta queda a `LARGO_DE_FLECHA` px de (x, y). */
export function dibujarFlecha(ctx: CanvasRenderingContext2D, x: number, y: number, angulo: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angulo);
  ctx.beginPath();
  ctx.moveTo(LARGO_DE_FLECHA, 0);
  ctx.lineTo(12, -6);
  ctx.lineTo(12, 6);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

/** Alto de la píldora de un grupo de UMP, en píxeles de pantalla (el marcador de una UMP mide 24). */
export const ALTO_DE_GRUPO = 20;

export type TintasDeGrupo = TintasDeMarcador & {
  /** Relleno de la píldora: neutro, para que no se lea como el estado de una UMP. */
  fondo: string;
  /** Relleno de la píldora de atrás, que da el apilado. */
  fondoAtras: string;
  borde: string;
  texto: string;
};

/** Ancho de la píldora para un texto que mide `anchoTexto`. */
export function anchoDeGrupo(anchoTexto: number): number {
  return Math.ceil(anchoTexto) + 14;
}

/**
 * Marcador de un grupo de UMP que se tocan: una píldora neutra con el conteo
 * ("24 UMP") sobre otra corrida detrás, que se distingue de un vistazo del
 * marcador redondo y de color de una UMP. Si dentro hay UMP con aviso
 * (pendientes), un punto del color del aviso en la esquina; si no, ninguno.
 * Devuelve el ancho de la píldora.
 */
export function dibujarMarcadorDeGrupo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  texto: string,
  aviso: string | null,
  tintas: TintasDeGrupo,
  { sobre = false, fuente = "system-ui, sans-serif" }: { sobre?: boolean; fuente?: string } = {},
): number {
  ctx.save();
  ctx.font = `700 ${TAMANO_DEL_NUMERO}px ${fuente}`;
  const w = anchoDeGrupo(ctx.measureText(texto).width);
  const h = ALTO_DE_GRUPO;
  const pildora = (dx: number, dy: number) => {
    ctx.beginPath();
    ctx.roundRect(x - w / 2 + dx, y - h / 2 + dy, Math.max(0, w), h, h / 2);
  };
  // La de atrás, corrida arriba a la derecha.
  pildora(3, -3);
  ctx.fillStyle = tintas.fondoAtras;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = tintas.borde;
  ctx.stroke();
  // Sombra corta, como la del marcador simple.
  pildora(0, 1);
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = tintas.sombra;
  ctx.fill();
  ctx.globalAlpha = 1;
  pildora(0, 0);
  ctx.fillStyle = tintas.fondo;
  ctx.fill();
  ctx.lineWidth = sobre ? 2 : 1.5;
  ctx.strokeStyle = sobre ? tintas.texto : tintas.borde;
  ctx.stroke();
  ctx.fillStyle = tintas.texto;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(texto, x, y + 0.5);
  if (aviso) {
    ctx.beginPath();
    ctx.arc(x + w / 2 - 4, y - h / 2 + 2, 5, 0, Math.PI * 2);
    ctx.fillStyle = aviso;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = tintas.tinta;
    ctx.stroke();
  }
  ctx.restore();
  return w;
}

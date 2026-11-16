import { suaveSalida } from "./animacion";
import { conAlfa } from "./colores";
import { dibujarMarcador, type FormaDeMarcador } from "./marcador";
import { seTocanEnPantalla, type CajaEnPantalla } from "./separar";

/**
 * Tarjeta emergente del formulario que acaba de llegar en la reproducción.
 * Una sola a la vez (la del último): entra con escala 0.94→1 y una subida de
 * 10 px en ≈ 220 ms, se queda, y se va en 320 ms. Quien la dibuja repinta
 * mientras `estadoDeTarjeta(...).viva` sea verdadero, así que su último cuadro
 * tiene alfa 0 y no deja rastro.
 *
 * API:
 * - `estadoDeTarjeta(ms)`: alfa, escala y desplazamiento a `ms` de su entrada.
 * - `dibujarTarjetaEmergente(ctx, x, y, datos, estado, tintas, anchoDelLienzo, arriba, entorno)`:
 *   la dibuja junto al punto (x, y) en pantalla; arriba si cabe bajo la franja
 *   `arriba` de la miga y, con `entorno`, del lado que no tapa marcadores.
 * - `cajaDeTarjeta(x, y, anchoDelLienzo, arriba, entorno)`: la caja que ocupa,
 *   entera o compacta, para que los rótulos de calles no se le monten; con
 *   `libre: false` no hay lugar sin tapar un marcador o un rótulo y no se dibuja.
 * - `TAMANO_DE_TARJETA`: lo que la cámara que acompaña le reserva junto al punto.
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
/** La variante compacta: sólo la fila del título con la hora, para cuando la entera no cabe sin tapar a nadie. */
const ANCHO_COMPACTA = 184;
const ALTO_COMPACTA = 40;

/** Lo que la tarjeta no debe tapar y hasta dónde puede bajar. */
export type EntornoDeTarjeta = {
  /** Las cajas de los marcadores visibles (y flechas) y los rótulos de manzana, en pantalla. */
  ocupadas?: readonly CajaEnPantalla[];
  /** Hasta qué y llega la zona libre (el borde de arriba de la leyenda). */
  limiteAbajo?: number;
};

/** De qué lado del punto queda la tarjeta: el pico apunta al punto desde ese lado. */
export type LadoDeTarjeta = "arriba" | "abajo" | "derecha" | "izquierda";

/**
 * `compacta`: sólo la fila del título. `libre`: no toca ninguna caja ocupada;
 * con entorno, una tarjeta que no es libre no se dibuja.
 */
export type CajaDeTarjeta = {
  x: number;
  y: number;
  w: number;
  h: number;
  abajo: boolean;
  lado: LadoDeTarjeta;
  compacta: boolean;
  libre: boolean;
};

/** Distancia del punto al borde de la tarjeta; el pico mide 7. */
const SEPARACION = 24;
const PICO = 7;
/** Del punto al borde de la tarjeta de su lado: el pico (7) más el borde redondeado (12) y aire. */
const BORDE_DEL_PICO = 22;
/** Margen de la tarjeta a los lados del lienzo. */
const MARGEN = 8;

/** Lo que mide la tarjeta entera y cuánto la separa del punto, para que la cámara le reserve lugar. */
export const TAMANO_DE_TARJETA = { ancho: ANCHO, alto: ALTO, separacion: SEPARACION, margen: MARGEN } as const;

/** La caja con su pico, que también tapa. */
export function conPico(caja: Pick<CajaDeTarjeta, "x" | "y" | "w" | "h" | "lado">): CajaEnPantalla {
  if (caja.lado === "arriba") return { x: caja.x, y: caja.y, w: caja.w, h: caja.h + PICO };
  if (caja.lado === "abajo") return { x: caja.x, y: caja.y - PICO, w: caja.w, h: caja.h + PICO };
  if (caja.lado === "derecha") return { x: caja.x - PICO, y: caja.y, w: caja.w + PICO, h: caja.h };
  return { x: caja.x, y: caja.y, w: caja.w + PICO, h: caja.h };
}

/** Cuánto de `b` queda bajo `a`, en píxeles cuadrados, con `aire` px alrededor de `b`. */
function areaTapada(a: CajaEnPantalla, b: CajaEnPantalla, aire: number): number {
  const ancho = Math.min(a.x + a.w, b.x + b.w + aire) - Math.max(a.x, b.x - aire);
  const alto = Math.min(a.y + a.h, b.y + b.h + aire) - Math.max(a.y, b.y - aire);
  return ancho > 0 && alto > 0 ? ancho * alto : 0;
}

/** Las posiciones posibles de una tarjeta de `ancho` × `alto` junto al punto, en orden de preferencia. */
function posiciones(x: number, y: number, anchoDelLienzo: number, arriba: number, limiteAbajo: number, ancho: number, alto: number, compacta: boolean): CajaDeTarjeta[] {
  const centrada = Math.max(MARGEN, Math.min(x - ancho / 2, anchoDelLienzo - ancho - MARGEN));
  const candidatas: CajaDeTarjeta[] = [];
  const horizontales = [centrada, x - ancho / 2 - 50, x - ancho / 2 + 50, x - ancho + 30, x - 30, x - ancho + BORDE_DEL_PICO, x - BORDE_DEL_PICO]
    .map((bx) => Math.max(MARGEN, Math.min(bx, anchoDelLienzo - ancho - MARGEN)))
    // El pico (7 px a cada lado del punto) queda en el tramo recto del borde, no en la curva.
    .filter((bx, indice, todas) => todas.indexOf(bx) === indice && x >= bx + BORDE_DEL_PICO && x <= bx + ancho - BORDE_DEL_PICO);
  for (const lado of ["arriba", "abajo"] as const) {
    const by = lado === "abajo" ? y + SEPARACION : y - SEPARACION - alto;
    if (lado === "abajo" ? by + alto > limiteAbajo : by < arriba) continue;
    for (const bx of horizontales) candidatas.push({ x: bx, y: by, w: ancho, h: alto, abajo: lado === "abajo", lado, compacta, libre: true });
  }
  // De costado: centrada en alto sobre el punto, dentro de la franja libre.
  const byLateral = Math.max(arriba, Math.min(y - alto / 2, limiteAbajo - alto));
  if (y >= byLateral + BORDE_DEL_PICO - 6 && y <= byLateral + alto - BORDE_DEL_PICO + 6) {
    const derecha = x + SEPARACION;
    const izquierda = x - SEPARACION - ancho;
    if (derecha + ancho <= anchoDelLienzo - MARGEN) candidatas.push({ x: derecha, y: byLateral, w: ancho, h: alto, abajo: false, lado: "derecha", compacta, libre: true });
    if (izquierda >= MARGEN) candidatas.push({ x: izquierda, y: byLateral, w: ancho, h: alto, abajo: false, lado: "izquierda", compacta, libre: true });
  }
  return candidatas;
}

/**
 * Dónde queda la tarjeta (sin la animación de entrada) y de qué lado del
 * punto. Sin entorno, arriba del punto y centrada, o abajo si no cabe bajo la
 * franja `arriba`. Con `ocupadas` (los marcadores visibles sin el del punto y
 * los rótulos de manzana), la tarjeta NUNCA tapa ninguna: prueba la entera
 * arriba y abajo, centrada y corrida, y de costado; si ninguna queda libre,
 * la compacta (sólo el título y la hora) en las mismas posiciones; si
 * tampoco, devuelve `libre: false` y no se dibuja (la cámara que acompaña le
 * reserva lugar, ver `cajaConLugarParaTarjeta`). En la UMP 67 a 1024 px la
 * de "Formulario 9", con el 9 junto al borde derecho, tapaba el 2 y el
 * rótulo de su manzana.
 */
export function cajaDeTarjeta(x: number, y: number, anchoDelLienzo: number, arriba = 8, entorno: EntornoDeTarjeta = {}): CajaDeTarjeta {
  const centrada = Math.max(MARGEN, Math.min(x - ANCHO / 2, anchoDelLienzo - ANCHO - MARGEN));
  const encima = y - SEPARACION - ALTO;
  const debajo = y + SEPARACION;
  const porDefecto: CajaDeTarjeta = encima < arriba
    ? { x: centrada, y: debajo, w: ANCHO, h: ALTO, abajo: true, lado: "abajo", compacta: false, libre: true }
    : { x: centrada, y: encima, w: ANCHO, h: ALTO, abajo: false, lado: "arriba", compacta: false, libre: true };
  const ocupadas = entorno.ocupadas ?? [];
  if (!ocupadas.length) return porDefecto;
  const limiteAbajo = entorno.limiteAbajo ?? Infinity;
  const tapa = (caja: CajaDeTarjeta) => ocupadas.reduce((suma, otra) => suma + areaTapada(conPico(caja), otra, 2), 0);
  const enteras = posiciones(x, y, anchoDelLienzo, arriba, limiteAbajo, ANCHO, ALTO, false);
  const libreEntera = enteras.find((caja) => tapa(caja) === 0);
  if (libreEntera) return libreEntera;
  const compactas = posiciones(x, y, anchoDelLienzo, arriba, limiteAbajo, ANCHO_COMPACTA, ALTO_COMPACTA, true);
  const libreCompacta = compactas.find((caja) => tapa(caja) === 0);
  if (libreCompacta) return libreCompacta;
  // Sin posición que quepa en la franja libre, la de siempre, si no tapa a nadie.
  if (!enteras.length && tapa(porDefecto) === 0) return porDefecto;
  return { ...(compactas[0] ?? enteras[0] ?? porDefecto), libre: false };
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
  entorno: EntornoDeTarjeta = {},
) {
  if (estado.alfa <= 0.01) return;
  const caja = cajaDeTarjeta(x, y, anchoDelLienzo, arriba, entorno);
  if (!caja.libre) return;
  const { w: ancho, h: alto } = caja;
  // La entrada acerca la tarjeta al punto desde su lado.
  const bx = caja.lado === "derecha" ? caja.x + estado.subida : caja.lado === "izquierda" ? caja.x - estado.subida : caja.x;
  const by = caja.lado === "abajo" ? caja.y - estado.subida : caja.lado === "arriba" ? caja.y + estado.subida : caja.y;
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
  ctx.roundRect(bx, by, ancho, alto, 12);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.beginPath();
  if (caja.lado === "abajo") {
    ctx.moveTo(x - PICO, by); ctx.lineTo(x, by - PICO); ctx.lineTo(x + PICO, by);
  } else if (caja.lado === "arriba") {
    ctx.moveTo(x - PICO, by + alto); ctx.lineTo(x, by + alto + PICO); ctx.lineTo(x + PICO, by + alto);
  } else if (caja.lado === "derecha") {
    ctx.moveTo(bx, y - PICO); ctx.lineTo(bx - PICO, y); ctx.lineTo(bx, y + PICO);
  } else {
    ctx.moveTo(bx + ancho, y - PICO); ctx.lineTo(bx + ancho + PICO, y); ctx.lineTo(bx + ancho, y + PICO);
  }
  ctx.fill();
  ctx.strokeStyle = tintas.borde;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx + 0.5, by + 0.5, ancho - 1, alto - 1, 12);
  ctx.stroke();

  // Fila 1: el marcador en miniatura, el formulario y la hora.
  dibujarMarcador(ctx, bx + 20, by + 20, datos.numero, datos.color, { tinta: tintas.tinta, sombra: tintas.sombra }, { r: 9, forma: datos.forma, fuente: tintas.fuente });
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  ctx.fillStyle = tintas.suave;
  ctx.font = `600 12px ${tintas.fuente}`;
  ctx.fillText(datos.hora, bx + ancho - 12, by + 20);
  const anchoHora = ctx.measureText(datos.hora).width;
  ctx.textAlign = "left";
  ctx.fillStyle = tintas.texto;
  ctx.font = `700 13px ${tintas.fuente}`;
  ctx.fillText(datos.titulo, bx + 36, by + 20, Math.max(40, ancho - 36 - 12 - anchoHora - 8));
  if (caja.compacta) {
    ctx.restore();
    return;
  }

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
  ctx.fillText(datos.resultado.texto, bx + 25, by + 67.5, ancho - 37);
  ctx.restore();
}

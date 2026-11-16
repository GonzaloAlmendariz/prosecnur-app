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
 *   `libre: false` tapa algún marcador (último recurso) y con `visible: false`
 *   no hay lugar sin tapar algo intocable.
 * - `dibujarTarjetaEnCaja(...)`: la dibuja en una caja ya decidida.
 * - `medirTarjeta(ctx, datos, fuente)`: el ancho justo para su texto, que se
 *   pasa en `entorno.medida` (GPS de la jornada).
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

/**
 * Medidas de la tarjeta sin medir su texto (Recorrido por GPS y la cámara que acompaña). Antes medía 214 x 82 y en
 * GPS de la jornada tapaba la manzana del formulario, su rótulo y los marcadores vecinos; ahora 192 x 66, con los
 * mismos datos en renglones más juntos. Quien tiene el contexto mide la suya (`medirTarjeta`) y la pasa en `entorno`.
 */
const ANCHO = 192;
const ALTO = 66;
/** La variante compacta: sólo la fila del título con la hora, para cuando la entera no cabe sin tapar a nadie. */
const ANCHO_COMPACTA = 164;
const ALTO_COMPACTA = 34;
/** Entre qué anchos queda la tarjeta medida: no se encoge bajo el título ni crece sin tope con un resultado largo. */
const ANCHO_MINIMO = 150;
const ANCHO_MAXIMO = 240;

/** Geometría interna de la tarjeta entera (renglones, chips y márgenes), en píxeles de pantalla. */
const FILA_TITULO = 16;
const FILA_CHIPS = 28;
const ALTO_DE_CHIP = 15;
const FILA_RESULTADO = 53;
const RELLENO = 10;
/** Donde empieza el título: después del marcador en miniatura (radio 8, centrado a 16 px del borde). */
const INICIO_DEL_TITULO = 30;
const RADIO_DEL_MARCADOR = 8;
const fuenteDelTitulo = (fuente: string) => `700 12px ${fuente}`;
const fuenteDeLaHora = (fuente: string) => `600 11px ${fuente}`;
const fuenteDelChip = (fuente: string) => `600 10.5px ${fuente}`;
const fuenteDelResultado = (fuente: string) => `500 11px ${fuente}`;

/** Lo que mide la tarjeta con su texto, entera y compacta. */
export type MedidaDeTarjeta = { ancho: number; anchoCompacta: number };

/**
 * El ancho justo para el texto de la tarjeta, entre `ANCHO_MINIMO` y `ANCHO_MAXIMO`: "Cuenta, 22 m de su manzana" no
 * necesita los 192 px de la tarjeta sin medir y "En observación, 1.2 km de su manzana" no se comprime.
 */
export function medirTarjeta(ctx: CanvasRenderingContext2D, datos: DatosDeTarjeta, fuente: string): MedidaDeTarjeta {
  ctx.save();
  ctx.font = fuenteDelTitulo(fuente);
  const titulo = ctx.measureText(datos.titulo).width;
  ctx.font = fuenteDeLaHora(fuente);
  const hora = ctx.measureText(datos.hora).width;
  ctx.font = fuenteDelChip(fuente);
  const chips = datos.chips.reduce((suma, chip) => suma + ctx.measureText(chip.texto).width + (chip.punto || chip.forma ? 23 : 14) + 5, 0);
  ctx.font = fuenteDelResultado(fuente);
  const resultado = ctx.measureText(datos.resultado.texto).width + (datos.resultado.punto ? 22 : RELLENO);
  ctx.restore();
  const fila1 = INICIO_DEL_TITULO + titulo + 8 + hora + RELLENO;
  const ajustar = (ancho: number) => Math.ceil(Math.max(ANCHO_MINIMO, Math.min(ANCHO_MAXIMO, ancho)));
  return { ancho: ajustar(Math.max(fila1, RELLENO + chips, resultado + RELLENO)), anchoCompacta: ajustar(fila1) };
}

/** Lo que la tarjeta no debe tapar y hasta dónde puede bajar. */
export type EntornoDeTarjeta = {
  /** Las cajas de los marcadores visibles (y flechas), en pantalla: preferible no taparlas. */
  ocupadas?: readonly CajaEnPantalla[];
  /**
   * Lo que la tarjeta no tapa nunca, ni como último recurso: el propio
   * marcador y los rótulos de manzana.
   */
  intocables?: readonly CajaEnPantalla[];
  /** Hasta qué y llega la zona libre (el borde de arriba de la leyenda). */
  limiteAbajo?: number;
  /**
   * Lo que la tarjeta no tapa si hay otro lugar, aunque para eso vaya compacta: la manzana del propio formulario y la
   * línea a su borde. Si el punto cae dentro de su manzana y todo lugar la toca, va donde menos tapa.
   */
  evitar?: readonly CajaEnPantalla[];
  /** Lo que conviene no tapar, sin pasar a compacta por eso: las otras manzanas de la jornada. */
  suaves?: readonly CajaEnPantalla[];
  /** Probar los costados del punto antes que abajo: arriba, a un lado y recién después abajo. */
  preferirCostados?: boolean;
  /** El ancho medido de la tarjeta (`medirTarjeta`); sin él, el de siempre. */
  medida?: MedidaDeTarjeta;
};

/** De qué lado del punto queda la tarjeta: el pico apunta al punto desde ese lado. */
export type LadoDeTarjeta = "arriba" | "abajo" | "derecha" | "izquierda";

/**
 * `compacta`: sólo la fila del título. `libre`: no toca ninguna caja ocupada
 * ni intocable. `visible`: se dibuja; una tarjeta que no es libre se dibuja
 * igual (compacta, donde menos tapa) salvo que tape algo intocable.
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
  visible: boolean;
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
function posiciones(x: number, y: number, anchoDelLienzo: number, arriba: number, limiteAbajo: number, ancho: number, alto: number, compacta: boolean, preferirCostados = false): CajaDeTarjeta[] {
  const centrada = Math.max(MARGEN, Math.min(x - ancho / 2, anchoDelLienzo - ancho - MARGEN));
  const candidatas: CajaDeTarjeta[] = [];
  const horizontales = [centrada, x - ancho / 2 - 50, x - ancho / 2 + 50, x - ancho + 30, x - 30, x - ancho + BORDE_DEL_PICO, x - BORDE_DEL_PICO]
    .map((bx) => Math.max(MARGEN, Math.min(bx, anchoDelLienzo - ancho - MARGEN)))
    // El pico (7 px a cada lado del punto) queda en el tramo recto del borde, no en la curva.
    .filter((bx, indice, todas) => todas.indexOf(bx) === indice && x >= bx + BORDE_DEL_PICO && x <= bx + ancho - BORDE_DEL_PICO);
  const vertical = (lado: "arriba" | "abajo") => {
    const by = lado === "abajo" ? y + SEPARACION : y - SEPARACION - alto;
    if (lado === "abajo" ? by + alto > limiteAbajo : by < arriba) return;
    for (const bx of horizontales) candidatas.push({ x: bx, y: by, w: ancho, h: alto, abajo: lado === "abajo", lado, compacta, libre: true, visible: true });
  };
  // De costado: centrada en alto sobre el punto, dentro de la franja libre.
  const costados = () => {
    const byLateral = Math.max(arriba, Math.min(y - alto / 2, limiteAbajo - alto));
    if (y < byLateral + BORDE_DEL_PICO - 6 || y > byLateral + alto - BORDE_DEL_PICO + 6) return;
    const derecha = x + SEPARACION;
    const izquierda = x - SEPARACION - ancho;
    if (derecha + ancho <= anchoDelLienzo - MARGEN) candidatas.push({ x: derecha, y: byLateral, w: ancho, h: alto, abajo: false, lado: "derecha", compacta, libre: true, visible: true });
    if (izquierda >= MARGEN) candidatas.push({ x: izquierda, y: byLateral, w: ancho, h: alto, abajo: false, lado: "izquierda", compacta, libre: true, visible: true });
  };
  vertical("arriba");
  if (preferirCostados) costados();
  vertical("abajo");
  if (!preferirCostados) costados();
  return candidatas;
}

/**
 * Dónde queda la tarjeta (sin la animación de entrada) y de qué lado del
 * punto. Sin entorno, arriba del punto y centrada, o abajo si no cabe bajo la
 * franja `arriba`. Con entorno, en este orden:
 * 1. la entera en la primera posición libre (arriba y abajo, centrada y
 *    corrida, y de costado);
 * 2. la compacta (sólo el título y la hora) en la primera posición libre;
 * 3. (la cámara que acompaña se mueve lo justo para que quepa, ver
 *    `planearTarjeta`; aquí no hay cámara);
 * 4. como último recurso, la compacta donde menos marcadores tapa, sin tocar
 *    nada `intocable` (el propio marcador, los rótulos de manzana).
 * Cada formulario que llega muestra su tarjeta: antes, sin lugar libre, no se
 * dibujaba y en la UMP 67 faltaban la del 9 a 1440 px y las del 7 y el 10 a
 * 1024. Sólo si toda posición toca algo intocable queda `visible: false`.
 */
export function cajaDeTarjeta(x: number, y: number, anchoDelLienzo: number, arriba = 8, entorno: EntornoDeTarjeta = {}): CajaDeTarjeta {
  const ancho = entorno.medida?.ancho ?? ANCHO;
  const anchoCompacta = entorno.medida?.anchoCompacta ?? ANCHO_COMPACTA;
  const centrada = Math.max(MARGEN, Math.min(x - ancho / 2, anchoDelLienzo - ancho - MARGEN));
  const encima = y - SEPARACION - ALTO;
  const debajo = y + SEPARACION;
  const porDefecto: CajaDeTarjeta = encima < arriba
    ? { x: centrada, y: debajo, w: ancho, h: ALTO, abajo: true, lado: "abajo", compacta: false, libre: true, visible: true }
    : { x: centrada, y: encima, w: ancho, h: ALTO, abajo: false, lado: "arriba", compacta: false, libre: true, visible: true };
  const ocupadas = entorno.ocupadas ?? [];
  const intocables = entorno.intocables ?? [];
  const evitar = entorno.evitar ?? [];
  const suaves = entorno.suaves ?? [];
  if (!ocupadas.length && !intocables.length && !evitar.length && !suaves.length) return porDefecto;
  const limiteAbajo = entorno.limiteAbajo ?? Infinity;
  const tapa = (caja: CajaDeTarjeta, cajas: readonly CajaEnPantalla[]) => cajas.reduce((suma, otra) => suma + areaTapada(conPico(caja), otra, 2), 0);
  const libre = (caja: CajaDeTarjeta) => tapa(caja, ocupadas) === 0 && tapa(caja, intocables) === 0;
  const preferirCostados = entorno.preferirCostados ?? false;
  const enteras = posiciones(x, y, anchoDelLienzo, arriba, limiteAbajo, ancho, ALTO, false, preferirCostados);
  const compactas = posiciones(x, y, anchoDelLienzo, arriba, limiteAbajo, anchoCompacta, ALTO_COMPACTA, true, preferirCostados);
  // La de menor costo (lo que tapa de `evitar` y luego de `suaves`); a igual costo, la primera en preferencia.
  const menosTapa = (cajas: readonly CajaDeTarjeta[]) => {
    let mejor: CajaDeTarjeta | null = null;
    let menor: [number, number] = [Infinity, Infinity];
    for (const caja of cajas) {
      const costo: [number, number] = [tapa(caja, evitar), tapa(caja, suaves)];
      if (costo[0] < menor[0] || (costo[0] === menor[0] && costo[1] < menor[1])) {
        menor = costo;
        mejor = caja;
      }
    }
    return mejor;
  };
  const enterasLibres = enteras.filter(libre);
  const compactasLibres = compactas.filter(libre);
  const sinEvitar = (caja: CajaDeTarjeta) => tapa(caja, evitar) === 0;
  // 1. La entera sin tapar nada de lo que se evita; entre ellas, la que menos manzanas ajenas tapa.
  const entera = menosTapa(enterasLibres.filter(sinEvitar));
  if (entera) return entera;
  // 2. La compacta, igual.
  const compacta = menosTapa(compactasLibres.filter(sinEvitar));
  if (compacta) return compacta;
  // 3. Libre de marcadores y rótulos, la que menos tapa la manzana propia (el punto cae dentro de ella).
  const menor = menosTapa([...enterasLibres, ...compactasLibres]);
  if (menor) return menor;
  // Sin posición que quepa en la franja libre, la de siempre, si no tapa a nadie.
  if (!enteras.length && libre(porDefecto)) return porDefecto;
  // Último recurso: la compacta que menos tapa, nunca sobre algo intocable.
  const centradaCompacta = Math.max(MARGEN, Math.min(x - anchoCompacta / 2, anchoDelLienzo - anchoCompacta - MARGEN));
  const compactaPorDefecto: CajaDeTarjeta = { ...porDefecto, x: centradaCompacta, y: porDefecto.lado === "abajo" ? debajo : y - SEPARACION - ALTO_COMPACTA, w: anchoCompacta, h: ALTO_COMPACTA, compacta: true };
  const candidatas = compactas.length ? compactas : [compactaPorDefecto];
  let mejor: CajaDeTarjeta | null = null;
  let menorArea = Infinity;
  for (const caja of candidatas) {
    if (tapa(caja, intocables) > 0) continue;
    const area = tapa(caja, ocupadas);
    if (area < menorArea) {
      menorArea = area;
      mejor = caja;
    }
  }
  if (mejor) return { ...mejor, libre: false, visible: true };
  return { ...(compactas[0] ?? enteras[0] ?? porDefecto), libre: false, visible: false };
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
  dibujarTarjetaEnCaja(ctx, x, y, datos, estado, tintas, cajaDeTarjeta(x, y, anchoDelLienzo, arriba, entorno));
}

/**
 * La tarjeta en una caja ya decidida (`cajaDeTarjeta` o la que se fijó al
 * aparecer): mientras se ve, no cambia de variante ni de lado y sigue al
 * punto (x, y) si la cámara se mueve.
 */
export function dibujarTarjetaEnCaja(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  datos: DatosDeTarjeta,
  estado: EstadoDeTarjeta,
  tintas: TintasDeTarjeta,
  caja: CajaDeTarjeta,
) {
  if (estado.alfa <= 0.01 || !caja.visible) return;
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
  ctx.shadowColor = conAlfa(tintas.sombra, 0.14);
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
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

  // Fila 1: el marcador en miniatura, el formulario y la hora. En la compacta, centrada en alto.
  const fila1 = by + (caja.compacta ? alto / 2 : FILA_TITULO);
  dibujarMarcador(ctx, bx + 16, fila1, datos.numero, datos.color, { tinta: tintas.tinta, sombra: tintas.sombra }, { r: RADIO_DEL_MARCADOR, forma: datos.forma, fuente: tintas.fuente });
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  ctx.fillStyle = tintas.suave;
  ctx.font = fuenteDeLaHora(tintas.fuente);
  ctx.fillText(datos.hora, bx + ancho - RELLENO, fila1);
  const anchoHora = ctx.measureText(datos.hora).width;
  ctx.textAlign = "left";
  ctx.fillStyle = tintas.texto;
  ctx.font = fuenteDelTitulo(tintas.fuente);
  ctx.fillText(datos.titulo, bx + INICIO_DEL_TITULO, fila1, Math.max(40, ancho - INICIO_DEL_TITULO - RELLENO - anchoHora - 8));
  if (caja.compacta) {
    ctx.restore();
    return;
  }

  // Fila 2: chips (sexo, edad con el punto de su grupo).
  let cx = bx + RELLENO;
  const medio = by + FILA_CHIPS + ALTO_DE_CHIP / 2;
  ctx.textAlign = "left";
  for (const chip of datos.chips) {
    ctx.font = fuenteDelChip(tintas.fuente);
    const conSigno = Boolean(chip.punto || chip.forma);
    const w = ctx.measureText(chip.texto).width + (conSigno ? 23 : 14);
    ctx.fillStyle = tintas.superficie2;
    ctx.beginPath();
    ctx.roundRect(cx, by + FILA_CHIPS, w, ALTO_DE_CHIP, ALTO_DE_CHIP / 2);
    ctx.fill();
    if (chip.forma) {
      // La forma del marcador en miniatura (7 px): cuadro el hombre, círculo la mujer.
      ctx.fillStyle = tintas.suave;
      if (chip.forma === "cuadro") {
        ctx.beginPath();
        ctx.roundRect(cx + 5.5, medio - 3.5, 7, 7, 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(cx + 9, medio, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (chip.punto) {
      ctx.fillStyle = chip.punto;
      ctx.beginPath();
      ctx.arc(cx + 9, medio, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = tintas.texto;
    ctx.fillText(chip.texto, cx + (conSigno ? 16 : 7), medio + 0.5);
    cx += w + 5;
  }

  // Fila 3: resultado y distancia.
  ctx.font = fuenteDelResultado(tintas.fuente);
  const conPunto = Boolean(datos.resultado.punto);
  if (datos.resultado.punto) {
    ctx.fillStyle = datos.resultado.punto;
    ctx.beginPath();
    ctx.arc(bx + 14, by + FILA_RESULTADO, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = tintas.suave;
  const inicio = conPunto ? 22 : RELLENO;
  ctx.fillText(datos.resultado.texto, bx + inicio, by + FILA_RESULTADO + 0.5, ancho - inicio - RELLENO);
  ctx.restore();
}

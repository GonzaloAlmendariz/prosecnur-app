/**
 * Geometría del viaje del bloque a la escena grabada (auditoría del editor, K8; sección Dirección: "la miniatura del
 * bloque viaja al guion y queda ahí"). Una copia del bloque sale del rectángulo que ocupa en el lienzo y llega a la
 * miniatura de la tarjeta "Escena grabada", con la duración y la curva del recorrido: es un objeto que cambia de
 * superficie.
 *
 * La copia se arma a la medida de su caja en la página (sin la escala del lienzo) y se mueve solo con `transform`:
 * una traslación y una escala uniforme, que no deforma el bloque. En el destino se encaja entero y centrado.
 *
 * Puro: lo prueba `geometriaDelViaje.test.ts`.
 */

export type Caja = { left: number; top: number; width: number; height: number };
export type Pose = { x: number; y: number; escala: number };

/** Dónde empieza: la caja del bloque en la pantalla, a partir de su medida sin escalar. */
export function poseDeOrigen(enPantalla: Caja, ancho: number, alto: number): Pose {
  const escala = ancho > 0 ? enPantalla.width / ancho : 1;
  return { x: enPantalla.left, y: enPantalla.top, escala: Number.isFinite(escala) && escala > 0 ? escala : 1 };
}

/** Dónde termina: el bloque entero dentro del destino, centrado y sin deformarse. */
export function poseDeDestino(destino: Caja, ancho: number, alto: number): Pose {
  if (ancho <= 0 || alto <= 0) return { x: destino.left, y: destino.top, escala: 1 };
  const escala = Math.min(destino.width / ancho, destino.height / alto);
  return {
    x: destino.left + (destino.width - ancho * escala) / 2,
    y: destino.top + (destino.height - alto * escala) / 2,
    escala,
  };
}

export const transformDe = (p: Pose): string => `translate(${round(p.x)}px, ${round(p.y)}px) scale(${round(p.escala, 4)})`;

/**
 * Los cuadros del viaje: sale a plena vista, viaja con la curva del recorrido (`curva`, en el tramo y no en toda la
 * animación, para que la llegada no se coma el fundido) y se funde con la miniatura en el último cuarto, que ya está
 * debajo. Solo `transform` y `opacity`.
 */
export function cuadrosDelViaje(desde: Pose, hasta: Pose, curva = "linear"): Keyframe[] {
  return [
    { transform: transformDe(desde), opacity: 1, offset: 0, easing: curva },
    { transform: transformDe(hasta), opacity: 1, offset: 0.75 },
    { transform: transformDe(hasta), opacity: 0, offset: 1 },
  ];
}

/** Lee un token de duración ("520ms", "0.52s"); si no se puede leer, el de reserva. */
export function msDelToken(valor: string, reserva: number): number {
  const m = /^\s*(\d+(?:\.\d+)?)(ms|s)\s*$/.exec(valor);
  if (!m) return reserva;
  return Number(m[1]) * (m[2] === "s" ? 1000 : 1);
}

function round(n: number, decimales = 2): number {
  const f = 10 ** decimales;
  return Math.round(n * f) / f;
}

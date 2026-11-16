import { aPantalla, encuadre, type Camara, type Caja, type Tamano } from "../../../../hojasRuta/mapa/lienzo/camara";
import { cajaDeMarcadorDibujado, RADIO_DE_FORMULARIO } from "../lienzo/marcador";
import type { RotuloRecordado } from "../lienzo/memoriaDelLienzo";
import { ubicarRotuloRecordado, type CajaEnPantalla } from "../lienzo/separar";
import { cajaDeTarjeta, type CajaDeTarjeta } from "../lienzo/tarjetaEmergente";

/**
 * Dónde va la tarjeta del formulario que llega y si la cámara que acompaña
 * tiene que moverse para que quepa. Cada formulario que llega muestra su
 * tarjeta; el orden de intentos es:
 * 1. la entera en un lugar libre, con la cámara donde está (o donde va a ir);
 * 2. la compacta en un lugar libre;
 * 3. la cámara se desplaza, se aleja o se acerca lo justo para que una de las
 *    dos quepa libre, sin sacar de la vista la manzana de la UMP;
 * 4. como último recurso, la compacta donde menos marcadores tapa
 *    (`cajaDeTarjeta`), nunca sobre el propio marcador ni un rótulo de manzana.
 * Antes la cámara sólo hacía lugar si el punto quedaba cerca del borde, y en
 * la UMP 67 la tarjeta del 9 (1440 px) y las del 7 y el 10 (1024 px) no se
 * dibujaban: el punto estaba lejos del borde pero rodeado de marcadores.
 *
 * API:
 * - `cajaDeCamara(camara, tamano, pad, franjas)`: la caja que, encuadrada con
 *   ese margen y esas franjas, da esa cámara (la inversa de `encuadre`).
 * - `tarjetaEnCamara(entrada, camara)`: el punto en pantalla y la caja de la
 *   tarjeta con esa cámara.
 * - `planearTarjeta(entrada)`: la tarjeta decidida y, si hace falta mover la
 *   cámara, la caja a la que vuela.
 */

export type FranjasDelLienzo = { arriba: number; abajo: number };

export type EntradaDeTarjeta = {
  /** La cámara donde estará el lienzo cuando aparezca la tarjeta (la actual o la del vuelo ya pedido). */
  camara: Camara;
  tamano: Tamano;
  /** Margen y franjas con que el lienzo encuadra la caja del vuelo. */
  pad: number;
  franjas: FranjasDelLienzo;
  /** La franja donde va la tarjeta: bajo la miga y sobre la leyenda medida. */
  zona: { arriba: number; abajo: number };
  /** El formulario que llega, en metros del mundo. */
  llegado: readonly [number, number];
  /** Los demás formularios a la vista, en metros del mundo. */
  otros: ReadonlyArray<readonly [number, number]>;
  /** Los rótulos de manzana, donde quedaron en el último cuadro. */
  rotulos?: ReadonlyArray<RotuloRecordado>;
  /** Las manzanas de la UMP: si se ven enteras, siguen viéndose después de mover la cámara. */
  manzanas?: ReadonlyArray<Caja>;
};

export type TarjetaEnCamara = { punto: [number, number]; tarjeta: CajaDeTarjeta; alcanzable: boolean };

export type PlanDeTarjeta = TarjetaEnCamara & {
  camara: Camara;
  /** La caja a la que vuela la cámara para hacerle lugar; `null` si no hace falta moverla. */
  caja: Caja | null;
};

/** La inversa de `encuadre` (sin `tapadoAbajo`): encuadrar esta caja con `pad` y `franjas` devuelve `camara`. */
export function cajaDeCamara(camara: Camara, tamano: Tamano, pad: number, franjas: FranjasDelLienzo): Caja {
  const arriba = Math.max(0, franjas.arriba);
  const abajo = Math.max(0, franjas.abajo);
  const reservado = Math.min(arriba + abajo, tamano.h / 2);
  const k = arriba + abajo > 0 ? reservado / (arriba + abajo) : 0;
  const visible = tamano.h - reservado;
  const mitadX = tamano.w / (camara.s * (1 + pad * 2)) / 2;
  const mitadY = visible / (camara.s * (1 + pad * 2)) / 2;
  const centroVisible = arriba * k + visible / 2;
  const cy = camara.y + (centroVisible - tamano.h / 2) / camara.s;
  return [camara.x - mitadX, cy - mitadY, camara.x + mitadX, cy + mitadY];
}

/** La caja que ocupa un marcador para apartar los rótulos de manzana, como en el dibujo. */
function cajaParaRotulos(x: number, y: number): CajaEnPantalla {
  return { x: x - RADIO_DE_FORMULARIO - 1, y: y - RADIO_DE_FORMULARIO - 1, w: RADIO_DE_FORMULARIO * 2 + 2, h: RADIO_DE_FORMULARIO * 2 + 2 };
}

export function tarjetaEnCamara(entrada: EntradaDeTarjeta, camara: Camara): TarjetaEnCamara {
  const { tamano, zona } = entrada;
  const limiteAbajo = tamano.h - zona.abajo;
  const dentro = ([x, y]: readonly [number, number]) => x >= 12 && x <= tamano.w - 12 && y >= zona.arriba + 12 && y <= limiteAbajo - 12;
  const punto = aPantalla(camara, tamano, entrada.llegado[0], entrada.llegado[1]);
  const otros = entrada.otros.map((otro) => aPantalla(camara, tamano, otro[0], otro[1])).filter(dentro);
  const paraRotulos = [cajaParaRotulos(punto[0], punto[1]), ...otros.map(([x, y]) => cajaParaRotulos(x, y))];
  const rotulos: CajaEnPantalla[] = [];
  for (const rotulo of entrada.rotulos ?? []) {
    const [ax, ay] = aPantalla(camara, tamano, rotulo.ancla[0], rotulo.ancla[1]);
    const puesto = ubicarRotuloRecordado({ x: ax, y: ay, w: rotulo.w, h: rotulo.h }, [...paraRotulos, ...rotulos], rotulo);
    rotulos.push({ x: puesto.x - rotulo.w / 2, y: puesto.y - rotulo.h / 2, w: rotulo.w, h: rotulo.h });
  }
  const tarjeta = cajaDeTarjeta(punto[0], punto[1], tamano.w, zona.arriba, {
    ocupadas: otros.map(([x, y]) => cajaDeMarcadorDibujado(x, y)),
    intocables: [cajaDeMarcadorDibujado(punto[0], punto[1]), ...rotulos],
    limiteAbajo,
  });
  return { punto, tarjeta, alcanzable: dentro(punto) };
}

/** ¿Las manzanas se ven enteras con esta cámara, entre las franjas? */
function manzanasALaVista(entrada: EntradaDeTarjeta, camara: Camara): boolean {
  const { tamano, franjas } = entrada;
  return (entrada.manzanas ?? []).every((caja) => {
    const [x0, y0] = aPantalla(camara, tamano, caja[0], caja[1]);
    const [x1, y1] = aPantalla(camara, tamano, caja[2], caja[3]);
    return Math.min(x0, x1) >= 0 && Math.max(x0, x1) <= tamano.w && Math.min(y0, y1) >= franjas.arriba && Math.max(y0, y1) <= tamano.h - franjas.abajo;
  });
}

const DIRECCIONES: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [0, -1], [1, 0], [-1, 0], [Math.SQRT1_2, Math.SQRT1_2], [-Math.SQRT1_2, Math.SQRT1_2], [Math.SQRT1_2, -Math.SQRT1_2], [-Math.SQRT1_2, -Math.SQRT1_2],
];

/**
 * Movimientos de cámara, del más corto al más largo. Desplazar (hasta 200 px)
 * saca la tarjeta de la miga, la leyenda o el borde; alejar (hasta la mitad
 * de la escala) le da aire contra los bordes; acercar (hasta 2.2 veces)
 * separa en pantalla los marcadores que la rodean, porque la tarjeta mide lo
 * mismo a cualquier zoom. Gana el movimiento más corto que la deja libre.
 */
function movimientos(camara: Camara): Array<{ camara: Camara; costo: number }> {
  const lista: Array<{ camara: Camara; costo: number }> = [];
  const desplazar = (base: Camara, px: number, py: number) => ({ x: base.x - px / base.s, y: base.y - py / base.s, s: base.s });
  for (const r of [24, 48, 72, 96, 128, 160, 200]) {
    for (const [dx, dy] of DIRECCIONES) lista.push({ camara: desplazar(camara, dx * r, dy * r), costo: r });
  }
  for (const f of [0.85, 0.72, 0.6, 0.5, 1.25, 1.5, 1.8, 2.2]) {
    const escalada = { ...camara, s: camara.s * f };
    const costo = (f < 1 ? 1 / f - 1 : f - 1) * 240;
    lista.push({ camara: escalada, costo });
    for (const r of [48, 96, 160]) {
      for (const [dx, dy] of DIRECCIONES) lista.push({ camara: desplazar(escalada, dx * r, dy * r), costo: costo + r });
    }
  }
  return lista.sort((a, b) => a.costo - b.costo);
}

export function planearTarjeta(entrada: EntradaDeTarjeta): PlanDeTarjeta {
  const base = tarjetaEnCamara(entrada, entrada.camara);
  if (base.tarjeta.libre && base.alcanzable) return { ...base, camara: entrada.camara, caja: null };
  const conManzanas = manzanasALaVista(entrada, entrada.camara);
  for (const movimiento of movimientos(entrada.camara)) {
    // La cámara que de verdad resulta de volar a esa caja (el encuadre acota la escala).
    const caja = cajaDeCamara(movimiento.camara, entrada.tamano, entrada.pad, entrada.franjas);
    const camara = encuadre(caja, entrada.tamano, entrada.pad, 0, entrada.franjas);
    if (conManzanas && !manzanasALaVista(entrada, camara)) continue;
    const intento = tarjetaEnCamara(entrada, camara);
    if (intento.alcanzable && intento.tarjeta.libre) return { ...intento, camara, caja };
  }
  return { ...base, camara: entrada.camara, caja: null };
}

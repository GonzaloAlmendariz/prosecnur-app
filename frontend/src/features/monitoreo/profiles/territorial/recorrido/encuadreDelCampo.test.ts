import { describe, expect, it } from "vitest";
import { encuadre } from "../../../../hojasRuta/mapa/lienzo/camara";
import { bloquesDelCampo, cajaDelCampoConRotulos, type RotuloParaEncuadre } from "./encuadreDelCampo";
import { FRANJAS_DEL_RECORRIDO, franjasMedidas, PAD_DEL_NIVEL } from "./encuadreDelNivel";

// Todo el campo con seis distritos; San Juan de Miraflores y Chorrillos, al sur, con sus rótulos cerca: la pila
// baja el de Chorrillos bajo el de San Juan.
const CAJA = [0, 0, 10000, 8000] as const;
const ROTULOS: RotuloParaEncuadre[] = [
  { x: 2500, y: 1500, w: 96 },
  { x: 6500, y: 1200, w: 104 },
  { x: 4200, y: 3800, w: 118 },
  { x: 8200, y: 4200, w: 96 },
  { x: 6100, y: 7000, w: 172 }, // San Juan de Miraflores
  { x: 5200, y: 7500, w: 100 }, // Chorrillos
];
const pad = PAD_DEL_NIVEL.campo;

function fuera(tamano: { w: number; h: number }, franjas: { arriba: number; abajo: number }, caja: readonly [number, number, number, number]) {
  const bloques = bloquesDelCampo(ROTULOS, encuadre(caja, tamano, pad, 0, franjas), tamano);
  return bloques.filter((b) => b.y < franjas.arriba || b.y + b.h > tamano.h - franjas.abajo || b.x < 12 || b.x + b.w > tamano.w - 12);
}

describe("encuadre de Todo el campo con los rótulos de distrito enteros", () => {
  it("la franja de abajo es la medida de la leyenda, con aire, y nunca menos que la fija", () => {
    // 1024 x 600: lienzo de 379 px, leyenda desde y = 318.
    expect(franjasMedidas(379, 318)).toEqual({ arriba: FRANJAS_DEL_RECORRIDO.arriba, abajo: 72 });
    // Con el pie sobre la leyenda la franja crece.
    expect(franjasMedidas(379, 282).abajo).toBe(108);
    expect(franjasMedidas(379, undefined)).toEqual({ ...FRANJAS_DEL_RECORRIDO });
    expect(franjasMedidas(900, 860).abajo).toBe(FRANJAS_DEL_RECORRIDO.abajo);
  });

  it("1024 x 600: con la caja de los contornos, el bloque de Chorrillos quedaba bajo la leyenda y el borde", () => {
    const tamano = { w: 612, h: 379 };
    const franjas = franjasMedidas(379, 318);
    expect(fuera(tamano, franjas, CAJA).length).toBeGreaterThan(0);
  });

  it("1024 x 600: ampliada, todos los bloques quedan enteros bajo la miga y sobre la leyenda", () => {
    const tamano = { w: 612, h: 379 };
    const franjas = franjasMedidas(379, 318);
    const caja = cajaDelCampoConRotulos({ caja: CAJA, rotulos: ROTULOS, tamano, pad, franjas });
    expect(fuera(tamano, franjas, caja)).toEqual([]);
    // Amplía, no corre: los contornos siguen dentro.
    expect(caja[0]).toBeLessThanOrEqual(CAJA[0]);
    expect(caja[1]).toBeLessThanOrEqual(CAJA[1]);
    expect(caja[2]).toBeGreaterThanOrEqual(CAJA[2]);
    expect(caja[3]).toBeGreaterThanOrEqual(CAJA[3]);
  });

  it("con el pie sobre la leyenda (franja de 108 px) también caben", () => {
    const tamano = { w: 612, h: 379 };
    const franjas = franjasMedidas(379, 282);
    const caja = cajaDelCampoConRotulos({ caja: CAJA, rotulos: ROTULOS, tamano, pad, franjas });
    expect(fuera(tamano, franjas, caja)).toEqual([]);
  });

  it("1440 x 1000, donde ya cabían, la caja no cambia", () => {
    const tamano = { w: 1028, h: 779 };
    const franjas = franjasMedidas(779, 718);
    expect(fuera(tamano, franjas, CAJA)).toEqual([]);
    expect(cajaDelCampoConRotulos({ caja: CAJA, rotulos: ROTULOS, tamano, pad, franjas })).toEqual([...CAJA]);
  });
});

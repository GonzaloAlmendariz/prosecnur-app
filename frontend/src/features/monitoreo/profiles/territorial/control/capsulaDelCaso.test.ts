/**
 * Quinta ronda de pulido (QA del 16/11), mapa del caso en la Bandeja con el punto lejos de su manzana:
 * Q1, la cápsula no tapa nunca la manzana (a 1024x600 caía en medio del mapa, sobre la UMP 77 del caso 0303623c);
 * Q4, la flecha de la cápsula y la línea punteada dicen el mismo rumbo (caso 55d44a44: flecha al noroeste y línea al
 * noreste).
 */
import { describe, expect, it } from "vitest";
import { ALTO_DE_LA_CAPSULA, FRANJAS_DEL_CASO, libreSobreLaAtribucion } from "./gpsJornadaModel";
import {
  cajaDeLaCapsula,
  manzanaConAire,
  planearCasoLejano,
  rectoDeLaCapsula,
  salidaDelRayo,
  seTocan,
  type CajaEnPantalla,
} from "./capsulaDelCaso";

/** La manzana relativa al punto de su borde más cercano al GPS: queda detrás de ese punto, mirando el rumbo. */
function manzanaDetras(angulo: number, ancho: number, alto: number): CajaEnPantalla {
  const cx = -Math.cos(angulo) * ancho / 2;
  const cy = -Math.sin(angulo) * alto / 2;
  return { x0: cx - ancho / 2, y0: cy - alto / 2, x1: cx + ancho / 2, y1: cy + alto / 2 };
}

const MAPAS = [
  { nombre: "1024x600", w: 380, h: 230 },
  { nombre: "1024x600 estrecho", w: 330, h: 230 },
  { nombre: "1440x1000", w: 520, h: 260 },
  { nombre: "1710x1107", w: 676, h: 260 },
];
const RUMBOS = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8 - Math.PI);
const MANZANAS = [
  { w: 40, h: 30 },
  { w: 110, h: 70 },
];

describe("la cápsula del caso lejano no tapa la manzana y va sobre el rumbo (Q1, Q4)", () => {
  for (const mapa of MAPAS) {
    it(`en el mapa de ${mapa.nombre} (${mapa.w}x${mapa.h}), en 16 rumbos y dos tamaños de manzana`, () => {
      const techo = libreSobreLaAtribucion(mapa.h, undefined);
      const pie = mapa.h - FRANJAS_DEL_CASO.abajo;
      for (const angulo of RUMBOS) {
        for (const tamano of MANZANAS) {
          // "858 m de su manzana" con "Cae en San Juan de Lurigancho": unos 250 px.
          const anchoCapsula = Math.min(mapa.w - 20, 250);
          const plan = planearCasoLejano({
            ancho: mapa.w,
            alto: mapa.h,
            techoDeLaCapsula: techo,
            pieDeLaManzana: pie,
            anchoCapsula,
            angulo,
            manzana: manzanaDetras(angulo, tamano.w, tamano.h),
          });
          const caso = `${mapa.nombre}, rumbo ${Math.round((angulo * 180) / Math.PI)}°, manzana ${tamano.w}x${tamano.h}`;
          expect(plan, caso).not.toBeNull();
          if (!plan) continue;
          const capsula = cajaDeLaCapsula(plan.capsula, anchoCapsula);
          const manzana = manzanaConAire(plan.manzana);
          // Q1: la cápsula no toca la manzana (con su aire y su rótulo) ni el plano.
          expect(seTocan(capsula, manzana), caso).toBe(false);
          if (plan.plano) {
            const plano = { x0: plan.plano.x, y0: plan.plano.y, x1: plan.plano.x + plan.plano.w, y1: plan.plano.y + plan.plano.h };
            expect(seTocan(plano, capsula), caso).toBe(false);
            expect(seTocan(plano, manzana), caso).toBe(false);
          }
          // La manzana queda dentro del mapa, sobre la escala, el zoom y la fuente de las vías.
          expect(manzana.x0, caso).toBeGreaterThanOrEqual(10);
          expect(manzana.x1, caso).toBeLessThanOrEqual(mapa.w - 10);
          expect(manzana.y0, caso).toBeGreaterThanOrEqual(10);
          expect(manzana.y1, caso).toBeLessThanOrEqual(pie);
          // La cápsula queda dentro del mapa y sobre la fuente de las vías.
          expect(capsula.x0, caso).toBeGreaterThanOrEqual(9.5);
          expect(capsula.x1, caso).toBeLessThanOrEqual(mapa.w - 9.5);
          expect(capsula.y0, caso).toBeGreaterThanOrEqual(9.5);
          expect(capsula.y1, caso).toBeLessThanOrEqual(techo - 9.5);
          // Q4: la línea del borde de la manzana al centro de la cápsula va sobre el rumbo de la flecha.
          const rumboDeLaLinea = Math.atan2(plan.capsula.y - plan.origen.y, plan.capsula.x - plan.origen.x);
          const diferencia = Math.abs(Math.atan2(Math.sin(rumboDeLaLinea - angulo), Math.cos(rumboDeLaLinea - angulo)));
          expect(diferencia, caso).toBeLessThan(0.02);
          // Y se ve: la cápsula no se come la línea entera.
          expect(Math.hypot(plan.capsula.x - plan.origen.x, plan.capsula.y - plan.origen.y), caso).toBeGreaterThan(ALTO_DE_LA_CAPSULA / 2);
        }
      }
    });
  }

  it("el caso 0303623c a 1024x600: la cápsula al sur ya no cae en medio del mapa sobre la manzana", () => {
    // Mapa del inspector de 380x230; el punto al sureste. Antes la cápsula iba a y = 230 - 103 = 127, el centro.
    const angulo = Math.atan2(0.55, 0.83);
    const plan = planearCasoLejano({
      ancho: 380,
      alto: 230,
      techoDeLaCapsula: libreSobreLaAtribucion(230, undefined),
      pieDeLaManzana: 230 - FRANJAS_DEL_CASO.abajo,
      anchoCapsula: 250,
      angulo,
      manzana: manzanaDetras(angulo, 60, 40),
    })!;
    const capsula = cajaDeLaCapsula(plan.capsula, 250);
    expect(seTocan(capsula, manzanaConAire(plan.manzana))).toBe(false);
    // La manzana queda al noroeste de la cápsula: del lado opuesto al rumbo.
    expect((plan.manzana.x0 + plan.manzana.x1) / 2).toBeLessThan(plan.capsula.x);
    expect(plan.manzana.y1).toBeLessThan(capsula.y0);
  });

  it("la salida del rayo va hacia el rumbo: al noroeste, la cápsula queda arriba y a la izquierda del origen", () => {
    const recto = rectoDeLaCapsula(676, 186, 200);
    const noroeste = -Math.PI * 0.6;
    const salida = salidaDelRayo(400, 140, noroeste, recto)!;
    expect(salida.x).toBeLessThan(400);
    expect(salida.y).toBeLessThan(140);
    expect(Math.atan2(salida.y - 140, salida.x - 400)).toBeCloseTo(noroeste, 5);
    // Una cápsula tan ancha como el mapa: su centro solo puede ir en la vertical del medio.
    const angosto = rectoDeLaCapsula(300, 186, 280);
    expect(angosto.x0).toBe(angosto.x1);
    expect(salidaDelRayo(150, 120, -Math.PI / 2, angosto)).toEqual({ x: 150, y: angosto.y0 });
  });
});

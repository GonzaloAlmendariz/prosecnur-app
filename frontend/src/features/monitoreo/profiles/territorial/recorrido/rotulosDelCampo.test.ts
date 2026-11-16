import { describe, expect, it } from "vitest";
import { apilarRotulos, seTocanEnPantalla } from "../lienzo/separar";
import { FRANJAS_DEL_RECORRIDO, franjasMedidas } from "./encuadreDelNivel";
import { ALTO_APILADO, CENTRO_APILADO, ubicarRotulosDelCampo, type RotuloPorUbicar } from "./rotulosDelCampo";

/** Anchos como los mide el lienzo: nombre en 13 px bold (más 8) y píldora en 11 px bold (más 18). */
function rotulo(clave: string, x: number, y: number, nombre: string, pildora = "25 de 25 UMP"): RotuloPorUbicar {
  return { clave, x, y, anchoNombre: nombre.length * 7.6 + 8, anchoPildora: pildora.length * 6.4 + 18 };
}

// Todo el campo a 1024 x 600: lienzo de 612 x 339, miga hasta 52 y la leyenda medida desde y = 277. Los seis
// distritos quedan en una franja vertical estrecha, como en ACNURCG.
const SEIS = [
  rotulo("los-olivos", 270, 70, "Los Olivos"),
  rotulo("smp", 280, 112, "San Martín de Porres"),
  rotulo("sjl", 350, 122, "San Juan de Lurigancho"),
  rotulo("ate", 362, 172, "Ate"),
  rotulo("sjm", 330, 226, "San Juan de Miraflores", "24 de 25 UMP"),
  rotulo("chorrillos", 296, 250, "Chorrillos"),
];
const ANCHO = 612;
const ALTO = 339;
const zona = { arriba: FRANJAS_DEL_RECORRIDO.arriba, abajo: ALTO - franjasMedidas(ALTO, 277).abajo };

describe("rótulos de distrito en Todo el campo", () => {
  it("la zona libre va de la miga a la leyenda medida, con aire", () => {
    expect(franjasMedidas(ALTO, 277)).toEqual({ arriba: 52, abajo: 72 });
    expect(zona).toEqual({ arriba: 52, abajo: 267 });
    expect(franjasMedidas(ALTO, undefined)).toEqual({ ...FRANJAS_DEL_RECORRIDO });
  });

  it("antes, apilados (43 px cada uno), Chorrillos quedaba bajo la leyenda", () => {
    const centros = apilarRotulos(SEIS.map((r) => ({ x: r.x, y: r.y + CENTRO_APILADO, w: Math.max(r.anchoNombre, r.anchoPildora), h: ALTO_APILADO })), 6);
    expect(Math.max(...centros.map((c) => c.y + ALTO_APILADO / 2))).toBeGreaterThan(zona.abajo);
  });

  it("1024 x 600: los seis enteros en la zona libre, en una línea, sin tocarse (4 px) ni tocar la leyenda", () => {
    const ubicados = ubicarRotulosDelCampo(SEIS, ANCHO, zona);
    expect(ubicados.map((u) => u.clave)).toEqual(SEIS.map((r) => r.clave));
    for (const { caja, forma } of ubicados) {
      expect(forma).toBe("en-linea");
      expect(caja.x).toBeGreaterThanOrEqual(12);
      expect(caja.x + caja.w).toBeLessThanOrEqual(ANCHO - 12);
      expect(caja.y).toBeGreaterThanOrEqual(zona.arriba);
      expect(caja.y + caja.h).toBeLessThanOrEqual(zona.abajo);
    }
    for (let i = 0; i < ubicados.length; i += 1) {
      for (let j = 0; j < i; j += 1) expect(seTocanEnPantalla(ubicados[i].caja, ubicados[j].caja, 4)).toBe(false);
    }
  });

  it("el que se aparta de su distrito lleva una guía desde su punto hasta su borde", () => {
    const ubicados = ubicarRotulosDelCampo(SEIS, ANCHO, zona);
    const apartados = ubicados.filter((u) => u.guia);
    expect(apartados.length).toBeGreaterThan(0);
    for (const u of apartados) {
      const origen = SEIS.find((r) => r.clave === u.clave);
      expect(u.guia?.desde).toEqual([origen?.x, origen?.y]);
      const [gx, gy] = u.guia?.hasta ?? [0, 0];
      expect(gx).toBeGreaterThanOrEqual(u.caja.x - 0.01);
      expect(gx).toBeLessThanOrEqual(u.caja.x + u.caja.w + 0.01);
      expect(gy).toBeGreaterThanOrEqual(u.caja.y - 0.01);
      expect(gy).toBeLessThanOrEqual(u.caja.y + u.caja.h + 0.01);
    }
  });

  it("1440 x 1000, donde caben apilados, quedan exactamente como antes", () => {
    // Con el doble de alto los mismos distritos se separan el doble.
    const grandes = SEIS.map((r) => ({ ...r, x: r.x * 1.68, y: 52 + (r.y - 52) * 2.6 }));
    const zonaGrande = { arriba: 52, abajo: 779 - franjasMedidas(779, 718).abajo };
    const ubicados = ubicarRotulosDelCampo(grandes, 1028, zonaGrande);
    const centros = apilarRotulos(grandes.map((r) => ({ x: r.x, y: r.y + CENTRO_APILADO, w: Math.max(r.anchoNombre, r.anchoPildora), h: ALTO_APILADO })), 6);
    ubicados.forEach((u, i) => {
      expect(u.forma).toBe("apilado");
      expect(u.guia).toBeNull();
      expect(u.caja.x + u.caja.w / 2).toBeCloseTo(centros[i].x, 6);
      expect(u.caja.y + u.caja.h / 2).toBeCloseTo(centros[i].y, 6);
    });
  });
});

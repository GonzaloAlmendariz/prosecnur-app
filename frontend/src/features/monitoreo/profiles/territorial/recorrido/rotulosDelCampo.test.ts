import { describe, expect, it } from "vitest";
import { apilarRotulos, seTocanEnPantalla } from "../lienzo/separar";
import { FRANJAS_DEL_RECORRIDO, franjasMedidas } from "./encuadreDelNivel";
import { AIRE_DE_LA_GUIA, ALTO_APILADO, CENTRO_APILADO, MAX_APARTADOS, anclaPegada, apilarSinChoque, guiaCruzaCaja, ubicarRotulosDelCampo, type RotuloPorUbicar } from "./rotulosDelCampo";
import { contornosDeCobertura } from "../../../../hojasRuta/mapa/lienzo/capas";
import limaDistritos from "../../../../hojasRuta/limaDistrictCoverage.json";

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

// ---------- G7-3: la guía no cruza otro rótulo y su ancla no queda pegada a uno ajeno ----------

/** Las violaciones: una guía que entra en un rótulo ajeno (2 px de aire) o un ancla a menos de 6 px de uno. */
function violaciones(ubicados: ReturnType<typeof ubicarRotulosDelCampo>): string[] {
  const salida: string[] = [];
  for (const u of ubicados) {
    if (!u.guia) continue;
    const [ax, ay] = u.guia.desde;
    const [hx, hy] = u.guia.hasta;
    for (const otro of ubicados) {
      if (otro === u) continue;
      if (guiaCruzaCaja(ax, ay, hx, hy, otro.caja, AIRE_DE_LA_GUIA)) salida.push(`guía de ${u.clave} cruza ${otro.clave}`);
      if (anclaPegada(ax, ay, otro.caja)) salida.push(`ancla de ${u.clave} pegada a ${otro.clave}`);
    }
  }
  return salida;
}

// Todo el campo a 1024 x 600 en ACNURCG, medido por la QA (ronda 7): lienzo de 612 x 388 desde (84, 201), leyenda
// desde y = 327. El punto de Los Olivos (236.4, 132.3) queda 0.8 px bajo el nombre de San Juan de Lurigancho, que va
// en una línea sobre su distrito (300.4, 122.5).
const ACNURCG_1024 = [
  rotulo("los-olivos", 236.4, 132.3, "Los Olivos"),
  rotulo("smp", 229.4, 145.8, "San Martín de Porres"),
  rotulo("sjl", 300.4, 122.5, "San Juan de Lurigancho"),
  rotulo("ate", 330, 175, "Ate"),
  rotulo("sjm", 300, 240, "San Juan de Miraflores", "24 de 25 UMP"),
  rotulo("chorrillos", 276.4, 267.8, "Chorrillos"),
];
const ZONA_ACNURCG = { arriba: 52, abajo: 388 - franjasMedidas(388, 327).abajo };

describe("guías de Todo el campo (QA geo 7, G7-3)", () => {
  it("la geometría de 1024 obliga a apartar rótulos con guía", () => {
    expect(ZONA_ACNURCG).toEqual({ arriba: 52, abajo: 316 });
    const ubicados = ubicarRotulosDelCampo(ACNURCG_1024, 612, ZONA_ACNURCG);
    expect(ubicados.some((u) => u.guia)).toBe(true);
  });

  it("ninguna guía cruza otro rótulo y ningún ancla queda a menos de 6 px de un rótulo ajeno", () => {
    const ubicados = ubicarRotulosDelCampo(ACNURCG_1024, 612, ZONA_ACNURCG);
    expect(violaciones(ubicados)).toEqual([]);
    for (let i = 0; i < ubicados.length; i += 1) {
      for (let j = 0; j < i; j += 1) expect(seTocanEnPantalla(ubicados[i].caja, ubicados[j].caja, 4)).toBe(false);
    }
    for (const { caja } of ubicados) {
      expect(caja.y).toBeGreaterThanOrEqual(ZONA_ACNURCG.arriba);
      expect(caja.y + caja.h).toBeLessThanOrEqual(ZONA_ACNURCG.abajo);
    }
  });

  it("la de antes (SEIS, 612 x 339) tampoco cruza ni pega anclas", () => {
    expect(violaciones(ubicarRotulosDelCampo(SEIS, ANCHO, zona))).toEqual([]);
  });

  it("con distritos al azar en una franja estrecha, las guías nunca cruzan rótulos ni pegan anclas", () => {
    let semilla = 7;
    const azar = () => {
      semilla = (semilla * 16807) % 2147483647;
      return semilla / 2147483647;
    };
    const nombres = ["Los Olivos", "San Martín de Porres", "San Juan de Lurigancho", "Ate", "San Juan de Miraflores", "Chorrillos"];
    for (let caso = 0; caso < 60; caso += 1) {
      const rotulos = nombres.map((nombre, i) => rotulo(`d${i}`, 200 + azar() * 160, 90 + azar() * 200, nombre));
      expect(violaciones(ubicarRotulosDelCampo(rotulos, 612, ZONA_ACNURCG))).toEqual([]);
    }
  });

  it("el tramo y la caja: cruza, pasa al lado, termina antes", () => {
    const caja = { x: 10, y: 10, w: 20, h: 10 };
    expect(guiaCruzaCaja(0, 15, 40, 15, caja, 0)).toBe(true);
    expect(guiaCruzaCaja(0, 25, 40, 25, caja, 0)).toBe(false);
    expect(guiaCruzaCaja(0, 15, 8, 15, caja, 0)).toBe(false);
    expect(guiaCruzaCaja(0, 15, 9, 15, caja, 2)).toBe(true);
    expect(anclaPegada(20, 21, caja)).toBe(true);
    expect(anclaPegada(20, 29, caja)).toBe(false);
  });
});

// ---------- Lima y Callao en un estudio nacional (2026-11-17) ----------

/** Los 50 distritos de Lima y Callao en pantalla, con la ciudad encuadrada en `ancho x alto` por `escala`. */
function limaEnPantalla(ancho: number, alto: number, escala: number): RotuloPorUbicar[] {
  const contornos = contornosDeCobertura(limaDistritos as Parameters<typeof contornosDeCobertura>[0]);
  const x0 = Math.min(...contornos.map((c) => c.caja[0])), x1 = Math.max(...contornos.map((c) => c.caja[2]));
  const y0 = Math.min(...contornos.map((c) => c.caja[1])), y1 = Math.max(...contornos.map((c) => c.caja[3]));
  const s = Math.min(ancho / (x1 - x0), (alto - 120) / (y1 - y0)) * escala;
  return contornos.map((c, i) => ({
    ...rotulo(c.ubigeo, ancho / 2 + (c.rotulo[0] - (x0 + x1) / 2) * s, alto / 2 + ((y0 + y1) / 2 - c.rotulo[1]) * s, c.nombre, "2 de 13 UMP"),
    prioridad: i % 3 ? 1 : 0,
  }));
}

function choquesVisibles(ubicados: ReturnType<typeof ubicarRotulosDelCampo>, aire = 0): string[] {
  const visibles = ubicados.filter((u) => u.forma !== "oculto");
  const salida: string[] = [];
  for (let i = 0; i < visibles.length; i += 1) {
    for (let j = 0; j < i; j += 1) if (seTocanEnPantalla(visibles[i].caja, visibles[j].caja, aire)) salida.push(`${visibles[i].clave} pisa ${visibles[j].clave}`);
  }
  return salida;
}

describe("Todo el campo con los distritos de Lima y Callao (demo nacional)", () => {
  it("apilados, ninguno pisa a otro aunque la resta en coma flotante dé una separación apenas menor", () => {
    // Con `apilarRotulos` cinco rótulos quedaban en la misma fila ("LaSan MiguLimaSan Borja"): 387 pares a esta escala.
    const lima = limaEnPantalla(948, 744, 0.45);
    const centros = apilarSinChoque(lima.map((r) => ({ x: r.x, y: r.y + CENTRO_APILADO, w: Math.max(r.anchoNombre, r.anchoPildora), h: ALTO_APILADO })));
    const cajas = centros.map((c, i) => {
      const w = Math.max(lima[i].anchoNombre, lima[i].anchoPildora);
      return { x: c.x - w / 2, y: c.y - ALTO_APILADO / 2, w, h: ALTO_APILADO };
    });
    let pares = 0;
    for (let i = 0; i < cajas.length; i += 1) for (let j = 0; j < i; j += 1) if (seTocanEnPantalla(cajas[i], cajas[j], -1e-3)) pares += 1;
    expect(pares).toBe(0);
    const ubicados = ubicarRotulosDelCampo(lima, 948, { arriba: -5000, abajo: 5000 });
    expect(ubicados.every((u) => u.forma === "apilado")).toBe(true);
    expect(choquesVisibles(ubicados)).toEqual([]);
  });

  it.each([[948, 744], [612, 388]])("a %i x %i ningún rótulo visible pisa a otro ni sale de la zona, el que no cabe queda oculto y tarda menos de 2 s", (ancho, alto) => {
    const lima = limaEnPantalla(ancho, alto, 0.9);
    const zonaLima = { arriba: 60, abajo: alto - 70 };
    const inicio = performance.now();
    const ubicados = ubicarRotulosDelCampo(lima, ancho, zonaLima);
    expect(performance.now() - inicio).toBeLessThan(2000);
    expect(ubicados.map((u) => u.clave)).toEqual(lima.map((r) => r.clave));
    expect(choquesVisibles(ubicados, 4)).toEqual([]);
    expect(violaciones(ubicados.filter((u) => u.forma !== "oculto"))).toEqual([]);
    for (const u of ubicados.filter((item) => item.forma !== "oculto")) {
      expect(u.caja.y).toBeGreaterThanOrEqual(zonaLima.arriba);
      expect(u.caja.y + u.caja.h).toBeLessThanOrEqual(zonaLima.abajo);
    }
    expect(ubicados.filter((u) => u.guia).length).toBeLessThanOrEqual(MAX_APARTADOS);
    expect(ubicados.some((u) => u.forma === "oculto")).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import {
  coloresDominantes,
  esClaro,
  interpolar,
  luminosidad,
  normalizarHex,
  paletasDesdeColor,
  paletasDesdeImagen,
  pasosDelDegradado,
  propiedadesDePaleta,
  rampa,
  simular,
} from "./colorimetria";

const HEX = /^#[0-9a-f]{6}$/;

describe("cálculo de color de Colores por lista", () => {
  it("lee un HEX con o sin # y en mayúsculas; rechaza lo que no es un color de seis cifras", () => {
    expect(normalizarHex("BF3E26")).toBe("#bf3e26");
    expect(normalizarHex(" #Bf3e26 ")).toBe("#bf3e26");
    expect(normalizarHex("#fff")).toBeNull();
    expect(normalizarHex("rojo")).toBeNull();
  });

  it("interpola en OKLab: los extremos se conservan y el medio queda entre los dos", () => {
    expect(interpolar("#002457", "#dbe8ff", 0)).toBe("#002457");
    expect(interpolar("#002457", "#dbe8ff", 1)).toBe("#dbe8ff");
    const medio = luminosidad(interpolar("#002457", "#dbe8ff", 0.5));
    expect(medio).toBeGreaterThan(luminosidad("#002457"));
    expect(medio).toBeLessThan(luminosidad("#dbe8ff"));
    expect(rampa(["#000000", "#ffffff"], 3)[0]).toBe("#000000");
    expect(rampa(["#000000", "#ffffff"], 0)).toEqual([]);
  });

  it("simula daltonismo: el rojo y el verde se acercan en deuteranopía; en grises no queda croma", () => {
    const rojo = simular("#d62728", "deuteranopia");
    const verde = simular("#2ca02c", "deuteranopia");
    expect(rojo).toMatch(HEX);
    expect(simular("#d62728", "normal")).toBe("#d62728");
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(simular("#2457d6", "grises").slice(i, i + 2), 16));
    expect(r).toBe(g);
    expect(g).toBe(b);
    // Rojo y verde de igual peso dejan de separarse por tono: la paleta no es apta para daltonismo.
    expect(propiedadesDePaleta(["#d62728", "#2ca02c"], false).aptaParaDaltonismo).toBe(false);
    expect(propiedadesDePaleta([rojo, verde], false).aptaParaDaltonismo).toBe(false);
    expect(propiedadesDePaleta(["#002457", "#dbe8ff"], true)).toEqual({ aptaParaDaltonismo: true, legibleEnGrises: true });
  });

  it("el generador da cuatro paletas con k colores válidos para listas de 2 y de 13 opciones", () => {
    const paletas = paletasDesdeColor("#bf3e26");
    expect(paletas.map((p) => p.nombre)).toEqual(["Tintes y sombras", "Análoga", "Complementaria", "Categórica armónica"]);
    for (const k of [2, 5, 13]) {
      for (const p of paletas) {
        const cs = p.muestras(k);
        expect(cs, `${p.nombre} con ${k}`).toHaveLength(k);
        cs.forEach((c) => expect(c).toMatch(HEX));
      }
    }
    // Tintes y sombras va de claro a oscuro.
    const tintes = paletas[0].muestras(5).map(luminosidad);
    expect(tintes[0]).toBeGreaterThan(tintes[4]);
    // Con un número par de opciones, la complementaria no pone el gris del centro.
    expect(paletas[2].muestras(4)).not.toContain("#ece9e3");
    expect(paletas[2].muestras(5)[2]).toBe("#ece9e3");
  });

  it("los dominantes de una imagen salen por frecuencia y sin el fondo blanco", () => {
    const pixel = (hex: string, n: number) => Array.from({ length: n }, () => [...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), 255]).flat();
    const rgba = [...pixel("#ffffff", 50), ...pixel("#2457d6", 30), ...pixel("#bf3e26", 10)];
    const dom = coloresDominantes(rgba, 3);
    expect(dom[0]).toBe("#2457d6");
    expect(dom).toContain("#bf3e26");
    expect(dom).not.toContain("#ffffff");
    expect(paletasDesdeImagen(dom).map((p) => p.nombre)).toEqual(["Colores de la imagen", "Rampa del color principal", "Entre los dos principales"]);
    expect(paletasDesdeImagen([])).toEqual([]);
  });

  it("el degradado pasa por el color del medio cuando lo tiene", () => {
    expect(pasosDelDegradado({ desde: "#cf9445", medio: "#d9d9d9", hasta: "#70ad47" }, 5)[2]).toBe("#d9d9d9");
    expect(pasosDelDegradado({ desde: "#cf9445", medio: null, hasta: "#70ad47" }, 2)).toEqual(["#cf9445", "#70ad47"]);
  });

  it("la tinta encima de un color: oscura sobre claro, blanca sobre oscuro", () => {
    expect(esClaro("#ffd965")).toBe(true);
    expect(esClaro("#002457")).toBe(false);
  });
});

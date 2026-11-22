import { describe, expect, it } from "vitest";

import { bloqueDePrueba, resultadoDePrueba } from "../bloques/pruebaDeBloques";
import { ESPACIO_PORCENTAJE } from "../modelo/formato";
import type { Resultado } from "../modelo/tipos";
import {
  candidatosDeLlamada,
  chocan,
  datoDeAnotacion,
  dentroDeLaLamina,
  fueraDeLaLamina,
  lugarDeLlamada,
  lugarLibre,
  opcionesDeAncla,
  salidaDeLaLinea,
} from "./anclas";

const MINIMO = { suprimir: 5, insuficiente: 30 };
/** El signo de porcentaje va con el espacio fino de `modelo/formato.ts`. */
const pct = (s: string) => s.replace(/ %/g, `${ESPACIO_PORCENTAJE}%`);

/** Barras de "Sexo" con la cifra del total en Hombre (las de `acnur_acg`). */
function barras(valorHombre: number, diferencia: number | null = null): Resultado {
  const r = resultadoDePrueba("frecuencia", 641, [
    ["1", "Hombre", valorHombre, 300, "publicable"],
    ["2", "Mujer", 1 - valorHombre, 341, "publicable"],
    ["3", "Otro", null, null, "suprimida"],
  ]);
  return { ...r, celdas: r.celdas.map((c) => (c.codigo === "1" ? { ...c, diferencia } : c)) };
}

/** Escala de dos preguntas, cada una con su extremo "De acuerdo o totalmente de acuerdo". */
function escala(): Resultado {
  const parte = (v: number, dif: number) => {
    const r = resultadoDePrueba("frecuencia", 641, [["4", "De acuerdo", 0.5, 320, "publicable"]]);
    return { ...r, grupos: [{ ...r.celdas[0], codigo: "acuerdo", etiqueta: "De acuerdo o totalmente de acuerdo", valor: v, diferencia: dif }] };
  };
  const base = resultadoDePrueba("frecuencia", null, []);
  return { ...base, partes: [{ clave: "A1", resultado: parte(0.78, 0.013) }, { clave: "A2", resultado: parte(0.85, 0.006) }] };
}

describe("dato de una anotación", () => {
  const bloque = bloqueDePrueba("barras", { variables: ["sexo"] });

  it("lee la cifra publicada de la opción anclada, con la diferencia en una llamada", () => {
    expect(datoDeAnotacion(bloque, barras(0.46, 0.006), "1", "llamada", {}, MINIMO)).toBe(pct("Hombre: 46.0 %, +0.6 puntos frente al total"));
    expect(datoDeAnotacion(bloque, barras(0.46, 0.006), "1", "referencia", {}, MINIMO)).toBe(pct("Hombre: 46.0 %"));
  });

  it("cambia con el filtro del paso: el texto sigue a la cifra que el motor publica (W2)", () => {
    const total = datoDeAnotacion(bloque, barras(0.46), "1", "llamada", {}, MINIMO);
    const filtrado = datoDeAnotacion(bloque, barras(0.44), "1", "llamada", {}, MINIMO);
    expect(total).toBe(pct("Hombre: 46.0 %"));
    expect(filtrado).toBe(pct("Hombre: 44.0 %"));
  });

  it("una opción sin cifra publicada dice solo su nombre y un código que ya no está deja la anotación huérfana", () => {
    expect(datoDeAnotacion(bloque, barras(0.46), "3", "llamada", {}, MINIMO)).toBe("Otro");
    expect(datoDeAnotacion(bloque, barras(0.46), "77", "llamada", {}, MINIMO)).toBeNull();
    expect(datoDeAnotacion(bloque, null, "1", "llamada", {}, MINIMO)).toBeNull();
  });

  it("un corchete no lleva dato, pero también queda huérfano si su código desaparece", () => {
    expect(datoDeAnotacion(bloque, barras(0.46), "1", "corchete", {}, MINIMO)).toBe("");
    expect(datoDeAnotacion(bloque, barras(0.46), "77", "corchete", {}, MINIMO)).toBeNull();
  });

  it("en una escala de varias preguntas ancla a la pregunta y lee su extremo, con el rótulo y nunca el nombre interno", () => {
    const e = bloqueDePrueba("escala", { variables: ["A1", "A2"] });
    expect(datoDeAnotacion(e, escala(), "A2", "llamada", { A2: "Vienen por razones económicas" }, MINIMO)).toBe(
      pct("Vienen por razones económicas: 85 %, +0.6 puntos frente al total"),
    );
  });
});

describe("opciones que se pueden anotar o destacar", () => {
  it("son las opciones con cifra o con casos, sin las suprimidas", () => {
    const bloque = bloqueDePrueba("barras", { variables: ["sexo"] });
    expect(opcionesDeAncla(bloque, barras(0.46), {})).toEqual([
      { codigo: "1", rotulo: "Hombre" },
      { codigo: "2", rotulo: "Mujer" },
    ]);
  });

  it("en una escala son sus preguntas, por su rótulo", () => {
    const e = bloqueDePrueba("escala", { variables: ["A1", "A2"] });
    expect(opcionesDeAncla(e, escala(), { A1: "Huyen por violencia", A2: "Vienen por razones económicas" }).map((o) => o.rotulo)).toEqual([
      "Huyen por violencia",
      "Vienen por razones económicas",
    ]);
  });

  it("sin resultado todavía no hay opciones", () => {
    expect(opcionesDeAncla(bloqueDePrueba("barras"), null, {})).toEqual([]);
  });
});

describe("colocación sin choques", () => {
  const caja = { x: 600, y: 300, w: 200, h: 40 };

  it("una caja libre se queda donde está", () => {
    expect(lugarLibre(caja, [{ x: 100, y: 100, w: 50, h: 20 }])).toEqual(caja);
  });

  it("una anotación soltada sobre otra se recoloca sola en el hueco más cercano", () => {
    const otra = { x: 610, y: 305, w: 200, h: 40 };
    const nueva = lugarLibre(caja, [otra]);
    expect(nueva).not.toBeNull();
    expect(chocan(nueva!, otra)).toBe(false);
    expect(fueraDeLaLamina(nueva!)).toBe(false);
    // El hueco más cercano: arriba o abajo de la otra, a menos de dos rótulos de distancia.
    expect(Math.abs(nueva!.y - caja.y) + Math.abs(nueva!.x - caja.x)).toBeLessThan(120);
  });

  it("nada queda fuera de la lámina ni sobre el pie", () => {
    expect(dentroDeLaLamina({ x: 1200, y: 700, w: 200, h: 40 })).toEqual({ x: 1040, y: 620, w: 200, h: 40 });
  });

  it("la llamada de partida va arriba a la derecha y cambia de lado cerca del borde", () => {
    expect(lugarDeLlamada(500, 400, 200, 40)).toEqual({ x: 546, y: 296, w: 200, h: 40 });
    expect(lugarDeLlamada(1150, 60, 200, 40)).toEqual({ x: 904, y: 124, w: 200, h: 40 });
    expect(candidatosDeLlamada(500, 400, 200, 40)).toHaveLength(14);
  });

  it("la línea sale de la esquina de la caja más cercana al dato", () => {
    expect(salidaDeLaLinea({ x: 546, y: 296, w: 200, h: 40 }, 500, 400)).toEqual({ x: 546, y: 336 });
  });
});

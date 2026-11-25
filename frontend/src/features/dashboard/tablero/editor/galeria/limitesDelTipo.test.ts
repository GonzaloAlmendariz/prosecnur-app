/**
 * Los límites que consulta la galería salen de la tabla de capacidad (`modelo/capacidadDeTipos.ts`): aquí se
 * comprueba que el adaptador los lee de ella, con sus frases, y que el tamaño que anuncia es el que deja el cambio.
 */
import { describe, expect, it } from "vitest";

import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import { CAPACIDAD, tamanoMinimo } from "../../modelo/capacidadDeTipos";
import { CATALOGO } from "../../modelo/catalogo";
import { tableroVacio } from "../../modelo/normalizar";
import { cambiarTipo } from "../../modelo/operaciones";
import { TIPOS_BLOQUE, type Bloque, type Tablero } from "../../modelo/tipos";
import { cabidaDelTipo, causaPorCantidad, notaDeEspacio, textoDeCrecimiento, topeDePreguntas } from "./limitesDelTipo";

const barras: Bloque = { ...bloqueDePrueba("barras", {}, {}, "b1"), posicion: { col: 0, fila: 0, ancho: 4, alto: 6 } };
const tablero = (b: Bloque): Tablero => ({ ...tableroVacio(), paginas: [{ id: "p1", nombre: "Inicio", icono: "", base_datos: null, filtro: null, bloques: [b] }] });

describe("tope de cantidades", () => {
  it("una dona con más opciones que su tope se apaga con la frase de la tabla", () => {
    const tope = CAPACIDAD.dona.topes.opciones!;
    expect(causaPorCantidad("dona", { opciones: tope.maximo! })).toBeNull();
    expect(causaPorCantidad("dona", { opciones: tope.maximo! + 1 })).toBe(tope.causa);
    // La indicación del dueño del producto: más de cinco opciones no se ofrece, y se dice corto.
    expect(causaPorCantidad("dona", { opciones: 6 })).toBe("Hasta 5 opciones en una dona.");
  });

  it("sin saber cuántas opciones tiene la pregunta no se limita", () => {
    expect(causaPorCantidad("dona", {})).toBeNull();
  });

  it("un tipo sin tope de opciones no se apaga por tener muchas", () => {
    expect(causaPorCantidad("barras", { opciones: 40 })).toBeNull();
  });

  it("el tope de preguntas de un tipo y su frase son los de la tabla", () => {
    const radar = CAPACIDAD.radar.topes.preguntas!;
    expect(topeDePreguntas("radar")).toEqual({ maximo: radar.maximo, causa: radar.causa });
    expect(topeDePreguntas("barras")).toBeNull();
    expect(causaPorCantidad("radar", { preguntas: radar.maximo! + 1 })).toBe(radar.causa);
  });
});

describe("tamaño al cambiar de tipo", () => {
  it("un tipo que cabe en el bloque no avisa", () => {
    const c = cabidaDelTipo(tablero(barras), barras, "dona");
    expect(c).toEqual({ estado: "cabe" });
    expect(notaDeEspacio(c)).toBeNull();
  });

  it("un tipo al que el tamaño de ahora le alcanza no agranda el bloque (E11)", () => {
    // Barras de 4 por 6 a escala: el mínimo de la escala es 4 por 3. El bloque conserva lo que eligió quien arma.
    expect(cabidaDelTipo(tablero(barras), barras, "escala")).toEqual({ estado: "cabe" });
    expect(textoDeCrecimiento({ ancho: 8, alto: 6 })).toBe("Crece a 8 por 6");
  });

  it("si el bloque de ahora no llega al mínimo del tipo, crece a su tamaño de partida y la frase de la tabla va delante", () => {
    const chico: Bloque = { ...barras, posicion: { col: 0, fila: 0, ancho: 4, alto: 3 } };
    const minimo = tamanoMinimo("radar");
    const partida = { ancho: Math.max(4, CATALOGO.radar.ancho, minimo.ancho), alto: Math.max(3, CATALOGO.radar.alto, minimo.alto) };
    const c = cabidaDelTipo(tablero(chico), chico, "radar");
    expect(c).toEqual({ estado: "crece", tamano: partida, causa: CAPACIDAD.radar.causaDeTamano });
    expect(notaDeEspacio(c)).toBe(`${CAPACIDAD.radar.causaDeTamano} El bloque crece a ${partida.ancho} por ${partida.alto}.`);
  });

  it("el tamaño que anuncia es el que deja la operación que cambia el tipo, para todos los tipos", () => {
    const t = tablero(barras);
    for (const tipo of TIPOS_BLOQUE) {
      if (tipo === barras.tipo) continue;
      const despues = cambiarTipo(t, barras.id, tipo).paginas[0].bloques[0].posicion;
      const c = cabidaDelTipo(t, barras, tipo);
      if (c.estado === "no-cabe") continue;
      const anunciado = c.estado === "crece" ? c.tamano : { ancho: barras.posicion.ancho, alto: barras.posicion.alto };
      expect(anunciado, tipo).toEqual({ ancho: despues.ancho, alto: despues.alto });
    }
  });

  it("ningún tipo queda, después del cambio, por debajo del mínimo de la tabla sin decirlo", () => {
    const t = tablero(barras);
    for (const tipo of TIPOS_BLOQUE) {
      if (tipo === barras.tipo) continue;
      const c = cabidaDelTipo(t, barras, tipo);
      const despues = cambiarTipo(t, barras.id, tipo).paginas[0].bloques[0].posicion;
      const minimo = tamanoMinimo(tipo);
      const llega = despues.ancho >= minimo.ancho && despues.alto >= minimo.alto;
      expect(c.estado === "no-cabe", tipo).toBe(!llega);
      if (c.estado === "no-cabe") expect(c.causa).toBe(CAPACIDAD[tipo].causaDeTamano);
    }
  });

  it("sin el bloque en el tablero no inventa un tamaño", () => {
    expect(cabidaDelTipo(null, barras, "escala")).toEqual({ estado: "cabe" });
    expect(cabidaDelTipo(tablero({ ...barras, id: "otro" }), barras, "escala")).toEqual({ estado: "cabe" });
  });
});

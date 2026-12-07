import { describe, expect, test } from "vitest";
import { lineasDelDetalle, piezasIdentidad, type EntradaPiezas } from "./modeloPiezasIdentidad";

const BASE: EntradaPiezas = { paletasSinColores: 0, laminasSinColores: 0, conLogos: false, conLetra: false, nIconos: 0, nRotulos: 0 };

describe("piezasIdentidad", () => {
  test("todo por defecto: palabra neutra, colores completos con check y el conteo de íconos", () => {
    const piezas = piezasIdentidad(BASE);
    // Revamp del formato (fase 1): el formato se elige arriba de la pestaña; la columna lleva sólo las piezas editables.
    expect(piezas.map((p) => p.clave)).toEqual(["colores", "rotulos", "logos", "letra", "partes", "iconos"]);
    expect(piezas.map((p) => p.estado)).toEqual([
      { tono: "listo", texto: "Completos" },
      { tono: "neutro", texto: "Por defecto" },
      { tono: "neutro", texto: "Por defecto" },
      { tono: "neutro", texto: "Por defecto" },
      { tono: "neutro", texto: "Por defecto" },
      { tono: "conteo", texto: "0" },
    ]);
  });

  test("decisiones propias: check; rótulos y logos con su estado", () => {
    const piezas = piezasIdentidad({ ...BASE, conLogos: true, conLetra: true, nIconos: 4, nRotulos: 15 });
    expect(piezas[1]).toMatchObject({ rotulo: "Rótulos cortos", estado: { tono: "conteo", texto: "15" } });
    expect(piezas[2]).toMatchObject({ detalle: "Logos propios", estado: { tono: "listo" } });
    expect(piezas[3]).toMatchObject({ detalle: "Tamaño ajustado", estado: { tono: "listo" } });
    expect(piezas[5].estado).toEqual({ tono: "conteo", texto: "4" });
    expect(piezasIdentidad({ ...BASE, conPartes: true })[4]).toMatchObject({ detalle: "Ajustadas", estado: { tono: "listo", texto: "Ajustadas" } });
  });

  // G7 (hallazgo 12): Colores cuenta paletas y el Informe cuenta láminas; cada cifra dice su base y no comparten palabra.
  test("colores: las paletas sin colores en el detalle y las láminas afectadas en el estado", () => {
    const conLaminas = piezasIdentidad({ ...BASE, paletasSinColores: 11, laminasSinColores: 3 })[0];
    expect(conLaminas.detalle).toBe("11 paletas sin colores");
    expect(conLaminas.estado).toEqual({ tono: "aviso", texto: "3 láminas" });
    expect(piezasIdentidad({ ...BASE, paletasSinColores: 1, laminasSinColores: 1 })[0]).toMatchObject({
      detalle: "1 paleta sin colores", estado: { tono: "aviso", texto: "1 lámina" },
    });
  });

  test("colores: si ninguna paleta sin colores llega a una lámina, se dice y no se avisa", () => {
    const pieza = piezasIdentidad({ ...BASE, paletasSinColores: 11, laminasSinColores: 0 })[0];
    expect(pieza.detalle).toBe("11 paletas sin colores");
    expect(pieza.estado).toEqual({ tono: "neutro", texto: "Ninguna lámina" });
    expect(pieza.estado?.texto).not.toMatch(/sin colores/);
  });
});

describe("lineasDelDetalle", () => {
  test("una línea mientras todo cabe; dos si un detalle largo no cabe", () => {
    expect(lineasDelDetalle(piezasIdentidad(BASE))).toBe(1);
    expect(lineasDelDetalle([{ clave: "colores", rotulo: "Colores", detalle: "Informe institucional de la acreditación 2026" }])).toBe(2);
    expect(lineasDelDetalle(piezasIdentidad({ ...BASE, paletasSinColores: 143, laminasSinColores: 12 }))).toBe(1);
    // Los detalles fijos caben siempre: «Objetivo y capítulos» es el más largo.
    expect(lineasDelDetalle(piezasIdentidad({ ...BASE, conLogos: true, conLetra: true }))).toBe(1);
  });
});

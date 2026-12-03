import { describe, expect, test } from "vitest";
import { estaEnVariasLineas, punteado, radioValor, RADIO_VALOR_MAX, RADIO_VALOR_VARIAS, silueta, TIPOS_SILUETA } from "./silueta";

describe("silueta", () => {
  test("cada tipo produce una ruta cerrada, salvo la pestaña del cálculo, que se abre hacia su marco", () => {
    for (const tipo of TIPOS_SILUETA) {
      const d = silueta(tipo, 240, 52, { cab: 30, boca: 12, ocupada: true });
      expect(d.startsWith("M"), tipo).toBe(true);
      expect(d).not.toMatch(/NaN|undefined/);
      if (tipo === "sombrero-plano") expect(d.trim().endsWith("Z")).toBe(false);
      else expect(d.trim().endsWith("Z"), tipo).toBe(true);
    }
  });

  test("el radio de un valor no pasa de 22 en una línea ni de 16 en varias", () => {
    expect(radioValor(100, false)).toBe(RADIO_VALOR_MAX);
    expect(RADIO_VALOR_MAX).toBe(22);
    expect(radioValor(100, true)).toBe(RADIO_VALOR_VARIAS);
    expect(RADIO_VALOR_VARIAS).toBe(16);
    expect(radioValor(30, false)).toBe(15);
    // La ruta usa ese radio: el primer arco de una píldora alta es de 21.5 (22 menos medio trazo).
    expect(silueta("valor", 200, 80)).toContain("A21.5,21.5");
    expect(silueta("valor", 200, 80, { redondeado: true })).toContain("A15.5,15.5");
  });

  test("el hexágono de condición tiene puntas de 14 y el de grupo crece con el alto", () => {
    expect(silueta("condicion", 200, 40)).toBe("M14,.5 H186 L199.5,20 L186,39.5 H14 L.5,20 Z");
    const alto = silueta("grupo", 300, 140);
    expect(alto.startsWith("M26,.5")).toBe(true);
  });

  test("el requisito lleva muesca arriba y lengüeta abajo; el fantasma solo muesca", () => {
    const bloque = silueta("bloque", 300, 60);
    expect(bloque).toContain("H18 l5,7 h20 l5,-7");
    expect(bloque).toContain("H48 l-5,7 h-20 l-5,-7");
    const fantasma = silueta("fantasma", 300, 60);
    expect(fantasma).toContain("H18 l5,7 h20 l5,-7");
    expect(fantasma).not.toContain("l-5,7");
  });

  test("el marco del resultado unido a su pestaña tiene la esquina superior izquierda recta", () => {
    expect(silueta("marco-valor", 300, 80, { unido: true }).startsWith("M0.5,.5")).toBe(true);
    expect(silueta("marco-valor", 300, 80).startsWith("M20,.5")).toBe(true);
  });

  test("el punteado se reparte en tramos enteros", () => {
    const p = punteado("fantasma", 400);
    expect(p.dasharray).toBe("5.00 5.00");
    expect(p.dashoffset).toBe("2.50");
  });

  test("una pieza pasa a varias líneas si sus hijos no comparten fila o uno es alto", () => {
    expect(estaEnVariasLineas([{ top: 0, alto: 28 }, { top: 2, alto: 28 }])).toBe(false);
    expect(estaEnVariasLineas([{ top: 0, alto: 28 }, { top: 36, alto: 28 }])).toBe(true);
    expect(estaEnVariasLineas([{ top: 0, alto: 60 }])).toBe(true);
  });
});

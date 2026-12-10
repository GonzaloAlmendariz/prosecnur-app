// @vitest-environment happy-dom
/**
 * Presentar se sentía lento: cada paso de escena volvía a ajustar la escena muchas veces y cada ajuste recorría la
 * escalera de escalas de a un escalón, con un layout por prueba. La escala se busca por mitades y una pintura sin cambios
 * no vuelve a ajustar.
 */
import { describe, expect, it } from "vitest";

import { mayorEscalaQueEntra } from "./ajuste";
import { vigiaDelDibujo } from "./cambiosDelDibujo";

describe("mayorEscalaQueEntra", () => {
  const escalera = (max: number, piso: number): number[] => {
    const zs: number[] = [];
    for (let z = max; z >= piso - 1e-6; z = Math.round((z - 0.05) * 100) / 100) zs.push(z);
    return zs;
  };

  it("da la misma escala que el recorrido de a un escalón, con menos pruebas", () => {
    for (const tope of escalera(2, 0.6)) {
      let pruebas = 0;
      const z = mayorEscalaQueEntra(2, 0.6, (x) => {
        pruebas += 1;
        return x <= tope + 1e-9;
      });
      expect(z).toBe(escalera(2, 0.6).find((x) => x <= tope + 1e-9));
      expect(pruebas).toBeLessThanOrEqual(7);
    }
  });

  it("la mayor que entra se prueba una sola vez", () => {
    let pruebas = 0;
    expect(mayorEscalaQueEntra(1.4, 0.6, () => (pruebas += 1) > 0)).toBe(1.4);
    expect(pruebas).toBe(1);
  });

  it("sin escala que entre devuelve null", () => {
    expect(mayorEscalaQueEntra(1.4, 0.6, () => false)).toBeNull();
    expect(mayorEscalaQueEntra(0.6, 0.6, () => false)).toBeNull();
  });
});

describe("vigiaDelDibujo", () => {
  it("anota los cambios del dibujo y olvida los que hizo el ajuste", async () => {
    const el = document.createElement("div");
    el.innerHTML = "<p>uno</p>";
    document.body.appendChild(el);
    const vigia = vigiaDelDibujo();
    expect(vigia.cambio(el)).toBe(true);
    vigia.limpiar();
    expect(vigia.cambio(el)).toBe(false);
    // El ajuste corta un rótulo y se limpia enseguida: no cuenta.
    (el.firstChild as HTMLElement).textContent = "un";
    vigia.limpiar();
    await Promise.resolve();
    expect(vigia.cambio(el)).toBe(false);
    // React cambia el dibujo: cuenta.
    el.appendChild(document.createElement("span"));
    expect(vigia.cambio(el)).toBe(true);
    vigia.soltar();
    el.remove();
  });
});

describe("vigiaDelDibujo con textos repuestos", () => {
  it("un texto que se escribe y vuelve a quedar como estaba no cuenta", async () => {
    const el = document.createElement("div");
    el.innerHTML = "<p>Satisfacción con la atención</p>";
    document.body.appendChild(el);
    const vigia = vigiaDelDibujo();
    vigia.cambio(el);
    vigia.limpiar();
    const texto = (el.firstChild as HTMLElement).firstChild as Text;
    // Un corte por palabra que prueba y repone, fuera del ajuste de la escena.
    texto.nodeValue = "Satisfacción";
    texto.nodeValue = "Satisfacción con la atención";
    await Promise.resolve();
    expect(vigia.cambio(el)).toBe(false);
    // Un texto que sí cambia cuenta.
    texto.nodeValue = "Satisfacción con el trato";
    await Promise.resolve();
    expect(vigia.cambio(el)).toBe(true);
    vigia.soltar();
    el.remove();
  });
});

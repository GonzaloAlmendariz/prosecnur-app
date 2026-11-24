// @vitest-environment happy-dom
/**
 * La letra de la tarjeta de diferencias (`letraQueCabe`): la más grande con que entra entera en el alto de su zona.
 * La tarjeta tiene un alto máximo, así que su propio alto nunca lo pasa; lo que no entra queda en el cuerpo, que se
 * desplaza. El DOM de prueba no mide, así que el alto del cuerpo se simula en proporción a la letra.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { LETRA_MAYOR, LETRA_MENOR, letraQueCabe } from "./TarjetaDeDiferencias";

/** Una tarjeta de alto fijo (el máximo) cuyo cuerpo pide `porLetra` píxeles por cada píxel de letra. */
function tarjeta(porLetra: number, altoDelCuerpo: number): HTMLElement {
  const el = document.createElement("article");
  el.className = "tb-tarj";
  const cuerpo = document.createElement("div");
  cuerpo.className = "tb-tarj-cuerpo";
  el.append(cuerpo);
  const letra = () => Number(el.style.getPropertyValue("--tarj-letra") || LETRA_MAYOR);
  Object.defineProperty(el, "offsetHeight", { get: () => 463 });
  Object.defineProperty(cuerpo, "clientHeight", { get: () => altoDelCuerpo });
  Object.defineProperty(cuerpo, "scrollHeight", { get: () => Math.round(porLetra * letra()) });
  return el;
}

describe("la letra de la tarjeta de diferencias", () => {
  it("con todos los grupos a la vista: baja hasta que el cuerpo deja de desplazarse", () => {
    // Seis grupos piden 14 px de cuerpo por cada px de letra y el cuerpo tiene 200: entra con 14.
    expect(letraQueCabe(tarjeta(14, 200), 463)).toBe(14);
  });

  it("si el cuerpo ya entra, usa la letra mayor", () => {
    expect(letraQueCabe(tarjeta(5, 200), 463)).toBe(LETRA_MAYOR);
  });

  it("si ni con la menor entra, se queda en la menor y el cuerpo se desplaza", () => {
    expect(letraQueCabe(tarjeta(40, 200), 463)).toBe(LETRA_MENOR);
  });
});

describe("el marco de la tarjeta", () => {
  it("tiene el alto de su zona en cualquier estado, no un alto máximo que encoge con lo escrito (C2)", () => {
    const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "tarjeta.css"), "utf8");
    const regla = [...hoja.matchAll(/\n\.tb-tarj \{([^}]*)\}/g)].map((m) => m[1]).find((c) => c.includes("--tarj-letra"));
    expect(regla, "regla principal de .tb-tarj").toBeDefined();
    expect(regla).toMatch(/\n\s*height:\s*var\(--tarj-alto/);
    expect(regla).not.toMatch(/max-height/);
  });

  it("sus controles van a escala de lámina: sin el alto mínimo ni el brillo que la app pone a botones y selectores", () => {
    const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "tarjeta.css"), "utf8");
    expect(hoja).toMatch(/\.tb-tarj :is\(\.tb-tarj-ficha, \.tb-tarj-cerrar, select\) \{\s*box-shadow: none;/);
    expect(hoja).toMatch(/\.tb-tarj :is\(\.tb-tarj-cerrar, select\) \{\s*min-height: 0;/);
  });
});

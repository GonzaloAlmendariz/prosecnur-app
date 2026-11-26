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
  Object.defineProperty(cuerpo, "clientHeight", { configurable: true, get: () => altoDelCuerpo });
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

describe("el piso de la letra en pantalla", () => {
  /**
   * La tarjeta dentro de un escenario con escala `k`, con una nota que pide `nota` px de cuerpo mientras se ve. `lectura`:
   * el escenario se ve a tamaño de lectura (Presentar, Leer, el publicado); sin él, es una miniatura o la vista de Armar.
   */
  function enSala(k: number, porLetra: number, altoDelCuerpo: number, nota: number, lectura = true): HTMLElement {
    const marco = document.createElement("div");
    marco.className = "tb-esc-marco";
    marco.style.setProperty("--k", String(k));
    if (lectura) marco.setAttribute("data-lectura", "");
    const el = tarjeta(porLetra, 0);
    const cuerpo = el.querySelector(".tb-tarj-cuerpo") as HTMLElement;
    Object.defineProperty(cuerpo, "clientHeight", { get: () => altoDelCuerpo - (el.hasAttribute("data-sin-nota") ? 0 : nota) });
    marco.append(el);
    return el;
  }

  it("a 1024 (escala 0.62): con la nota no entra sin bajar de 10 px de pantalla; la suelta y vuelve a la letra mayor", () => {
    // Con la menor de lámina (11) entraría con la nota, pero se leería a 6.8 px.
    const el = enSala(0.62, 10.5, 200, 40);
    expect(letraQueCabe(el, 463)).toBe(LETRA_MAYOR);
    expect(el.hasAttribute("data-sin-nota")).toBe(true);
    expect(el.hasAttribute("data-no-cabe")).toBe(false);
  });

  it("si con la nota entra sobre el piso, la conserva", () => {
    const el = enSala(0.62, 9, 200, 40);
    expect(letraQueCabe(el, 463)).toBe(17.5);
    expect(el.hasAttribute("data-sin-nota")).toBe(false);
  });

  it("si ni sin la nota entra, lo dice y no recorta: el cuerpo se desplaza", () => {
    const el = enSala(0.62, 30, 200, 40);
    // Nunca bajo el piso: 16.2 de lámina son 10 px de pantalla.
    expect(letraQueCabe(el, 463)).toBe(16.2);
    expect(16.2 * 0.62).toBeGreaterThanOrEqual(10);
    expect(el.hasAttribute("data-no-cabe")).toBe(true);
  });

  it("ningún texto chico de la tarjeta baja de 10 px de pantalla a tamaño de lectura", () => {
    const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "tarjeta.css"), "utf8");
    expect(hoja).toMatch(/\.tb-esc-marco\[data-lectura\] \{\s*--tarj-piso-de-lectura: calc\(10px \/ var\(--k, 1\)\);/);
    expect(hoja).toContain("--tarj-piso: var(--tarj-piso-de-lectura, 0px);");
    expect(hoja.match(/font-size: 0\.\d+em;/g) ?? []).toEqual([]);
  });
});

describe("la tarjeta en una escena reducida (miniatura del guion, vista previa de Armar)", () => {
  /** La misma tarjeta, en un escenario sin `lectura`, con escala `k`. */
  function enMiniatura(k: number, porLetra: number, altoDelCuerpo: number, nota = 0): HTMLElement {
    const marco = document.createElement("div");
    marco.className = "tb-esc-marco";
    marco.style.setProperty("--k", String(k));
    const el = tarjeta(porLetra, 0);
    const cuerpo = el.querySelector(".tb-tarj-cuerpo") as HTMLElement;
    Object.defineProperty(cuerpo, "clientHeight", { get: () => altoDelCuerpo - (el.hasAttribute("data-sin-nota") ? 0 : nota) });
    marco.append(el);
    return el;
  }

  it("en una miniatura de 122 px (escala 0.095) no pide 105 px de lámina: escala con la escena, de 18 a 11", () => {
    // Con el piso de pantalla, 10 px a escala 0.095 eran 105.3 de lámina y la tarjeta decía "D / if".
    expect(letraQueCabe(enMiniatura(0.095, 5, 200), 463)).toBe(LETRA_MAYOR);
    expect(letraQueCabe(enMiniatura(0.095, 14, 200), 463)).toBe(14);
  });

  it("en la vista previa de Armar a 1024 (escala 0.39) baja como en la lámina y conserva su nota si con ella entra", () => {
    const el = enMiniatura(0.39, 13, 200, 20);
    expect(letraQueCabe(el, 463)).toBeLessThan(16.2);
    expect(el.hasAttribute("data-sin-nota")).toBe(false);
    expect(el.hasAttribute("data-no-cabe")).toBe(false);
  });

  it("si en el tamaño de Armar no entra ni con 11, suelta la nota como a tamaño de lectura", () => {
    const el = enMiniatura(0.39, 17, 200, 40);
    expect(letraQueCabe(el, 463)).toBeGreaterThanOrEqual(LETRA_MENOR);
    expect(el.hasAttribute("data-sin-nota")).toBe(true);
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

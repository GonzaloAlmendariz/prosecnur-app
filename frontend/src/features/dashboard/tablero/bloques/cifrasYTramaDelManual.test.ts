/**
 * Pedidos de Gonzalo del 2026-11-27 sobre el dibujo: la cifra de un tramo lleva su "%" (o va pegada, o no se escribe),
 * el título de sección tiene la sangría del título de una tarjeta, la nota de la trama va centrada y la trama del mapa
 * de calor es fina.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { cifraConPorcentaje, cifraPegada, formaQueCabe } from "./TramosApilados";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const hoja = (f: string) => readFileSync(path.join(aqui, f), "utf8");

describe("cifra de un tramo", () => {
  it("lleva su símbolo con espacio fino y, pegada, sin él", () => {
    expect(cifraConPorcentaje("39")).toBe("39 %");
    expect(cifraPegada("39 %")).toBe("39%");
  });

  it("con espacio si cabe, pegada si solo cabe así, y si no, no se escribe", () => {
    expect(formaQueCabe(60, 30, 26)).toBe("larga");
    expect(formaQueCabe(40, 30, 26)).toBe("corta");
    expect(formaQueCabe(30, 30, 26)).toBe("fuera");
  });
});

describe("hojas", () => {
  it("el título de sección tiene la sangría del título de una tarjeta (16 px)", () => {
    expect(hoja("bloques.css")).toMatch(/\.tb-bloque-cab \{[^}]*padding: 12px 16px 4px/);
    expect(hoja("manual.css")).toMatch(/> \.tb-bloque\.tb-seccion \{[^}]*padding-inline: 16px;/);
  });

  it("la nota de la trama va centrada y sale en un bloque angosto", () => {
    const css = hoja("comparado/comparado.css");
    expect(css).toMatch(/\.tb-comparado-notas \{[^}]*justify-content: center;/);
    expect(css).toMatch(/@container tbcuerpo \(max-width: 240px\) \{\s*\.tb-comparado-nota-chica \{ display: none; \}/);
  });

  it("la trama del mapa de calor es fina y tenue", () => {
    expect(hoja("comparado/comparado.css")).toMatch(/\.tb-calor-celda\.is-chica \{ background-image: repeating-linear-gradient\(135deg, color-mix\(in srgb, var\(--tb-superficie\) 35%, transparent\) 0 1px, transparent 1px 6px\); \}/);
  });
});

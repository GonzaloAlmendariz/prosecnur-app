/**
 * El panel lateral de filtros no se encima sobre las tarjetas: entre el borde de la página y la franja, y entre la franja
 * y la primera tarjeta, quedan 16 px o más. La rejilla se corre exactamente borde + franja + hueco (`panelFiltros.css`).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.join(__dirname, "panelFiltros.css"), "utf8");
const px = (nombre: string): number => {
  const m = css.match(new RegExp(`${nombre}:\\s*(\\d+)px`));
  if (!m) throw new Error(`falta ${nombre} en panelFiltros.css`);
  return Number(m[1]);
};

describe("margen del panel lateral de filtros", () => {
  const borde = px("--tb-panel-borde");
  const riel = px("--tb-panel-riel");
  const hueco = px("--tb-panel-hueco");
  const corrida = css.match(/:is\(\.tablero-diseno-lienzo, \.visor-pagina\)\s*\{\s*margin-left:\s*(\d+)px/);

  it("deja 16 px o más entre el borde de la página y la franja", () => {
    expect(borde).toBeGreaterThanOrEqual(16);
    expect(css).toMatch(/\.tb-panel-filtros-riel\s*\{[^}]*left:\s*var\(--tb-panel-borde\)/);
  });

  it("corre la rejilla de tarjetas el ancho de la franja más 16 px o más", () => {
    expect(corrida, "la rejilla no se corre").not.toBeNull();
    const espacio = Number(corrida![1]) - borde - riel;
    expect(espacio).toBe(hueco);
    expect(espacio).toBeGreaterThanOrEqual(16);
  });
});

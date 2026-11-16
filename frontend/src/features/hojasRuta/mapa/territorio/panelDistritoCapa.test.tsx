import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { HojasRutaTerritory } from "../../../../api/hojasRuta";
import type { PiezaManzana } from "../lienzo/piezas";
import { PanelDistritoCapa } from "./PanelDistritoCapa";

const t = { ubigeo: "040109", distrito: "MARIANO MELGAR", poblacion: 48612, viviendas: 13249, manzanas: 1021, nse_pct_1: 0.004, nse_pct_2: 0.36, nse_pct_3: 0.39, nse_pct_4: 0.19, nse_pct_5: 0.056 } as HojasRutaTerritory;
const mz = (id: string, zona: string, viviendas: number, nse: number): PiezaManzana => ({
  id, ubigeo: "040109", zona, viviendas, nse, anillos: [[0, 0, 10, 0, 10, 10, 0, 10, 0, 0]], caja: [0, 0, 10, 10], centro: [5, 5],
});
const manzanas = [mz("04010900100001", "00100", 40, 2), mz("04010900100002", "00100", 0, 2), mz("04010900201003", "00201", 200, 5)];
const render = (capa: "zonas" | "manzanas" | "viviendas" | "nse", ms: readonly PiezaManzana[] | null, error: string | null = null) =>
  renderToStaticMarkup(<PanelDistritoCapa capa={capa} territorio={t} manzanas={ms} error={error} />);

describe("panel del distrito por capa", () => {
  it("cada capa tiene su contenido y nombra su base", () => {
    const z = render("zonas", manzanas);
    expect(z).toContain("Zonas censales");
    expect(z).toContain("002-01");
    expect(z).toContain("en las 3 manzanas del mapa");
    const m = render("manzanas", manzanas);
    expect(m).toContain("Manzanas del mapa");
    expect(m).toContain("Por tamaño");
    expect(m).toContain("Menos de 1,000 m²");
    const v = render("viviendas", manzanas);
    expect(v).toContain("en las 3 manzanas del mapa");
    expect(v).toContain("192 o más");
    expect(v).toContain("Manzana <b>003</b>");
    const n = render("nse", manzanas);
    expect(n).toContain("Hogares del distrito por NSE");
    expect(n).toContain("registro del distrito");
    expect(n).toContain("Viviendas por NSE en cada zona censal");
  });

  it("las filas de zona son botones que señalan la zona en el mapa", () => {
    expect(render("zonas", manzanas).match(/class="hr-pcapa-fila"/g)).toHaveLength(2);
  });

  it("el color de cada zona sólo aparece en la capa Zonas (ítem 8)", () => {
    const conColor = (html: string) => (html.match(/border-color:var\(--pulso-mapa-tono-/g) ?? []).length;
    expect(conColor(render("zonas", manzanas))).toBe(2);
    expect(conColor(render("viviendas", manzanas))).toBe(0);
    expect(conColor(render("nse", manzanas))).toBe(0);
  });

  it("contiene su propio vacío: cargando, error y distrito sin manzanas (C3)", () => {
    expect(render("viviendas", null)).toContain("Cargando las manzanas del distrito");
    expect(render("viviendas", null, "No se pudo leer la cartografía")).toContain("No se pudo leer la cartografía");
    expect(render("nse", [])).toContain("Sin manzanas en el mapa");
  });
});

import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { normalizarUnidadesTerritoriales } from "../../../api/materialTerritorial";
import { PaquetesDeCuotas } from "./PaquetesDeCuotas";
import { UNIDADES_DECLARADAS } from "./unidadesDeclaradas.fixture";

const unidades = normalizarUnidadesTerritoriales(UNIDADES_DECLARADAS);
const render = (u = unidades) => renderToStaticMarkup(
  <MemoryRouter><PaquetesDeCuotas campaignId="territorial.principal" unidades={u} hrefZonas="/material-campo?seccion=unidades" /></MemoryRouter>,
);

describe("PaquetesDeCuotas", () => {
  it("cuenta unidades, fichas y entrevistas del envío por cuotas, no titulares de UMP", () => {
    const html = render();
    for (const t of ["Zonas", "donde se reparten las fichas", "Fichas", "de 8 encuestas cada una", "Entrevistas", "16", "Hojas de conteo", "Comas", "2 fichas"]) {
      expect(html).toContain(t);
    }
    // Con fichas, Generar todas saca una hoja por ficha (con el mapa al dorso), no una por zona.
    expect(html).toContain("Una por ficha, a dos caras");
    expect(html).not.toContain("una hoja de conteo cada una");
    expect(html).not.toContain("Titulares");
    expect(html).not.toContain("Falta en Hojas de ruta");
  });

  it("no explica las piezas que no aplican (auditoría M28) y lleva a Zonas para una sola hoja", () => {
    const html = render();
    expect(html).not.toContain("no aplican");
    expect(html).toContain('href="/material-campo?seccion=unidades"');
  });

  it("con el envío desactualizado no genera", () => {
    const html = render({ ...unidades, stale: true });
    expect(html).toContain("La muestra cambió en Hojas de ruta");
    expect(html).toMatch(/disabled=""[^>]*><svg(?:(?!<button).)*<\/svg> Generar todas/);
  });

  it("lleva el LEEME de impresión y una miniatura de la hoja de conteo por zona", () => {
    const html = renderToStaticMarkup(
      <MemoryRouter><PaquetesDeCuotas campaignId="territorial.principal" unidades={unidades} hrefZonas="/z" hrefHoja="/material-campo?seccion=material&amp;pestana=conteo" /></MemoryRouter>,
    );
    expect(html).toContain("LEEME de impresión");
    expect(html).toContain('aria-label="Hojas de conteo por zona"');
    expect(html.match(/rec-terr-miniatura-tarjeta/g)?.length).toBe(unidades.unidades_cuota.length);
    expect(html).toContain("Hoja de conteo por zona");
  });
});

import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { normalizarDistritoRural } from "../../../api/materialTerritorial";
import { MuestraRuralDeCampana } from "./MuestraRuralDeCampana";

const crudo = {
  ubigeo: "140308", distrito: "Olmos", encuestas: 81, k: 8,
  centros: [
    { upm: "1403080001", nombres: ["Olmos", "El Tambor"], encuestas: 25, cierto: true, lat_txt: "-5.984512", lon_txt: "-79.746301" },
    { upm: "1403080027", nombres: ["Capilla Central"], encuestas: 8, cierto: false, reemplazo: "1403080028", reemplazo_nombres: ["El Paraiso"] },
    { upm: "x", nombres: [] },
  ],
};

describe("muestra rural en Material de campo (ADR 0158 §8)", () => {
  it("normaliza el distrito con coordenadas de 6 decimales y descarta filas sin código", () => {
    const d = normalizarDistritoRural(crudo);
    expect(d?.centros).toHaveLength(2);
    expect(d?.centros[0].lat).toBe(-5.984512);
    expect(d?.centros[1]).toMatchObject({ reemplazo: "1403080028", reemplazoNombres: ["El Paraiso"], lat: null });
    expect(normalizarDistritoRural({ ubigeo: "14" })).toBeNull();
  });

  it("dibuja un bloque por distrito con el reemplazo y la ubicación; sin muestra no dibuja nada", () => {
    const d = normalizarDistritoRural(crudo);
    const html = renderToStaticMarkup(<MemoryRouter><MuestraRuralDeCampana distritos={d ? [d] : []} /></MemoryRouter>);
    expect(html).toContain("Muestra rural de Olmos");
    expect(html).toContain("Olmos y El Tambor");
    expect(html).toContain("Con certeza");
    expect(html).toContain("El Paraiso");
    expect(html).toContain("-5.984512, -79.746301");
    expect(renderToStaticMarkup(<MemoryRouter><MuestraRuralDeCampana distritos={[]} /></MemoryRouter>)).toBe("");
  });
});

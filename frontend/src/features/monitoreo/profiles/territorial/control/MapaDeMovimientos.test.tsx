/**
 * M6 (checklist de zonas de Monitoreo territorial): el mapa de Control › Subsanaciones mostraba todos los movimientos
 * como flechas sobre los distritos enteros y "no se entiende". Ahora muestra solo el paquete elegido: la manzana que
 * cede y la que recibe, con su rótulo, sobre las calles; la relación va en una línea de texto y la leyenda dice solo lo
 * que se ve. La leyenda y la fuente son hermanas en el pie, nunca una encima de otra.
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const manzana = (id: string, lon: number, lat: number) => ({
  type: "Feature",
  properties: { ID_MANZANA: id, id_manzana: id, ubigeo: id.slice(0, 6) },
  geometry: { type: "Polygon", coordinates: [[[lon, lat], [lon + 0.0004, lat], [lon + 0.0004, lat + 0.0004], [lon, lat + 0.0004], [lon, lat]]] },
});

vi.mock("../avance/useCartografiaDelMapa", () => ({
  useCartografiaDelMapa: () => ({
    base: { "150135": { blockMap: { geojson: { features: [manzana("150135063000440", -77.08, -11.99), manzana("150135063000590", -77.076, -11.995)] } } } },
    rica: {},
    cargando: false,
    incompleta: false,
    ricaPendiente: false,
  }),
}));

const pedidos: Array<{ ubigeos: readonly string[]; activa?: boolean }> = [];
vi.mock("../mapa/useCallesDelMapa", async (original) => ({
  ...(await original<typeof import("../mapa/useCallesDelMapa")>()),
  useCapaDeCalles: (o: { ubigeos: readonly string[]; activa?: boolean }) => {
    pedidos.push({ ubigeos: o.ubigeos, activa: o.activa });
    return {
      capa: { manzanas: "", vias: { 1: "", 2: "M0 0L10 10", 3: "" }, piezas: [], longitudPorClave: new Map() },
      rotulos: [],
      grosores: [],
      upp: 1,
      atribucion: "vías INEI 2017",
      cargando: false,
      fueraDeCobertura: false,
    };
  },
}));

const { MapaDeMovimientos, fraseDelMovimiento, fuenteDelMapa } = await import("./MapaDeMovimientos");

const movimiento = { origen: "150135063000440", destino: "150135063000590", umpOrigen: "110", umpDestino: "102", casos: 3, distancia: "0.65 km" };

describe("mapa del paquete de Subsanaciones (M6)", () => {
  it("la relación va en una línea: quién cede, cuántos, a quién y a qué distancia en línea recta", () => {
    expect(fraseDelMovimiento(movimiento)).toBe("UMP 110 cede 3 casos a UMP 102, a 0.65 km en línea recta");
    expect(fraseDelMovimiento({ ...movimiento, casos: 1, distancia: "Sin distancia" })).toBe("UMP 110 cede 1 caso a UMP 102");
    expect(fuenteDelMapa("vías INEI 2017")).toBe("Manzanas y vías: INEI 2017");
    expect(fuenteDelMapa("vías OpenStreetMap")).toBe("Manzanas: INEI 2017. Vías: OpenStreetMap");
  });

  it("muestra solo las dos manzanas del paquete, con su rótulo y sus calles, sin flechas", () => {
    pedidos.length = 0;
    const html = renderToStaticMarkup(<MapaDeMovimientos movimiento={movimiento} />);
    expect(pedidos.at(-1)).toEqual({ ubigeos: ["150135"], activa: true });
    expect(html).toContain("UMP 110 cede 3 casos a UMP 102, a 0.65 km en línea recta");
    expect(html).toContain('<path class="mon-sub-cede"');
    expect(html).toContain('<path class="mon-sub-recibe"');
    expect(html).toContain(">UMP 110, cede 3</text>");
    expect(html).toContain(">UMP 102, recibe 3</text>");
    expect(html).not.toMatch(/<line|<marker|Activos|Sugerido/);
  });

  it("la leyenda dice solo Cede y Recibe, y la fuente va al lado, no encima", () => {
    const html = renderToStaticMarkup(<MapaDeMovimientos movimiento={movimiento} />);
    const pie = html.slice(html.indexOf('<figcaption class="mon-sub-mapa-pie">'));
    expect(pie).toMatch(/^<figcaption class="mon-sub-mapa-pie"><span class="mon-sub-mapa-leyenda"><span class="mon-sub-leyenda-manzana mon-sub-cede">Cede<\/span><span class="mon-sub-leyenda-manzana mon-sub-recibe">Recibe<\/span><\/span><span class="mon-sub-mapa-fuente"[^>]*>Manzanas y vías: INEI 2017<\/span><\/figcaption>/);
    const hoja = readFileSync(fileURLToPath(new URL("./subsanaciones.css", import.meta.url)), "utf8");
    expect(hoja).toMatch(/\.mon-sub-mapa-pie \{\s*display: flex;\s*flex-wrap: wrap;/);
    expect(hoja).not.toMatch(/\.mon-sub-mapa-(pie|fuente|leyenda)[^{]*\{[^}]*position: absolute/);
  });
});

import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { normalizarVistaCuotas, type VistaCuotas } from "../../../../api/cuotasDimensiones";
import { EntregaCuotas } from "./EntregaCuotas";

/**
 * ADR 0147: Entrega dice la cuota con las dimensiones declaradas. Un estudio sexo × condición de estudio con la
 * edad como filtro no dice "edad" (antes la frase era fija: "con su cuota por sexo y edad").
 */

const vistaActual: { valor: VistaCuotas | null } = { valor: null };
vi.mock("../../../project/ProjectModulesContext", () => ({ useProjectModules: () => ({ addModule: () => undefined }) }));
vi.mock("../cuotas/useVistaCuotas", () => ({ useVistaCuotas: () => ({ vista: vistaActual.valor, cargando: false, error: null }) }));

const celdas = [["hombre", "cursa"], ["hombre", "no_cursa"], ["mujer", "cursa"], ["mujer", "no_cursa"]].map(([sexo, condicion]) => ({ celda: { sexo, condicion }, n: 50 }));
const LIMA = normalizarVistaCuotas({
  schema: "cuotas_canonicas_v1",
  declarado: true,
  dimensiones: [
    { clave: "sexo", etiqueta: "Sexo", tipo: "sexo", reparto: "igual", niveles: [{ codigo: "hombre", etiqueta: "Hombre" }, { codigo: "mujer", etiqueta: "Mujer" }] },
    { clave: "condicion", etiqueta: "Condición de estudio", tipo: "categorica", reparto: "igual", niveles: [{ codigo: "cursa", etiqueta: "Cursa" }, { codigo: "no_cursa", etiqueta: "No cursa" }] },
  ],
  filtro_edad: { min: 18, max: 25 },
  unidades: ["150128", "150133", "150110"].map((id, i) => ({ tipo: "zona", id, nombre: ["Rímac", "San Juan de Miraflores", "Comas"][i], n: 200, zonas: [id], dimensiones: ["sexo", "condicion"], cuotas: celdas })),
  fichas: Array.from({ length: 75 }, (_, i) => ({ ump: i + 1, zona_o_area: ["150128", "150133", "150110"][Math.floor(i / 25)], rango_encuestas: { desde: i * 8 + 1, hasta: i * 8 + 8 }, metas: celdas.map((c) => ({ ...c, n: 2 })), estrato: {}, area_asignada: [] })),
  avisos: [],
});

const html = () => renderToStaticMarkup(
  <MemoryRouter><EntregaCuotas envio={null} distritos={3} nObjetivo={600} fase="field" /></MemoryRouter>,
);

describe("Entrega con dimensiones declaradas", () => {
  it("dice la cuota por sexo y condición de estudio, sin edad cuando la edad no es dimensión", () => {
    vistaActual.valor = LIMA;
    const h = html();
    expect(h).toContain("con su cuota por sexo y condición de estudio");
    expect(h).not.toMatch(/por sexo y edad/);
  });

  it("muestra las celdas de cada zona con su rótulo armado del catálogo, sin punto medio", () => {
    vistaActual.valor = LIMA;
    const h = html();
    expect(h).toContain("Mujer, cursa");
    expect(h).toContain("Hombre, no cursa");
    expect(h).not.toContain("·");
    expect(h).toContain("25 fichas");
  });

  it("un estudio heredado sexo × edad sigue diciendo sexo y edad", () => {
    vistaActual.valor = normalizarVistaCuotas({ declarado: false, zonas: [{ id_zona: "150110", ubigeo: "150110", nombre: "Comas", n: 10, cuotas: [{ sexo: "Hombre", rango_id: "r1", rango_edad: "18 a 29", n: 5 }, { sexo: "Mujer", rango_id: "r1", rango_edad: "18 a 29", n: 5 }] }] });
    expect(html()).toContain("con su cuota por sexo y edad");
  });
});

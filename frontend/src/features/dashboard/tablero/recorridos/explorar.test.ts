import { describe, expect, it } from "vitest";

import { pasoNuevo } from "../modelo/operacionesDeRecorridos";
import { filtroParaExplorar } from "./explorar";
import { tableroDePrueba } from "./recorridosDePrueba";

const t = tableroDePrueba();

describe("Explorar el tablero desde una lámina", () => {
  it("abre la página del bloque de la lámina con su filtro", () => {
    const p = pasoNuevo("s", "grafico", { foco: "b_empleo", pagina: "p_panorama", filtro: [{ variable: "M5_district", codigo: "ate" }] });
    expect(filtroParaExplorar(t, p)).toEqual({ pagina: "p_comparaciones", filtro: [{ variable: "M5_district", codigo: "ate" }] });
  });

  it("en una comparación de dos filtros abre con el de la derecha", () => {
    const p = pasoNuevo("s", "comparacion", {
      foco: "b_confianza",
      comparar: "filtros",
      filtro_a: [{ variable: "E2_sex", codigo: "1" }],
      filtro_b: [{ variable: "E2_sex", codigo: "2" }],
    });
    expect(filtroParaExplorar(t, p).filtro).toEqual([{ variable: "E2_sex", codigo: "2" }]);
  });

  it("deja fuera un filtro que el tablero no declara y respeta el tope de uno sin cruzar dos", () => {
    const p = pasoNuevo("s", "grafico", {
      foco: "b_confianza",
      filtro: [{ variable: "Z_no", codigo: "1" }, { variable: "E2_sex", codigo: "2" }, { variable: "M5_district", codigo: "ate" }],
    });
    expect(filtroParaExplorar(t, p).filtro).toEqual([{ variable: "E2_sex", codigo: "2" }, { variable: "M5_district", codigo: "ate" }]);
    expect(filtroParaExplorar({ ...t, cortes: { ...t.cortes, cruzar_dos: false } }, p).filtro).toEqual([{ variable: "E2_sex", codigo: "2" }]);
  });

  it("una lámina sin bloque abre su página o la primera", () => {
    expect(filtroParaExplorar(t, pasoNuevo("s", "portada")).pagina).toBe("p_panorama");
  });
});

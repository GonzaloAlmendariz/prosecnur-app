import { describe, expect, it } from "vitest";
import { bloqueDePrueba } from "../../../bloques/pruebaDeBloques";
import { CAUSA_PREGUNTA_DE_LA_PAGINA, CAUSA_TOPE_EN_LA_PAGINA, causaSinFiltroFijo, filtroDePaginaPosible } from "./modeloFiltros";

describe("filtro fijo del bloque", () => {
  it("se ofrece en un bloque con pregunta y se apaga, con su causa, donde el motor no lo acepta", () => {
    expect(causaSinFiltroFijo(bloqueDePrueba("barras"))).toBeNull();
    expect(causaSinFiltroFijo({ tipo: "texto", consulta: null })).toBe("El bloque no tiene pregunta.");
    expect(causaSinFiltroFijo(bloqueDePrueba("fila_cifras"))).toBe("No aplica a una fila de cifras.");
    expect(causaSinFiltroFijo(bloqueDePrueba("barras", { salto: { subpregunta: "P2", habilita: ["1"] } }))).toBe("No aplica a una pregunta filtro con su subpregunta.");
  });
});

describe("filtro fijo de la página", () => {
  it("no se ofrece si es la pregunta de un bloque de la página", () => {
    const pagina = { bloques: [bloqueDePrueba("barras", { variables: ["sexo"] })] };
    expect(filtroDePaginaPosible(pagina, "sexo")).toEqual({ ok: false, causa: CAUSA_PREGUNTA_DE_LA_PAGINA });
    expect(filtroDePaginaPosible(pagina, "edad")).toEqual({ ok: true, causa: null });
  });

  it("no se ofrece si un bloque ya filtra y compara por dos preguntas", () => {
    const lleno = bloqueDePrueba("cruce", { variables: ["P1"], cruce: "sexo", filtro: { variable: "edad", codigo: "1" } });
    expect(filtroDePaginaPosible({ bloques: [lleno] }, "zona")).toEqual({ ok: false, causa: CAUSA_TOPE_EN_LA_PAGINA });
    // Una de las que ya usa el bloque no suma otra pregunta.
    expect(filtroDePaginaPosible({ bloques: [lleno] }, "sexo").ok).toBe(true);
  });
});

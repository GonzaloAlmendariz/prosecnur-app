import { describe, expect, it } from "vitest";
import type { Grupo } from "../../../api/client";
import { unirConOpciones } from "./useGruposDeCodificacion";

const opciones = [
  { codigo: "1", etiqueta: "Mañana" },
  { codigo: "2", etiqueta: "Tarde" },
  { codigo: "77", etiqueta: "Otro" },
];
const grupo = (codigo: string, etiqueta: string, respuestas: string[], origen: Grupo["origen"] = "nuevo"): Grupo =>
  ({ id: `${origen}_${codigo}`, codigo, etiqueta, respuestas, origen });
const resumen = (grupos: Grupo[]) => grupos.map((g) => [g.codigo, g.etiqueta, g.respuestas.join("|"), g.origen]);

describe("unirConOpciones", () => {
  it("un código nuevo que repite el de una opción con otro nombre recibe el siguiente libre", () => {
    expect(resumen(unirConOpciones([grupo("1", "Noche", ["de noche"]), grupo("3", "Madrugada", [])], opciones))).toEqual([
      ["1", "Mañana", "", "existente"],
      ["2", "Tarde", "", "existente"],
      ["77", "Otro", "", "existente"],
      ["3", "Madrugada", "", "nuevo"],
      ["4", "Noche", "de noche", "nuevo"],
    ]);
  });

  it("el código de reemplazo no repite un número desde 70 ni el de otro reemplazo", () => {
    const conEspeciales = [{ codigo: "1", etiqueta: "Mañana" }, { codigo: "69", etiqueta: "Tarde" }, { codigo: "70", etiqueta: "Otro" }];
    const codigos = unirConOpciones([grupo("1", "Noche", []), grupo("69", "Madrugada", [])], conEspeciales).map((g) => g.codigo);
    expect(codigos).toEqual(["1", "69", "70", "71", "72"]);
  });

  it("un código importado con el nombre de la opción es esa opción", () => {
    expect(resumen(unirConOpciones([grupo("1", "mañana", ["temprano"])], opciones))[0]).toEqual(["1", "Mañana", "temprano", "existente"]);
  });

  it("una opción guardada conserva sus respuestas", () => {
    expect(resumen(unirConOpciones([grupo("2", "Tarde", ["a la tarde"], "existente")], opciones))[1]).toEqual(["2", "Tarde", "a la tarde", "existente"]);
  });
});

import { describe, expect, it } from "vitest";

import { normalizarVistaDeUniones } from "../../../api/analiticaUniones";
import {
  coerceUnionesOpciones,
  conUnion,
  declaracionVacia,
  enumerar,
  estaVacia,
  grupoDeCadaCodigo,
  lecturaDeOtras,
  opcionesLibres,
  problemaDeUnion,
  sinUnion,
  umbralValido,
} from "./modeloDeUniones";

const ORDEN = ["1", "2", "3", "4", "98"];

describe("uniones de opciones de una lista", () => {
  it("una unión guarda sus códigos en el orden de la lista y saca esas opciones de las libres", () => {
    const d = conUnion(declaracionVacia(), "  Lima y Callao ", ["3", "1"], ORDEN);
    expect(d.uniones).toEqual([{ etiqueta: "Lima y Callao", codigos: ["1", "3"] }]);
    expect(opcionesLibres(ORDEN, d)).toEqual(["2", "4", "98"]);
    expect(sinUnion(d, 0).uniones).toEqual([]);
  });

  it("no deja unir menos de dos opciones, sin nombre ni con un nombre repetido", () => {
    const d = conUnion(declaracionVacia(), "Bus", ["1", "2"], ORDEN);
    expect(problemaDeUnion("Algo", ["3"], d)).toMatch(/dos opciones/);
    expect(problemaDeUnion("  ", ["3", "4"], d)).toMatch(/nombre/);
    expect(problemaDeUnion("bus", ["3", "4"], d)).toMatch(/Ya hay/);
    expect(problemaDeUnion("Otros medios", ["3", "4"], d)).toBeNull();
  });

  it("el umbral se acota según la unidad", () => {
    expect(umbralValido("5,5", "porcentaje")).toBe(5.5);
    expect(umbralValido("120", "porcentaje")).toBeNull();
    expect(umbralValido("0.04", "porcentaje")).toBeNull();
    expect(umbralValido("0.1", "porcentaje")).toBe(0.1);
    expect(umbralValido("0", "casos")).toBeNull();
    expect(umbralValido("3.6", "casos")).toBe(4);
    expect(umbralValido("abc", "casos")).toBeNull();
  });

  it("una declaración guardada mal formada se limpia y la vacía no se guarda", () => {
    const limpio = coerceUnionesOpciones({
      transporte: { uniones: [{ etiqueta: "Bus", codigos: ["1", 2] }, { etiqueta: "", codigos: ["3", "4"] }], otras: { activo: true, umbral: 10, unidad: "casos" } },
      vacia: { uniones: [], otras: { activo: false } },
      rota: "x",
    });
    expect(Object.keys(limpio)).toEqual(["transporte"]);
    expect(limpio.transporte.uniones).toEqual([{ etiqueta: "Bus", codigos: ["1", "2"] }]);
    expect(limpio.transporte.otras).toEqual({ activo: true, umbral: 10, unidad: "casos" });
    expect(estaVacia(declaracionVacia())).toBe(true);
  });

  it("enumera en castellano", () => {
    expect(enumerar([])).toBe("");
    expect(enumerar(["Bus"])).toBe("Bus");
    expect(enumerar(["Bus", "Combi", "Taxi"])).toBe("Bus, Combi y Taxi");
  });
});

describe("lectura de la vista", () => {
  const vista = normalizarVistaDeUniones({
    lista: "transporte",
    ordinal: false,
    preguntas: [{
      variable: "transporte",
      etiqueta: "Transporte",
      tipo: "select_one",
      base: 100,
      grupos: [
        { clase: "union", etiqueta: "Bus y Combi", codigo: "1", codigos: ["1", "2"], n: 70 },
        { clase: "otras", etiqueta: "Otras respuestas", codigo: "3", codigos: ["3", "4"], n: 5 },
      ],
    }],
    avisos: [],
  });

  it("marca a qué grupo va cada código", () => {
    const mapa = grupoDeCadaCodigo(vista);
    expect(mapa.get("2")).toEqual({ etiqueta: "Bus y Combi", clase: "union" });
    expect(mapa.get("4")?.clase).toBe("otras");
    expect(mapa.has("98")).toBe(false);
  });

  it("dice qué junta \"Otras respuestas\" con su base, o que no junta nada", () => {
    const etiqueta = (c: string) => ({ "3": "Taxi", "4": "Moto" })[c] ?? c;
    expect(lecturaDeOtras(vista?.preguntas[0], etiqueta)).toBe("Junta \"Taxi\" y \"Moto\" (5 casos de 100).");
    expect(lecturaDeOtras(undefined, etiqueta)).toMatch(/conservan su nombre/);
    expect(lecturaDeOtras(vista?.preguntas[0], etiqueta, true)).toMatch(/Todas sus opciones/);
  });
});

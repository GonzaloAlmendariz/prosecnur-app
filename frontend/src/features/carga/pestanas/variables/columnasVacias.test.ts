// C-13: columnas vacías fuera por defecto y valores de la columna para el inspector.
import { describe, expect, it } from "vitest";
import type { BaseVariables } from "../../../../api/baseVariables";
import type { CodigosObservados } from "../../../../api/codigosObservados";
import { gruposSinVacias, porIncorporarConDatos, textoTodasVacias } from "./columnasVaciasModel";
import { textoDeValor, textoDelResto, valoresDeColumna } from "./valoresDeColumnaModel";
import { gruposDeVariables } from "./variablesModel";

const columna = (name: string, n_validos: number, declarada = false) => ({ name, label: name, tipo: "decimal" as const, opciones: [], n_validos, declarada });

const DATOS: Pick<BaseVariables, "extras" | "calculadas"> = {
  extras: [columna("A1_rec", 0), columna("A2_rec", 0), columna("edad", 120), columna("zona", 80, true)],
  calculadas: [],
};

describe("columnas vacías", () => {
  const grupos = gruposDeVariables(DATOS, {});

  it("por defecto quedan fuera de Por incorporar y se cuentan", () => {
    const r = gruposSinVacias(grupos, true);
    expect(r.vacias).toBe(2);
    expect(r.fuera).toBe(2);
    expect(r.grupos.find((g) => g.grupo === "pendientes")?.filas.map((f) => f.codigo)).toEqual(["edad"]);
    expect(r.grupos.find((g) => g.grupo === "incorporadas")?.filas.map((f) => f.codigo)).toEqual(["zona"]);
  });

  it("con el interruptor apagado se ven todas", () => {
    const r = gruposSinVacias(grupos, false);
    expect(r.fuera).toBe(0);
    expect(r.grupos.find((g) => g.grupo === "pendientes")?.filas).toHaveLength(3);
  });

  it("si todas están vacías, el grupo queda sin filas pero no desaparece", () => {
    const soloVacias = gruposDeVariables({ extras: [columna("A1_rec", 0)], calculadas: [] }, {});
    const r = gruposSinVacias(soloVacias, true);
    expect(r.grupos).toHaveLength(1);
    expect(r.grupos[0].filas).toEqual([]);
    expect(textoTodasVacias(1)).toBe("La columna por incorporar no tiene datos.");
    expect(textoTodasVacias(22)).toBe("Las 22 columnas por incorporar no tienen datos.");
  });

  it("el estado de la cabecera cuenta solo las que traen datos", () => {
    expect(porIncorporarConDatos(DATOS)).toBe(1);
    expect(porIncorporarConDatos({ extras: [columna("A1_rec", 0)] })).toBe(0);
  });
});

const OBSERVADOS: CodigosObservados = {
  base: "default",
  variable: "edad",
  tipo: "numerica",
  codigos: [
    { codigo: "18", etiqueta: "", n: 10 },
    { codigo: "19", etiqueta: "", n: 40 },
    { codigo: "20", etiqueta: "", n: 0 },
    { codigo: "21", etiqueta: "", n: 30 },
  ],
  n_validos: 80,
  n_sin_dato: 5,
  truncado: false,
};

describe("valores de la columna", () => {
  it("los más frecuentes primero, sin los de cero casos, con porcentaje sobre los casos con dato", () => {
    const v = valoresDeColumna(OBSERVADOS, 2);
    expect(v.tipo).toBe("lista");
    if (v.tipo !== "lista") return;
    expect(v.filas.map((f) => f.codigo)).toEqual(["19", "21"]);
    expect(v.resto).toBe(1);
    expect(textoDeValor(v.filas[0])).toBe("40 (50 %)");
    expect(textoDelResto(v.resto, false)).toBe("1 valor más");
  });

  it("texto libre e identificadores no se listan", () => {
    expect(valoresDeColumna({ ...OBSERVADOS, tipo: "texto", codigos: [] })).toEqual({ tipo: "no-listable", aviso: "Texto libre: sus valores no se listan." });
    expect(valoresDeColumna({ ...OBSERVADOS, tipo: "identificador", codigos: [] }).tipo).toBe("no-listable");
  });

  it("sin casos con dato no hay lista", () => {
    expect(valoresDeColumna({ ...OBSERVADOS, codigos: [{ codigo: "1", etiqueta: "", n: 0 }] })).toEqual({ tipo: "sin-valores" });
  });
});

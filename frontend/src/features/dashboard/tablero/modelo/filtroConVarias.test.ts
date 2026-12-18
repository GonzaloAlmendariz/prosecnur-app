import { describe, expect, it } from "vitest";
import { agruparFiltro, alternarOpcion, filtroPermitido, codigosElegidos, conVariasOpciones, mismoFiltro, primerosFiltros, textoDeOpciones } from "./filtroConVarias";
import { estadosPorVarias, opcionesALaVez } from "./opcionesALaVez";

const par = (variable: string, codigo: string) => ({ variable, codigo });

describe("filtro con varias opciones", () => {
  it("agrupa los pares por variable en el orden en que llegan", () => {
    const f = [par("region", "aqp"), par("sexo", "1"), par("region", "pun")];
    expect(agruparFiltro(f)).toEqual([
      { variable: "region", codigos: ["aqp", "pun"] },
      { variable: "sexo", codigos: ["1"] },
    ]);
    expect(codigosElegidos(f, "region")).toEqual(["aqp", "pun"]);
    expect(conVariasOpciones(f)).toBe(true);
    expect(conVariasOpciones([par("sexo", "1")])).toBe(false);
  });

  it("el tope de filtros cuenta variables, no opciones", () => {
    const f = [par("region", "aqp"), par("region", "pun"), par("sexo", "1"), par("ciclo", "3")];
    expect(primerosFiltros(f, 2)).toEqual([par("region", "aqp"), par("region", "pun"), par("sexo", "1")]);
  });

  it("el mismo filtro no depende del orden de las opciones", () => {
    expect(mismoFiltro([par("region", "aqp"), par("region", "pun")], [par("region", "pun"), par("region", "aqp")])).toBe(true);
    expect(mismoFiltro([par("region", "aqp")], [par("region", "aqp"), par("region", "pun")])).toBe(false);
  });

  it("con tope 1 elegir otra opción la reemplaza y volver a elegirla la suelta", () => {
    const regla = { cruzarDos: true, tope: 1 };
    const a = alternarOpcion([], "region", "aqp", regla);
    expect(a).toEqual([par("region", "aqp")]);
    expect(alternarOpcion(a, "region", "pun", regla)).toEqual([par("region", "pun")]);
    expect(alternarOpcion(a, "region", "aqp", regla)).toEqual([]);
  });

  it("con tope mayor suma y quita opciones, y no pasa del tope", () => {
    const regla = { cruzarDos: true, tope: 2 };
    let f = alternarOpcion([], "region", "aqp", regla);
    f = alternarOpcion(f, "region", "pun", regla);
    expect(codigosElegidos(f, "region")).toEqual(["aqp", "pun"]);
    expect(codigosElegidos(alternarOpcion(f, "region", "cus", regla), "region")).toEqual(["aqp", "pun"]);
    f = alternarOpcion(f, "region", "aqp", regla);
    expect(f).toEqual([par("region", "pun")]);
    expect(alternarOpcion(f, "region", null, regla)).toEqual([]);
  });

  it("un filtro con varias opciones se usa solo: elegir otro filtro lo reemplaza", () => {
    const f = [par("region", "aqp"), par("region", "pun")];
    expect(alternarOpcion(f, "sexo", "1", { cruzarDos: true, tope: 1 })).toEqual([par("sexo", "1")]);
  });

  it("un filtro nuevo sobre el tope de variables reemplaza al más antiguo", () => {
    const f = [par("region", "aqp"), par("sexo", "1")];
    expect(alternarOpcion(f, "ciclo", "3", { cruzarDos: true, tope: 1 })).toEqual([par("sexo", "1"), par("ciclo", "3")]);
    expect(alternarOpcion(f, "ciclo", "3", { cruzarDos: false, tope: 1 })).toEqual([par("ciclo", "3")]);
  });

  it("del filtro pedido queda lo que se puede aplicar", () => {
    const pedido = [par("region", "aqp"), par("region", "pun"), par("region", "cus"), par("region", "tac"), par("otra", "1")];
    const regla = { cruzarDos: true, estricta: false, topes: { region: 3 } };
    expect(filtroPermitido(pedido, ["region", "sexo"], regla)).toEqual([par("region", "aqp"), par("region", "pun"), par("region", "cus")]);
    expect(filtroPermitido(pedido, ["region"], { ...regla, estricta: true })).toEqual([par("region", "aqp")]);
    // Junto a otro filtro, de a una opción.
    expect(filtroPermitido([...pedido, par("sexo", "1")], ["region", "sexo"], regla)).toEqual([par("region", "aqp"), par("sexo", "1")]);
  });

  it("nombra las opciones elegidas", () => {
    expect(textoDeOpciones(["Arequipa"])).toBe("Arequipa");
    expect(textoDeOpciones(["Arequipa", "Puno"])).toBe("Arequipa y Puno");
    expect(textoDeOpciones(["Arequipa", "Puno", "Cusco"])).toBe("Arequipa, Puno y Cusco");
    expect(textoDeOpciones(["Arequipa", "Puno", "Cusco", "Tacna", "Lima"])).toBe("Arequipa, Puno y 3 más");
  });
});

describe("opciones a la vez del publicado (misma regla que el motor)", () => {
  const cats = (o: Record<string, number>) => Object.entries(o).map(([variable, categorias]) => ({ variable, categorias }));

  it("reparte el presupuesto como .tablero_paquete_opciones_a_la_vez", () => {
    expect(opcionesALaVez(cats({ sexo: 3, turno: 3, ciclo: 6, region: 11 }), false, "aviso")).toEqual({ sexo: 3, turno: 3, ciclo: 6, region: 3 });
    // Un filtro con varias opciones se usa solo: combinar dos filtros no cambia el reparto.
    expect(opcionesALaVez(cats({ sexo: 3, turno: 3, ciclo: 6, region: 11 }), true, "aviso")).toEqual({ sexo: 3, turno: 3, ciclo: 6, region: 3 });
    expect(opcionesALaVez(cats({ sexo: 3, region: 11 }), false, "estricta")).toEqual({ sexo: 1, region: 1 });
  });

  it("el paquete de prueba del motor (seis distritos) admite las seis y suma 57 estados", () => {
    const f = cats({ M5_district: 6 });
    const topes = opcionesALaVez(f, false, "aviso");
    expect(topes).toEqual({ M5_district: 6 });
    expect(1 + 6 + estadosPorVarias(f, topes)).toBe(64);
  });
});

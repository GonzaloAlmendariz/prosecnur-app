import { describe, expect, it } from "vitest";

import type { DeclaracionCuotas, DimensionCuota } from "../../../../api/cuotasDimensiones";
import {
  avisosSinCenso,
  borradorDesdeDeclaracion,
  caracterDesdeBorrador,
  celdasDeFicha,
  codigoDesdeNombre,
  conAlcanceProporciones,
  conEtiqueta,
  declaracionDesdeBorrador,
  declaracionHeredada,
  frasePorDimensiones,
  nuevaDimension,
  renombrarCodigoNivel,
  resumenDeclaracion,
  rotuloCelda,
  validarBorrador,
  type BorradorCuotas,
} from "./modeloDimensiones";

const SEXO: DimensionCuota = { clave: "sexo", etiqueta: "Sexo", tipo: "sexo", reparto: "igual", niveles: [{ codigo: "hombre", etiqueta: "Hombre" }, { codigo: "mujer", etiqueta: "Mujer" }] };
const CONDICION: DimensionCuota = { clave: "condicion", etiqueta: "Condición de estudio", tipo: "categorica", reparto: "igual", niveles: [{ codigo: "cursa", etiqueta: "Cursa" }, { codigo: "no_cursa", etiqueta: "No cursa" }] };
const LIMA: DeclaracionCuotas = {
  schema: "cuotas_dimensiones_v1",
  dimensiones: [SEXO, CONDICION],
  filtro_edad: { min: 18, max: 25 },
  fichas: { meta_por_celda: 2, dimensiones: ["sexo", "condicion"] },
};
const CTX = { zonas: [{ id: "150128", nombre: "Rímac" }, { id: "150133", nombre: "San Juan de Miraflores" }, { id: "150110", nombre: "Comas" }], ciudades: [{ id: "lima", nombre: "Lima" }] };

describe("rótulo de celda desde el catálogo", () => {
  it("arma \"Mujer, cursa\" en el orden del catálogo, sin punto medio", () => {
    const r = rotuloCelda({ condicion: "cursa", sexo: "mujer" }, [SEXO, CONDICION]);
    expect(r).toBe("Mujer, cursa");
    expect(r).not.toContain("·");
    expect(rotuloCelda({ sexo: "hombre", condicion: "no_cursa" }, [SEXO, CONDICION])).toBe("Hombre, no cursa");
  });

  it("un código fuera del catálogo se muestra tal cual, y una celda sin dimensiones es el total", () => {
    expect(rotuloCelda({ sexo: "otro" }, [SEXO])).toBe("otro");
    expect(rotuloCelda({}, [SEXO])).toBe("Total");
  });

  it("no baja a minúscula un rango de edad", () => {
    const edad: DimensionCuota = { clave: "edad", etiqueta: "Edad", tipo: "rango_edad", reparto: "censo", niveles: [{ codigo: "r1", etiqueta: "18 a 29", min: 18, max: 29 }] };
    expect(rotuloCelda({ sexo: "mujer", edad: "r1" }, [SEXO, edad])).toBe("Mujer, 18 a 29");
  });
});

describe("frase de las dimensiones", () => {
  it("dice las dimensiones declaradas y nunca una que no está", () => {
    expect(frasePorDimensiones([SEXO, CONDICION])).toBe("por sexo y condición de estudio");
    expect(frasePorDimensiones([SEXO, CONDICION])).not.toContain("edad");
    expect(frasePorDimensiones([SEXO, { etiqueta: "Edad" }])).toBe("por sexo y edad");
    expect(frasePorDimensiones([SEXO, CONDICION, { etiqueta: "Lugar de nacimiento" }])).toBe("por sexo, condición de estudio y lugar de nacimiento");
  });
});

describe("borrador y declaración", () => {
  it("ida y vuelta conserva la declaración de Lima", () => {
    const b = borradorDesdeDeclaracion(LIMA);
    expect(declaracionDesdeBorrador(b)).toEqual(LIMA);
    expect(caracterDesdeBorrador(b)).toEqual({ sexo: "meta", condicion: "meta" });
  });

  it("las proporciones en porcentaje vuelven como partes que suman 1", () => {
    const d: DimensionCuota = { ...CONDICION, reparto: "proporciones", proporciones: { cursa: 0.6, no_cursa: 0.4 } };
    const b = borradorDesdeDeclaracion({ ...LIMA, dimensiones: [SEXO, d] });
    expect(b.dimensiones[1].porcentajes).toEqual({ cursa: 60, no_cursa: 40 });
    expect(declaracionDesdeBorrador(b).dimensiones[1].proporciones).toEqual({ cursa: 0.6, no_cursa: 0.4 });
  });

  it("proporciones por ciudad se reconocen como tales", () => {
    const d: DimensionCuota = { ...CONDICION, reparto: "proporciones", proporciones_por: { lima: { cursa: 0.5, no_cursa: 0.5 } } };
    expect(borradorDesdeDeclaracion({ ...LIMA, dimensiones: [d] }, {}, ["lima"]).dimensiones[0].alcanceProporciones).toBe("ciudad");
  });

  it("lo heredado sexo × edad es el punto de partida", () => {
    const h = declaracionHeredada({ subquota_var: "sexo", age_ranges: [{ id: "r1", label: "18 a 29", min: 18, max: 29 }, { id: "r2", label: "30 a más", min: 30, max: null }] });
    expect(h.dimensiones.map((d) => [d.clave, d.reparto])).toEqual([["sexo", "censo"], ["edad", "censo"]]);
    expect(h.dimensiones[1].niveles[1]).toEqual({ codigo: "r2", etiqueta: "30 a más", min: 30, max: null });
  });

  it("el filtro de edad no viaja si la edad es dimensión", () => {
    const b = borradorDesdeDeclaracion(LIMA);
    b.dimensiones.push(nuevaDimension(b, "rango_edad"));
    expect(declaracionDesdeBorrador(b).filtro_edad).toBeUndefined();
  });
});

describe("ediciones", () => {
  it("el código sigue al nombre mientras no se haya escrito a mano", () => {
    const d = nuevaDimension(borradorDesdeDeclaracion(LIMA), "categorica");
    const c = conEtiqueta(d, "Lugar de nacimiento", "clave", "");
    expect(c.clave).toBe("lugar_de_nacimiento");
    expect(conEtiqueta({ ...c, clave: "lugar" }, "Lugar", "clave", "lugar").clave).toBe("lugar");
    expect(codigoDesdeNombre("Periurbano Ñ")).toBe("periurbano_n");
  });

  it("renombrar un código arrastra sus porcentajes", () => {
    const b = borradorDesdeDeclaracion({ ...LIMA, dimensiones: [{ ...CONDICION, reparto: "proporciones", proporciones: { cursa: 0.5, no_cursa: 0.5 } }] });
    const d = renombrarCodigoNivel(b.dimensiones[0], 0, "si");
    expect(d.niveles[0].codigo).toBe("si");
    expect(d.porcentajes).toEqual({ si: 50, no_cursa: 50 });
  });

  it("pasar a proporciones por zona arma una fila por zona con lo global", () => {
    const b = borradorDesdeDeclaracion({ ...LIMA, dimensiones: [{ ...CONDICION, reparto: "proporciones", proporciones: { cursa: 0.5, no_cursa: 0.5 } }] });
    const d = conAlcanceProporciones(b.dimensiones[0], "zona", CTX.zonas);
    expect(Object.keys(d.porcentajesPor).sort()).toEqual(["150110", "150128", "150133"]);
    expect(d.porcentajesPor["150110"]).toEqual({ cursa: 50, no_cursa: 50 });
  });

  it("la ficha de Lima tiene 4 celdas", () => {
    expect(celdasDeFicha(borradorDesdeDeclaracion(LIMA))).toBe(4);
    expect(resumenDeclaracion(LIMA)).toBe("Sexo y condición de estudio, fichas de 8");
  });
});

describe("validación antes de guardar", () => {
  const conProporciones = (pcts: Record<string, number | null>): BorradorCuotas => {
    const b = borradorDesdeDeclaracion(LIMA);
    b.dimensiones[1] = { ...b.dimensiones[1], reparto: "proporciones", porcentajes: pcts };
    return b;
  };

  it("Lima declarada pasa", () => {
    expect(validarBorrador(borradorDesdeDeclaracion(LIMA), CTX)).toEqual([]);
  });

  it("proporciones que no suman 100 no se guardan y dicen cuánto suman", () => {
    const p = validarBorrador(conProporciones({ cursa: 60, no_cursa: 30 }), CTX);
    expect(p).toHaveLength(1);
    expect(p[0].mensaje).toBe("Las proporciones de \"Condición de estudio\" suman 90 %: deben sumar 100 %.");
    expect(validarBorrador(conProporciones({ cursa: 60, no_cursa: 40 }), CTX)).toEqual([]);
    expect(validarBorrador(conProporciones({ cursa: 33.33, no_cursa: 66.67 }), CTX)).toEqual([]);
  });

  it("un nivel sin parte dice cuál falta", () => {
    expect(validarBorrador(conProporciones({ cursa: 100 }), CTX)[0].mensaje).toContain("no tienen parte para No cursa");
  });

  it("proporciones por zona se validan zona por zona, con su nombre", () => {
    const b = borradorDesdeDeclaracion(LIMA);
    b.dimensiones[1] = { ...b.dimensiones[1], reparto: "proporciones", alcanceProporciones: "zona", porcentajesPor: { "150128": { cursa: 50, no_cursa: 50 }, "150110": { cursa: 70, no_cursa: 40 } } };
    const p = validarBorrador(b, CTX);
    expect(p.map((x) => x.mensaje)).toEqual(["Las proporciones de \"Condición de estudio\" en Comas suman 110 %: deben sumar 100 %."]);
  });

  it("censo en una categórica, códigos repetidos y niveles sin nombre tienen su causa", () => {
    const b = borradorDesdeDeclaracion(LIMA);
    b.dimensiones[1] = { ...b.dimensiones[1], reparto: "censo", niveles: [{ codigo: "a", etiqueta: "A" }, { codigo: "a", etiqueta: "" }] };
    const m = validarBorrador(b, CTX).map((x) => x.mensaje);
    expect(m).toContain("\"Condición de estudio\" no tiene población censal: el reparto por censo solo existe para sexo y rango de edad.");
    expect(m).toContain("Los niveles de \"Condición de estudio\" repiten un código.");
    expect(m).toContain("Cada nivel de \"Condición de estudio\" necesita un nombre.");
  });

  it("sedes: zona en dos sedes, área sin centros ni tope y ámbitos sin cuota en la sede", () => {
    const b = borradorDesdeDeclaracion(LIMA);
    b.sedes = [
      { id: "s1", nombre: "Norte", cuota_en: "zona", zonas: ["150110"], ambitos: [{ id: "area", nombre: "Periurbano", tipo: "area", estrato: {}, centros_poblados: [], tope_por_punto: null }] },
      { id: "s2", nombre: "Sur", cuota_en: "sede", zonas: ["150110"] },
    ];
    const m = validarBorrador(b, CTX).map((x) => x.mensaje);
    expect(m).toContain("Norte declara ámbitos, que solo aplican cuando la cuota va en la sede.");
    expect(m).toContain("El área Periurbano necesita su lista de centros poblados, cada uno con un código propio.");
    expect(m).toContain("El área Periurbano necesita un tope de encuestas por centro poblado.");
    expect(m).toContain("Comas está en Norte y en Sur.");
  });

  it("fichas sin dimensiones o sin meta no se guardan", () => {
    const b = borradorDesdeDeclaracion(LIMA);
    b.fichas = { activo: true, meta: 0, dimensiones: [] };
    expect(validarBorrador(b, CTX).map((x) => x.donde)).toEqual(["fichas", "fichas"]);
  });
});

describe("Población sin dato censal", () => {
  it("las categóricas lo dicen con su reparto", () => {
    expect(avisosSinCenso(LIMA)).toEqual(["Condición de estudio no tiene dato censal: se reparte en partes iguales entre sus 2 niveles."]);
    expect(avisosSinCenso(null)).toEqual([]);
  });
});

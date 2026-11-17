import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { construirDistritos, cuentaParaLaMeta, rotuloDeGrupo, tramoDeEdad } from "./distritosDeAvanceModelo";
import { textoSinDistrito } from "./DistritosDeAvance";
import { CORTE_DE_RESUMEN } from "./fixtures/corteDeResumen";

const corte = (extra: Record<string, unknown>) => ({ ...CORTE_DE_RESUMEN, ...extra }) as unknown as MonitoreoTerritorialDashboard;

describe("Avance › Resumen › Distritos: el modelo", () => {
  it("nombra los distritos como se escriben y ordena del que menos avanza al que más", () => {
    const modelo = construirDistritos(corte({
      advance: {
        ...CORTE_DE_RESUMEN.advance,
        district_progress: [
          { ubigeo: "150135", distrito: "SAN MARTIN DE PORRES", meta: 18, total: 20, validas: 19, revision: 3, no_defendibles: 1, avance_pct: 105.6, brecha: 0 },
          { ubigeo: "150132", distrito: "SAN JUAN DE LURIGANCHO", meta: 20, total: 12, validas: 10, revision: 2, no_defendibles: 0, avance_pct: 50, brecha: 10 },
          { ubigeo: "150103", distrito: "ATE", meta: null, total: 4, validas: 4, revision: 0, no_defendibles: 0, avance_pct: null, brecha: null },
        ],
      },
    }));
    expect(modelo.filas.map((fila) => fila.nombre)).toEqual(["San Juan de Lurigancho", "San Martín de Porres", "Ate"]);
    expect(modelo.filas[0]).toMatchObject({ cuentan: 10, meta: 20, faltan: 10, observacion: 2, enCorte: 12, avance: "50 %", proporcion: 0.5, tono: "en-curso" });
    expect(modelo.filas[1]).toMatchObject({ avance: "106 %", proporcion: 1, faltan: 0, tono: "completo" });
    // Sin meta no hay faltante ni porcentaje: se dice, no se pone un cero.
    expect(modelo.filas[2]).toMatchObject({ meta: null, faltan: null, avance: "Sin meta", tono: "sin-meta" });
    // La suma es de los distritos (su base), con la meta de los que la tienen.
    expect(modelo.suma).toEqual({ cuentan: 33, meta: 38, faltan: 10, observacion: 5, enCorte: 36, avance: "87 %" });
    expect(modelo.conAvance).toBe(3);
    // El fixture declara 40 en el corte y 37 que cuentan: 4 y 4 quedan sin distrito.
    expect(modelo.sinDistrito).toEqual({ enCorte: 4, cuentan: 4 });
  });

  // Revisor, 4: la suma de "Faltan" no compensa entre distritos (Resumen sí).
  it("la suma de lo que falta es por distrito, sin compensar: 120/100 y 50/100 dan 50", () => {
    const modelo = construirDistritos(corte({
      advance: {
        ...CORTE_DE_RESUMEN.advance,
        total_respuestas: 170,
        validas: 170,
        district_progress: [
          { ubigeo: "1", distrito: "A", meta: 100, total: 120, validas: 120, revision: 0, no_defendibles: 0, avance_pct: 120, brecha: 0 },
          { ubigeo: "2", distrito: "B", meta: 100, total: 50, validas: 50, revision: 0, no_defendibles: 0, avance_pct: 50, brecha: 50 },
        ],
      },
    }));
    expect(modelo.suma).toMatchObject({ cuentan: 170, meta: 200, faltan: 50 });
    // Compensado sería 30: no es la cifra de esta fila.
    expect(modelo.suma.faltan).not.toBe(Math.max(0, 200 - 170));
    expect(modelo.sinDistrito).toBeNull();
  });

  it("lo que no cae en ningún distrito se declara con su base", () => {
    expect(textoSinDistrito({ enCorte: 2, cuentan: 0 })).toBe("2 encuestas del corte sin distrito (0 cuentan)");
    expect(textoSinDistrito({ enCorte: 1, cuentan: 1 })).toBe("1 encuesta del corte sin distrito (1 cuenta)");
  });

  it("toma las cuotas de sexo y edad con rótulos de persona y lista los distritos con faltante", () => {
    const { cuotas } = construirDistritos(CORTE_DE_RESUMEN);
    expect(cuotas).not.toBeNull();
    expect(cuotas?.sexo.map((grupo) => grupo.rotulo)).toEqual(["Hombre", "Mujer"]);
    expect(cuotas?.edad.map((grupo) => grupo.rotulo)).toEqual(["18 a 29", "30 a 44", "45 a 59", "60 o más"]);
    const tramo3044 = cuotas?.edad.find((grupo) => grupo.rotulo === "30 a 44");
    expect(tramo3044).toMatchObject({ meta: 150, logradas: 151, faltan: 1 });
    expect(cuotas?.cerradas).toBe(false);
    // Las metas de grupo se cuentan por distrito: 2 distritos con 6 grupos cada uno.
    expect(cuotas?.grupos).toBe(12);
    expect(cuotas?.gruposCerrados).toBe(11);
    expect(cuotas?.sinGrupoDeSexo).toBe(0);
    expect(cuotas?.conFaltante).toEqual([
      { clave: "san martin de porres", nombre: "San Martín de Porres", meta: 200, logradas: 215, faltanSexo: 0, faltanEdad: 1 },
    ]);
  });

  // Revisor, 5: un sexo que no es Hombre ni Mujer no es una barra; se declara aparte.
  it("los casos con un código de sexo sin grupo se declaran, no se pintan como grupo", () => {
    const district = (sex: unknown[]) => ({ distrito: "SAN JUAN DE MIRAFLORES", configured: true, status: "partial", target: 10, validas: 12, missing_total: 0, sex, age: [], missing: [] });
    const { cuotas } = construirDistritos(corte({
      route_quota_progress: {
        configured: true,
        districts: [district([
          { label: "1", target: 5, achieved: 5, missing: 0 },
          { label: "2", target: 5, achieved: 5, missing: 0 },
          { label: "3", target: 0, achieved: 2, missing: 0 },
        ])],
      },
    }));
    expect(cuotas?.sexo.map((grupo) => grupo.rotulo)).toEqual(["Hombre", "Mujer"]);
    expect(cuotas?.sinGrupoDeSexo).toBe(2);
    // La cuota cuenta 12 y la tabla del fixture 37: son bases distintas y la vista lo dice.
    expect(cuotas?.logradas).toBe(12);
  });

  // Revisor (verificación): el motor solo publica grupos con meta, así que el "3" no llega como fila.
  it("sin la fila del código sin grupo, mide los sin grupo como logradas menos Hombre y Mujer", () => {
    const district = { distrito: "SAN JUAN DE MIRAFLORES", configured: true, status: "partial", target: 220, validas: 225, missing_total: 0,
      sex: [{ label: "1", target: 110, achieved: 114, missing: 0 }, { label: "2", target: 110, achieved: 109, missing: 1 }], age: [], missing: [] };
    const { cuotas } = construirDistritos(corte({ route_quota_progress: { configured: true, districts: [district] } }));
    expect(cuotas?.sinGrupoDeSexo).toBe(2);
  });

  it("sin cuotas declaradas, reparte las que cuentan por sexo y tramo, con Sin dato al final", () => {
    const modelo = construirDistritos(corte({
      route_quota_progress: { configured: false },
      response_audit: [
        { advance_valid: true, sex: "f", age: 30 },
        { advance_valid: true, sex: "Hombre", age: 70 },
        { advance_valid: true, sex: "", age: null },
        { advance_valid: false, observation_status: "no_valida", sex: "Hombre", age: 40 },
      ],
    }));
    expect(modelo.cuotas).toBeNull();
    expect(modelo.distribucion.casos).toBe(3);
    expect(modelo.distribucion.sexo.map((grupo) => [grupo.rotulo, grupo.casos])).toEqual([["Hombre", 1], ["Mujer", 1], ["Sin dato", 1]]);
    expect(modelo.distribucion.edad.map((grupo) => grupo.rotulo)).toEqual(["25 a 34", "65 o más", "Sin dato"]);
  });

  it("los rótulos de grupo usan los códigos del motor y no dejan pasar claves", () => {
    expect(rotuloDeGrupo("M")).toBe("Hombre");
    expect(rotuloDeGrupo("1")).toBe("Hombre");
    expect(rotuloDeGrupo("2")).toBe("Mujer");
    expect(rotuloDeGrupo("3")).toBe("Sin grupo de sexo");
    expect(rotuloDeGrupo("")).toBe("Sin dato");
    expect(rotuloDeGrupo("60+", "edad")).toBe("60 o más");
    expect(tramoDeEdad("x")).toBe("Sin dato");
    expect(tramoDeEdad(16)).toBe("Menos de 18");
    expect(tramoDeEdad(18)).toBe("18 a 24");
  });

  // Revisor, 6: con `advance_valid` booleano manda el motor, y el reparto suma las que cuentan del corte.
  it("cuenta para la meta lo que dice advance_valid, y el reparto suma advance.validas", () => {
    expect(cuentaParaLaMeta({ advance_valid: false, validation_status: "validada", source_effective: true } as never)).toBe(false);
    expect(cuentaParaLaMeta({ advance_valid: true } as never)).toBe(true);
    expect(cuentaParaLaMeta({ validation_status: "validada" } as never)).toBe(true);
    const audit = [
      { advance_valid: true, sex: "1", age: 17 },
      { advance_valid: true, sex: "2", age: 40 },
      { advance_valid: false, validation_status: "validada", sex: "1", age: 30 },
    ];
    const modelo = construirDistritos(corte({
      route_quota_progress: { configured: false },
      advance: { ...CORTE_DE_RESUMEN.advance, validas: 2 },
      response_audit: audit,
    }));
    expect(modelo.distribucion.casos).toBe(2);
    expect(modelo.distribucion.edad.map((grupo) => grupo.rotulo)).toEqual(["Menos de 18", "35 a 44"]);
  });

  it("un corte sin distritos da un modelo vacío, no un error", () => {
    const modelo = construirDistritos(null);
    expect(modelo.filas).toEqual([]);
    expect(modelo.suma.meta).toBeNull();
    expect(modelo.cuotas).toBeNull();
  });

  // Diseño nacional: la provincia (4 primeros dígitos del ubigeo) agrupa; el atrasado va primero y las sumas cuadran.
  it("con más de una provincia agrupa por ciudad, con su subtotal y la ciudad sin avance primero", () => {
    const fila = (ubigeo: string, distrito: string, meta: number, validas: number) => ({ ubigeo, distrito, meta, total: validas, validas, revision: 0, no_defendibles: 0, avance_pct: (validas / meta) * 100, brecha: meta - validas });
    const modelo = construirDistritos(corte({
      advance: {
        ...CORTE_DE_RESUMEN.advance,
        total_respuestas: 70,
        validas: 70,
        district_progress: [
          fila("150132", "SAN JUAN DE LURIGANCHO", 40, 20),
          fila("150103", "ATE", 32, 30),
          fila("040101", "AREQUIPA", 24, 20),
          fila("040103", "CAYMA", 24, 0),
          fila("021801", "CHIMBOTE", 40, 0),
        ],
      },
      block_progress: [
        { ubigeo: "150132", provincia: "LIMA" },
        { ubigeo: "040101", provincia: "AREQUIPA" },
      ],
      route_blocks: [{ ubigeo: "021801", provincia: "SANTA" }],
    }));
    expect(modelo.ciudades?.map((ciudad) => [ciudad.nombre, ciudad.cuentan, ciudad.meta, ciudad.avance])).toEqual([
      ["Chimbote (Santa)", 0, 40, "0 %"],
      ["Arequipa", 20, 48, "42 %"],
      ["Lima", 50, 72, "69 %"],
    ]);
    expect(modelo.ciudades?.[0]).toMatchObject({ tono: "sin-avance", faltan: 40 });
    // Dentro de la ciudad, el orden de la tabla: el que menos avanza primero.
    expect(modelo.ciudades?.[1].filas.map((f) => f.nombre)).toEqual(["Cayma", "Arequipa"]);
    const suma = modelo.ciudades?.reduce((total, ciudad) => total + ciudad.cuentan, 0);
    expect(suma).toBe(modelo.suma.cuentan);
    expect(modelo.ciudades?.reduce((total, ciudad) => total + (ciudad.faltan ?? 0), 0)).toBe(modelo.suma.faltan);
  });

  it("con una sola provincia no agrupa", () => {
    expect(construirDistritos(CORTE_DE_RESUMEN).ciudades).toBeNull();
  });
});

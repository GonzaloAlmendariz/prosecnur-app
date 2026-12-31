import { describe, expect, it } from "vitest";

import type { PerfilDeContactos, ResumenDeContactos, VariableDelPerfil } from "../../../../api/mailContactos";
import {
  alternarFiltro,
  anchoDeBarra,
  categoriasDeLaTarjeta,
  chipsDeFiltros,
  columnasDeLaLista,
  cruceVigente,
  cuadraConLaBase,
  cifraDeLaLista,
  filtrosDeControl,
  facetaVigente,
  filtrosSin,
  formatoPorcentaje,
  intensidadesDelCruce,
  proporcion,
  quitarFiltro,
  rangoDePagina,
  tarjetasDeResumen,
  tasaDe,
  textoDeRespuesta,
  textoDelResultado,
  totalesDelCruce,
  vacioDelPerfil,
  validarEnlace,
  validarFormulario,
  validarVariable,
} from "./modeloContactos";
import { prellenarEnlace } from "./store";
import { normalizarCuenta } from "../../../../api/mailDestinatarios";

const RESUMEN: ResumenDeContactos = {
  importados: 320, efectivos: 312, sin_correo: 3, correo_invalido: 2, repetidos: 3,
  con_enlace: 0, respondieron: null, a_medias: null, leido_en: null, enlace_url: null, enlace_variable: null,
  enlace_plataforma: "surveymonkey", enlace_formulario: null, enlace_formulario_nombre: null, cuenta: null,
};

const CARRERA: VariableDelPerfil = {
  key: "carrera",
  label: "Carrera",
  categorias: [
    { valor: "Derecho", n: 200, pct: null, respondieron: 50, tasa: null, con_enlace: null, otros: false },
    { valor: "Medicina", n: 100, pct: null, respondieron: null, tasa: null, con_enlace: null, otros: false },
  ],
  sin_dato: { n: 12, pct: null, respondieron: null, tasa: null },
};

describe("cifras", () => {
  it('el porcentaje sale en es-PE, con punto decimal, y sin base es "—"', () => {
    expect(formatoPorcentaje(proporcion(1, 3))).toBe("33.3 %");
    expect(formatoPorcentaje(proporcion(1234, 1000))).toBe("123.4 %");
    expect(formatoPorcentaje(proporcion(5, 0))).toBe("—");
    // Un decimal siempre: en una columna, "33.0 %" al lado de "33.3 %", nunca "33 %".
    expect(formatoPorcentaje(0.33)).toBe("33.0 %");
    expect(formatoPorcentaje(1)).toBe("100.0 %");
    expect(formatoPorcentaje(0)).toBe("0.0 %");
  });

  it("la tasa es de quienes respondieron entre los efectivos de la categoría; sin lectura, null", () => {
    expect(tasaDe({ n: 200, respondieron: 50 })).toBe(0.25);
    expect(tasaDe({ n: 200, respondieron: null })).toBeNull();
    expect(tasaDe({ n: 0, respondieron: 0 })).toBeNull();
  });

  it('la suma por categoría, con "Sin dato", debe ser la base del corte', () => {
    expect(cuadraConLaBase(CARRERA, 312)).toBe(true);
    expect(cuadraConLaBase(CARRERA, 300)).toBe(false);
  });

  it("las barras escalan contra la categoría mayor y nunca desaparecen si hay casos", () => {
    expect(anchoDeBarra(200, 200)).toBe(100);
    expect(anchoDeBarra(1, 5000)).toBe(1);
    expect(anchoDeBarra(0, 200)).toBe(0);
  });
});

describe("categorías de una tarjeta", () => {
  const muchas: VariableDelPerfil = {
    key: "x", label: "X",
    categorias: Array.from({ length: 15 }, (_, i) => ({ valor: `c${i}`, n: i + 1, pct: null, respondieron: null, tasa: null, con_enlace: null, otros: false })),
    sin_dato: { n: 0, pct: null, respondieron: null, tasa: null },
  };

  it("con más de doce, se ven las doce más frecuentes en el orden del backend", () => {
    const { visibles, ocultas, maximo } = categoriasDeLaTarjeta(muchas, false);
    expect(visibles).toHaveLength(12);
    expect(ocultas).toBe(3);
    expect(visibles[0].valor).toBe("c3");
    expect(maximo).toBe(15);
  });

  it("expandida, se ven todas", () => {
    expect(categoriasDeLaTarjeta(muchas, true).ocultas).toBe(0);
  });
});

describe("filtros", () => {
  it("un clic agrega la categoría y otro la quita; una columna vacía desaparece", () => {
    let f = alternarFiltro({}, "carrera", "Derecho");
    f = alternarFiltro(f, "carrera", "Medicina");
    expect(f).toEqual({ carrera: ["Derecho", "Medicina"] });
    f = alternarFiltro(f, "carrera", "Derecho");
    expect(f).toEqual({ carrera: ["Medicina"] });
    expect(quitarFiltro(f, "carrera", "Medicina")).toEqual({});
  });

  it('el valor vacío es "Sin dato" en el chip', () => {
    expect(chipsDeFiltros({ sede: [""] }, { sede: "Sede" })[0].rotulo).toBe("Sede: Sin dato");
  });

  it("los chips dicen la columna con su nombre humano", () => {
    expect(chipsDeFiltros({ carrera: ["Derecho"] }, { carrera: "Carrera" })).toEqual([
      { columna: "carrera", valor: "Derecho", etiqueta: "Carrera", rotulo: "Carrera: Derecho" },
    ]);
  });

  it("al cambiar las variables de control se sueltan los filtros de columnas que ya no lo son", () => {
    expect(filtrosDeControl({ carrera: ["Derecho"], sede: ["Lima"] }, ["sede"])).toEqual({ sede: ["Lima"] });
  });
});

describe("cruce", () => {
  it("el par pedido sigue si sigue siendo válido; si no, las dos primeras", () => {
    expect(cruceVigente(["a"], null)).toBeNull();
    expect(cruceVigente(["a", "b", "c"], ["c", "a"])).toEqual(["c", "a"]);
    expect(cruceVigente(["a", "b", "c"], ["z", "a"])).toEqual(["a", "b"]);
    expect(cruceVigente(["a", "b"], ["a", "a"])).toEqual(["a", "b"]);
  });

  it("los totales cuadran por fila, por columna y en general", () => {
    expect(totalesDelCruce({ a: "a", b: "b", filas: ["x", "y"], columnas: ["F", "M"], celdas: [[1, 2], [3, 4]] }))
      .toEqual({ porFila: [3, 7], porColumna: [4, 6], total: 10 });
  });
});

describe("resumen", () => {
  it('cuatro tarjetas de la lista; "Respondieron" es avance y vive en Monitoreo (R8)', () => {
    const tarjetas = tarjetasDeResumen({ ...RESUMEN, respondieron: 78, cuenta: normalizarCuenta({ importados: 320, reciben: 300, control: 12 }) });
    expect(tarjetas.map((t) => t.id)).toEqual(["importados", "reciben", "fuera", "enlace"]);
    expect(tarjetas[1].detalle).toBe("93.8 % de 320 importados");
    expect(tarjetas[2]).toMatchObject({ valor: "20", detalle: "6.3 % de 320 importados" });
    expect(tarjetas[3].detalle).toBe("Todavía sin enlaces");
    expect(tarjetasDeResumen({ ...RESUMEN, con_enlace: 312 })[3].tono).toBe("exito");
  });

  it('"A medias" se suma como quinta tarjeta solo cuando ya se leyó quién respondió', () => {
    expect(tarjetasDeResumen(RESUMEN).map((t) => t.id)).not.toContain("a-medias");
    const quinta = tarjetasDeResumen({ ...RESUMEN, respondieron: 40, a_medias: 12 })[4];
    expect(quinta).toMatchObject({ id: "a-medias", titulo: "A medias", valor: "12", detalle: "3.8 % de 312 correos válidos" });
    expect(tarjetasDeResumen({ ...RESUMEN, respondieron: 0, a_medias: 0 })[4].valor).toBe("0");
  });

  it("los millares llevan coma", () => {
    expect(tarjetasDeResumen({ ...RESUMEN, importados: 5000, efectivos: 4890 })[0].valor).toBe("5,000");
  });
});

describe("respuesta de una fila", () => {
  it("distingue sí, no, a medias y sin leer", () => {
    expect(textoDeRespuesta({ respondio: true, a_medias: false })).toBe("Sí");
    expect(textoDeRespuesta({ respondio: false, a_medias: true })).toBe("A medias");
    expect(textoDeRespuesta({ respondio: false, a_medias: false })).toBe("No");
    expect(textoDeRespuesta({ respondio: null, a_medias: false })).toBe("—");
  });
});

describe("lista", () => {
  const columnas = [
    { key: "email", label: "Correo" }, { key: "sede", label: "Sede" },
    { key: "carrera", label: "Carrera" }, { key: "anio", label: "Año" },
  ];

  it("las columnas de control van primero, en su orden; el resto solo si se pide", () => {
    expect(columnasDeLaLista(columnas, ["carrera", "sede"], false).map((c) => c.key)).toEqual(["carrera", "sede"]);
    expect(columnasDeLaLista(columnas, ["carrera"], true).map((c) => c.key)).toEqual(["carrera", "sede", "anio"]);
  });

  it("el rango de la página", () => {
    expect(rangoDePagina(2, 50, 312)).toBe("51–100 de 312");
    expect(rangoDePagina(7, 50, 312)).toBe("301–312 de 312");
    expect(rangoDePagina(1, 50, 0)).toBe("0 de 0");
  });
});

describe("enlace a la encuesta", () => {
  it("pide https y una dirección completa, sin jerga", () => {
    expect(validarEnlace("")).toMatchObject({ ok: false });
    expect(validarEnlace("http://es.surveymonkey.com/r/ABC")).toMatchObject({ ok: false });
    expect(validarEnlace("https://localhost/r")).toMatchObject({ ok: false });
    expect(validarEnlace("  https://es.surveymonkey.com/r/ABC  ")).toEqual({ ok: true, url: "https://es.surveymonkey.com/r/ABC" });
    const motivo = validarEnlace("ftp://x").ok ? "" : (validarEnlace("ftp://x") as { motivo: string }).motivo;
    expect(motivo).not.toMatch(/token|t=|custom|variable/i);
  });

  it("el resultado dice cuántos, cuántos nuevos y cuántos se conservaron", () => {
    expect(textoDelResultado({ generados: 5, conservados: 307, total: 312, campo: "enlace_encuesta", url: "", variable: "t", aviso: null, mapeado: [], plataforma: "surveymonkey", formulario: null, formulario_nombre: null }))
      .toBe('Listo: 312 enlaces (5 nuevos, 307 conservados). Úsalos en el botón del correo con el campo "Enlace a la encuesta".');
    expect(textoDelResultado({ generados: 1, conservados: 0, total: 1, campo: "enlace_encuesta", url: "", variable: "t", aviso: null, mapeado: [], plataforma: "surveymonkey", formulario: null, formulario_nombre: null }))
      .toBe('Listo: 1 enlace (1 nuevo, 0 conservados). Úsalo en el botón del correo con el campo "Enlace a la encuesta".');
  });

  it("con Kobo el enlace es opcional, el formulario no, y el aviso de la variable habla de Kobo", () => {
    expect(validarEnlace("", "kobo")).toEqual({ ok: true, url: "" });
    expect(validarEnlace("", "surveymonkey")).toMatchObject({ ok: false });
    expect(validarFormulario("", "kobo")).toBe("Elige el formulario de Kobo.");
    expect(validarFormulario("aBBf", "kobo")).toBe("");
    expect(validarFormulario("", "surveymonkey")).toBe("");
    expect(validarVariable("1t", "kobo")).toMatchObject({ ok: false, motivo: expect.stringContaining("Kobo") });
  });

  it("la variable va como en SurveyMonkey; vacía vale t", () => {
    expect(validarVariable("")).toEqual({ ok: true, variable: "t" });
    expect(validarVariable("  id ")).toEqual({ ok: true, variable: "id" });
    expect(validarVariable("ref_2")).toEqual({ ok: true, variable: "ref_2" });
    for (const mala of ["1t", "mi variable", "t=", "id&x", "a".repeat(31)]) {
      expect(validarVariable(mala)).toMatchObject({ ok: false });
    }
  });
});

describe("vacíos", () => {
  const perfil = (p: Partial<PerfilDeContactos>): PerfilDeContactos => ({
    cargados: true, base: 312, control: ["carrera"], candidatas: [], variables: [], cruce: null, respuestas_leidas: false, enlace_url: null, enlace_variable: null,
    enlace_plataforma: "surveymonkey", enlace_formulario: null, enlace_formulario_nombre: null, ...p,
  });

  it("cada vacío tiene su causa", () => {
    expect(vacioDelPerfil({ ...RESUMEN, importados: 0, efectivos: 0 }, null, false)).toBe("sin-contactos");
    expect(vacioDelPerfil({ ...RESUMEN, efectivos: 0 }, null, false)).toBe("sin-efectivos");
    expect(vacioDelPerfil(RESUMEN, perfil({ control: [] }), false)).toBe("sin-candidatas");
    expect(vacioDelPerfil(RESUMEN, perfil({ control: [], candidatas: [{ key: "c", label: "C", distintos: 3, tipo: "categorica" }] }), false))
      .toBe("sin-variables");
    expect(vacioDelPerfil(RESUMEN, perfil({ base: 0 }), true)).toBe("sin-base");
    expect(vacioDelPerfil(RESUMEN, perfil({}), false)).toBeNull();
    expect(vacioDelPerfil(RESUMEN, perfil({}), false, false)).toBe("sin-contactos");
    expect(vacioDelPerfil(null, perfil({ cargados: false }), false)).toBe("sin-contactos");
  });
});

describe("QA de Contactos (2026-10-22)", () => {
  it("la tarjeta de una variable filtrada se pide sin su propio filtro (OR dentro, AND entre)", () => {
    const filtros = { sexo: ["F"], carrera: ["Derecho", "Medicina"] };
    expect(filtrosSin(filtros, "sexo")).toEqual({ carrera: ["Derecho", "Medicina"] });
    expect(filtrosSin(filtros, "carrera")).toEqual({ sexo: ["F"] });
  });

  it('en "% por fila" el tinte sigue al porcentaje, no al conteo', () => {
    // Fila grande con 50/50 y fila chica con 10/0: en casos pesa la grande;
    // por fila, la celda de 100% es la más intensa.
    const cruce = { a: "x", b: "y", filas: ["A", "B"], columnas: ["c1", "c2"], celdas: [[500, 500], [10, 0]] };
    const casos = intensidadesDelCruce(cruce, "casos");
    const fila = intensidadesDelCruce(cruce, "fila");
    expect(casos[0][0]).toBe(1);
    expect(casos[1][0]).toBeCloseTo(0.02, 5);
    expect(fila[1][0]).toBe(1);
    expect(fila[0][0]).toBe(0.5);
    expect(fila[1][1]).toBe(0);
  });

  it("la cifra de la lista dice los correos válidos cuando difieren del total", () => {
    expect(cifraDeLaLista(1139, 1135, true)).toBe("1,139 contactos con los filtros (1,135 correos válidos)");
    expect(cifraDeLaLista(312, 312, false)).toBe("312 contactos");
    expect(cifraDeLaLista(50, null, false)).toBe("50 contactos");
  });

  it('"Todas las columnas" no repite la URL cruda del enlace', () => {
    const columnas = [
      { key: "sexo", label: "Sexo" },
      { key: "enlace_encuesta", label: "enlace_encuesta" },
      { key: "url_personal", label: "URL", es_enlace: true },
      { key: "sede", label: "Sede" },
    ];
    expect(columnasDeLaLista(columnas, ["sexo"], true).map((c) => c.key)).toEqual(["sexo", "sede"]);
    expect(columnasDeLaLista(columnas, ["url_personal"], false)).toEqual([]);
  });
});

describe("faceta vigente", () => {
  it("solo se usa si su columna filtra y se leyó con los filtros de las demás tal como están", () => {
    const faceta = { clave: JSON.stringify({ carrera: ["Derecho"] }) };
    const facetas = { sexo: faceta };
    expect(facetaVigente(facetas, { sexo: ["F"], carrera: ["Derecho"] }, "sexo")).toBe(faceta);
    expect(facetaVigente(facetas, { sexo: ["F", "M"], carrera: ["Derecho"] }, "sexo")).toBe(faceta);
    expect(facetaVigente(facetas, { sexo: ["F"], carrera: ["Medicina"] }, "sexo")).toBeNull();
    expect(facetaVigente(facetas, { carrera: ["Derecho"] }, "sexo")).toBeNull();
  });
});

describe("prellenado del enlace guardado", () => {
  const vacio = {
    url: "", variable: "t", tocado: false, variableTocada: false,
    plataforma: "surveymonkey", formulario: "", perfil: "", plataformaTocada: false,
    generando: false, resultado: null, error: "", errorEn: null,
  } as const;
  const guardado = { enlace_url: "https://es.surveymonkey.com/r/ABC", enlace_variable: "id" };

  it("trae el enlace y la variable de la campaña", () => {
    expect(prellenarEnlace({ ...vacio }, guardado)).toEqual({ enlace: { ...vacio, url: guardado.enlace_url, variable: "id" } });
  });

  it("pegar el enlace antes de que cargue la lista no deja la variable en t", () => {
    const pegado = { ...vacio, url: "https://es.surveymonkey.com/r/OTRO", tocado: true };
    expect(prellenarEnlace(pegado, guardado)).toEqual({ enlace: { ...pegado, variable: "id" } });
  });

  it("lo que el usuario escribió en la variable no se pisa; sin nada guardado, no cambia nada", () => {
    const escrita = { ...vacio, variable: "ref", variableTocada: true };
    expect(prellenarEnlace(escrita, guardado)).toEqual({ enlace: { ...escrita, url: guardado.enlace_url } });
    expect(prellenarEnlace({ ...vacio }, { enlace_url: null, enlace_variable: null })).toEqual({});
  });

  it("con Kobo trae la plataforma y el formulario, salvo que el usuario ya haya elegido", () => {
    const kobo = { enlace_url: "https://ee-eu.kobotoolbox.org/single/x", enlace_variable: "t",
      enlace_plataforma: "kobo" as const, enlace_formulario: "aBBf", enlace_formulario_nombre: "Egresados" };
    expect(prellenarEnlace({ ...vacio }, kobo)).toEqual({
      enlace: { ...vacio, url: kobo.enlace_url, plataforma: "kobo", formulario: "aBBf" },
    });
    const elegido = { ...vacio, plataforma: "surveymonkey" as const, plataformaTocada: true };
    expect(prellenarEnlace(elegido, kobo)).toEqual({ enlace: { ...elegido, url: kobo.enlace_url } });
  });
});

describe("plataforma del enlace en el store (ADR 0150)", () => {
  it("pasar a Kobo sin haber escrito la variable vuelve a t; escrita, se respeta", async () => {
    const { useContactosStore } = await import("./store");
    const st = useContactosStore.getState();
    useContactosStore.setState({ enlace: { ...st.enlace, variable: "id", variableTocada: false, plataforma: "surveymonkey" } });
    useContactosStore.getState().setPlataformaDelEnlace("kobo");
    expect(useContactosStore.getState().enlace).toMatchObject({ plataforma: "kobo", variable: "t", plataformaTocada: true });
    useContactosStore.setState({ enlace: { ...useContactosStore.getState().enlace, variable: "ref", variableTocada: true, plataforma: "surveymonkey" } });
    useContactosStore.getState().setPlataformaDelEnlace("kobo");
    expect(useContactosStore.getState().enlace.variable).toBe("ref");
    useContactosStore.getState().setFormularioDelEnlace("aBBf", "pulsoeu");
    expect(useContactosStore.getState().enlace).toMatchObject({ formulario: "aBBf", perfil: "pulsoeu" });
  });
});

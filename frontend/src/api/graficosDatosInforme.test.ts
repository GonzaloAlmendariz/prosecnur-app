// @vitest-environment happy-dom
// Mata: un payload vacío o parcial que tumba el diálogo, un escalar de R (auto_unbox) leído como lista vacía, una
// edición sin filtro ofrecida como si filtrara, y un `edicion` que viaja vacío en el export del informe completo.
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiGraficosPpt, apiGraficosWord } from "./graficos";
import {
  guardarDatosInforme,
  normalizeDatosInforme,
  normalizeDatosInformeGuardado,
  normalizeDatosInformeRespuesta,
} from "./graficosDatosInforme";

describe("normalizeDatosInformeRespuesta", () => {
  it("vacío o basura: sin informe y sin variables", () => {
    expect(normalizeDatosInformeRespuesta(undefined)).toEqual({ informe: null, variables: [], preguntas: [] });
    expect(normalizeDatosInformeRespuesta({ ok: true, informe: null, variables: "x" })).toEqual({ informe: null, variables: [], preguntas: [] });
    expect(normalizeDatosInformeRespuesta({ informe: [], variables: [] }).informe).toBeNull();
  });

  it("la forma real del backend, con escalares de R sin caja", () => {
    const r = normalizeDatosInformeRespuesta({
      ok: true,
      informe: {
        publicos: { origen: "variable", variable: "carrera", base: "estudiantes" },
        medicion_anterior: { rotulo: "2024", cifras: { p1: 52, p2: [61.5], p3: "x" } },
        ediciones: [
          { id: "ing-civil", rotulo: "Ingeniería civil", filtro: { carrera: "3" } },
          { id: "derecho", rotulo: "Derecho", filtro: { carrera: ["5", "6", "5"] } },
        ],
      },
      variables: [
        { base: "estudiantes", variable: "carrera", rotulo: "Carrera", categorias: [{ codigo: "3", rotulo: "Ingeniería civil" }, { codigo: 5, rotulo: "Derecho" }] },
        { base: ["estudiantes"], variable: ["sexo"], rotulo: "", categorias: ["1", "2", "1"] },
      ],
    });
    expect(r.informe).toEqual({
      publicos: { origen: "variable", variable: "carrera", base: "estudiantes" },
      medicion_anterior: { rotulo: "2024", cifras: { p1: 52, p2: 61.5 } },
      ediciones: [
        { id: "ing-civil", rotulo: "Ingeniería civil", filtro: { carrera: ["3"] } },
        { id: "derecho", rotulo: "Derecho", filtro: { carrera: ["5", "6"] } },
      ],
    });
    expect(r.variables).toEqual([
      { base: "estudiantes", variable: "carrera", rotulo: "Carrera", categorias: [{ codigo: "3", rotulo: "Ingeniería civil" }, { codigo: "5", rotulo: "Derecho" }] },
      { base: "estudiantes", variable: "sexo", rotulo: "sexo", categorias: [{ codigo: "1", rotulo: "1" }, { codigo: "2", rotulo: "2" }] },
    ]);
  });

  it("descarta lo que no se puede usar: edición sin filtro, sin id, repetida; públicos por bases; variable sin nombre", () => {
    const informe = normalizeDatosInforme({
      publicos: { origen: "bases" },
      medicion_anterior: { rotulo: "2024", cifras: {} },
      ediciones: [
        { id: "a", rotulo: "A", filtro: {} },
        { id: "", rotulo: "B", filtro: { carrera: "1" } },
        { id: "c", rotulo: "C", filtro: { carrera: [] } },
        { id: "d", rotulo: "D", filtro: { carrera: "1" } },
        { id: "d", rotulo: "D bis", filtro: { carrera: "2" } },
      ],
    });
    expect(informe).toEqual({ ediciones: [{ id: "d", rotulo: "D", filtro: { carrera: ["1"] } }] });
    expect(normalizeDatosInformeRespuesta({ variables: [{ base: "b", categorias: [] }] }).variables).toEqual([]);
    // Preguntas de la medición anterior: una por nombre, con sus bases (un escalar de R llega sin arreglo).
    expect(normalizeDatosInformeRespuesta({ preguntas: [{ variable: "p1", rotulo: "Reglamentos", bases: "est" }, { variable: "p1", bases: ["doc"] }, { rotulo: "sin nombre" }] }).preguntas)
      .toEqual([{ variable: "p1", rotulo: "Reglamentos", bases: ["est"] }]);
  });

  it("la respuesta del POST: informe y fecha, o nulos", () => {
    expect(normalizeDatosInformeGuardado({ ok: true, informe: null, saved_at: "2026-12-20T10:00:00Z" }))
      .toEqual({ informe: null, saved_at: "2026-12-20T10:00:00Z" });
    expect(normalizeDatosInformeGuardado(null)).toEqual({ informe: null, saved_at: null });
  });
});

describe("endpoints", () => {
  afterEach(() => vi.unstubAllGlobals());

  function capturar() {
    const cuerpos: unknown[] = [];
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      urls.push(String(input));
      cuerpos.push(JSON.parse(String(init?.body ?? "null")));
      return new Response(JSON.stringify({ ok: true, job_id: "j1", informe: null, saved_at: "t" }), { status: 200, headers: { "Content-Type": "application/json" } });
    }));
    return { cuerpos, urls };
  }

  it("el export del informe completo no lleva `edicion`; el de una edición, sí", async () => {
    const { cuerpos, urls } = capturar();
    const plan = { slides: [] } as never;
    await apiGraficosPpt(plan, {}, {}, {});
    await apiGraficosPpt(plan, {}, {}, {}, "ing-civil");
    await apiGraficosWord(plan, {}, {}, {}, "derecho");
    await apiGraficosWord(plan, {}, {}, {}, "");
    expect(urls.map((u) => u.replace(/^.*\/api/, "/api"))).toEqual(["/api/graficos/ppt", "/api/graficos/ppt", "/api/graficos/word", "/api/graficos/word"]);
    expect(cuerpos.map((c) => Object.keys(c as object).includes("edicion"))).toEqual([false, true, true, false]);
    expect((cuerpos[1] as { edicion: string }).edicion).toBe("ing-civil");
    expect((cuerpos[2] as { edicion: string }).edicion).toBe("derecho");
  });

  it("guardar envía `{ informe }`, también null para borrar", async () => {
    const { cuerpos, urls } = capturar();
    await guardarDatosInforme(null);
    await guardarDatosInforme({ ediciones: [{ id: "a", rotulo: "A", filtro: { carrera: ["1"] } }] });
    expect(urls.every((u) => u.endsWith("/api/graficos/datos-informe"))).toBe(true);
    expect(cuerpos).toEqual([{ informe: null }, { informe: { ediciones: [{ id: "a", rotulo: "A", filtro: { carrera: ["1"] } }] } }]);
  });
});

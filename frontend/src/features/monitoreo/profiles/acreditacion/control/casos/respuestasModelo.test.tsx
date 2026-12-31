import { MemoryRouter } from "react-router-dom";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { MonitoreoInternalQueries, MonitoreoInternalQueryCase } from "../../../../../../api/client";
import { conteoDeFaceta, embudoDeRespuestas, enlacesDeRespuestas, filtrarRespuestas, respuestasDe, rotuloDeEncuesta } from "./respuestasModelo";
import { Respuestas } from "./Respuestas";

function caso(id: string, estado: string, advancement: string, fecha: string, channel = "Correo"): MonitoreoInternalQueryCase {
  return { response_id: id, platform_state: estado, advancement, date: fecha, channel, actor: "Egresados", base_result: "Cruzó", source_label: "SurveyMonkey · Egresados" } as unknown as MonitoreoInternalQueryCase;
}

const CASOS = [
  caso("1", "Completa", "effective", "2026-06-10"),
  caso("2", "Parcial", "partial", "2026-06-12", "Telefónico"),
  caso("3", "Rechazo", "refusal", "2026-06-11"),
  caso("", "", "pending", ""),
];

describe("Control › Respuestas", () => {
  const respuestas = respuestasDe(CASOS);

  it("deja fuera a quien no respondió y ordena por la más reciente", () => {
    expect(respuestas.map((r) => r.id)).toEqual(["2", "3", "1"]);
    expect(respuestas.filter((r) => r.cuenta).map((r) => r.id)).toEqual(["1"]);
  });

  it("las facetas cuentan con las demás aplicadas", () => {
    expect(conteoDeFaceta(respuestas, "canal", { cuenta: "No cuenta" })).toEqual([{ valor: "Correo", casos: 1 }, { valor: "Telefónico", casos: 1 }]);
    expect(filtrarRespuestas(respuestas, { estado: "Completa" }).map((r) => r.id)).toEqual(["1"]);
  });

  it("la vista no muestra claves crudas", () => {
    const consultas = { schema: "t", cases: CASOS, issues: [], pending_exit: [], totals: { actor: [], date: [], channel: [], source: [], collector: [] }, flow: { nodes: [], links: [] } } as unknown as MonitoreoInternalQueries;
    const html = renderToStaticMarkup(<MemoryRouter><Respuestas consultas={consultas} /></MemoryRouter>);
    expect(html).toContain("cuentan en el avance");
    expect(html).not.toMatch(/>[a-z0-9]+([_-][a-z0-9]+)+</);
  });
});

describe("embudo de respuestas", () => {
  const r = (cruce: string, cuenta: boolean) => ({ clave: cruce, id: "", recibida: "", publico: "", canal: "", encuesta: "", estado: "", cruce, cuenta });
  it("cuenta recibidas → cruzan → efectivas y separa lo que no llega", () => {
    const embudo = embudoDeRespuestas([
      r("Cruzó por código personal", true), r("Cruzó por código personal", true), r("Cruzó por código personal", false),
      r("Cruzó por correo", true), r("Sin llave", false), r("Sin cruce", false), r("Sin base", false),
    ]);
    expect(embudo).toEqual({ recibidas: 7, cruzan: 4, efectivas: 3, sinLlave: 1, sinCruce: 2, noCuentan: 1 });
  });
  it('una que "cuenta" sin cruzar no es efectiva', () => {
    expect(embudoDeRespuestas([r("Sin llave", true)]).efectivas).toBe(0);
  });
});

describe("el rótulo de la encuesta no usa punto medio", () => {
  it("separa con coma lo que el motor une con punto medio", () => {
    expect(rotuloDeEncuesta("SurveyMonkey · Estudiantes · Web")).toBe("SurveyMonkey, Estudiantes, Web");
    expect(respuestasDe(CASOS)[0]?.encuesta).toBe("SurveyMonkey, Egresados");
    expect(rotuloDeEncuesta(null)).toBe("");
  });
});

describe("diagrama de Control › Cruce", () => {
  it("cuenta las mismas respuestas que el embudo de Avance", () => {
    const casos = [
      ...CASOS,
      { ...caso("4", "Completa", "excluded", "2026-06-13", "Ficha QR"), base_result: "Sin llave", decision: "Excluido del avance" },
    ] as unknown as MonitoreoInternalQueryCase[];
    const enlaces = enlacesDeRespuestas(casos);
    const deOrigen = enlaces.filter((e) => e.source === "En base" || e.source === "Fuera de base");
    const embudo = embudoDeRespuestas(respuestasDe(casos));
    expect(deOrigen.reduce((suma, e) => suma + e.value, 0)).toBe(embudo.recibidas);
    expect(deOrigen.filter((e) => e.source === "En base").reduce((suma, e) => suma + e.value, 0)).toBe(embudo.cruzan);
    expect(enlaces).toContainEqual({ source: "Fuera de base", target: "Ficha QR", value: 1 });
    const incluidas = enlaces.filter((e) => e.target === "Incluido en avance").reduce((suma, e) => suma + e.value, 0);
    expect(incluidas).toBe(embudo.efectivas);
  });
});

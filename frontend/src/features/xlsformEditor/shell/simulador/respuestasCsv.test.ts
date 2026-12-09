import { describe, expect, test } from "vitest";
import { columnasDePrueba, respuestasDePruebaCsv } from "./respuestasCsv";

const q = (name: string, base: string, kind = "question") => ({ name, kind, typeInfo: { base } });

describe("respuestas de prueba en CSV", () => {
  test("una columna por pregunta y cálculo, en orden, con la múltiple separada por espacio", () => {
    const outline = [q("zona", "select_one"), q("nota", "note", "note"), q("servicios", "select_multiple"), q("total", "", "calculate"), q("vacia", "text")];
    const csv = respuestasDePruebaCsv(outline, { zona: "urbano", servicios: ["agua", "luz"], total: "2" });
    expect(csv).toBe("﻿zona,servicios,total,vacia\r\nurbano,agua luz,2,\r\n");
  });

  test("las vueltas de una repetición van en columnas numeradas y en orden", () => {
    const outline = [q("edad", "integer")];
    const columnas = columnasDePrueba(outline, { edad: "30", "edad#2": "8", "edad#1": "30", "edad#1.2": "4" });
    expect(columnas.map((c) => c.columna)).toEqual(["edad_1", "edad_1_2", "edad_2"]);
  });

  test("escapa comas y comillas", () => {
    const csv = respuestasDePruebaCsv([q("obs", "text")], { obs: 'Dijo "sí", luego no' });
    expect(csv).toContain('"Dijo ""sí"", luego no"');
  });
});

describe("botón de descarga al finalizar", async () => {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { createElement } = await import("react");
  const { PruebaFinalizada } = await import("./FinalizarPrueba");
  const props = { respondidas: 3, onVolver: () => {}, onReiniciar: () => {} };

  test("aparece solo si hay con qué descargar", () => {
    expect(renderToStaticMarkup(createElement(PruebaFinalizada, { ...props, onDescargar: () => {} }))).toContain("Descargar respuestas (CSV)");
    expect(renderToStaticMarkup(createElement(PruebaFinalizada, props))).not.toContain("Descargar respuestas");
  });
});

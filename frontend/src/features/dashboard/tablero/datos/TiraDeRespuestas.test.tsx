import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { Resultado, VariableDeFuente } from "../modelo/tipos";
import { TiraDeRespuestas } from "./TiraDeRespuestas";

const multiple: VariableDeFuente = {
  variable: "canales", etiqueta: "¿Por qué canales conoce la misión?", tipo: "multiple", sirve_como_corte: false, categorias: [], seccion: null,
  seccion_raiz: null, lista: null, ordinal: null, contexto: null, bateria: 1,
  opciones: [{ codigo: "a", etiqueta: "Web" }, { codigo: "b", etiqueta: "Afiches" }, { codigo: "c", etiqueta: "Docentes" }],
};

const celda = (codigo: string, etiqueta: string, valor: number) => ({
  codigo, etiqueta, segmento_codigo: null, segmento_etiqueta: null, valor, n: null, denominador: null, estado: "publicable" as const, estado_crudo: null, valor_total: null, diferencia: null,
});

describe("respuestas de una pregunta de varias opciones", () => {
  it("dibuja una columna por opción, de la más a la menos elegida, y no solo cuántas opciones tiene", () => {
    const resultado = { base: 600, celdas: [celda("a", "Web", 0.2), celda("b", "Afiches", 0.6), celda("c", "Docentes", 0.4)] } as unknown as Resultado;
    const html = renderToStaticMarkup(<TiraDeRespuestas pregunta={multiple} estado="listo" resultado={resultado} suprimir={5} />);
    expect(html).toContain("tablero-datos-tira-columnas");
    expect(html.match(/<i /g)).toHaveLength(3);
    expect(html.indexOf("Afiches")).toBeLessThan(html.indexOf("Docentes"));
    expect(html).toContain("3 opciones");
  });

  it("sin cifras todavía dice cuántas opciones tiene", () => {
    const html = renderToStaticMarkup(<TiraDeRespuestas pregunta={multiple} estado="cargando" resultado={null} suprimir={5} />);
    expect(html).not.toContain("tablero-datos-tira-columnas");
    expect(html).toContain("3 opciones");
  });
});

// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { normalizarCambiosDeCodigos } from "../../../api/codificacionCambios";
import type { MarcasDeBaseActiva } from "../../procesamiento/banda/fasesDeBaseActivaModel";
import { CodigosSinAplicarEnBanda } from "../../procesamiento/banda/CodigosSinAplicarEnBanda";
import { filasCambiadas, rotuloDeCambiadas } from "./codigosCambiados";

const CRUDO = {
  aplicados_en: "2026-12-09T13:11:02Z",
  preguntas: [{
    parent: "edad", parent_label: "Edad", numerica: true,
    codigos: [
      { codigo: "1", etiqueta: "18 a 24 años", etiqueta_en_la_base: "18 a 29 años", en_la_base: 83, en_codificar: 49 },
      { codigo: "2", etiqueta: "30 a 44 años", etiqueta_en_la_base: "30 a 44 años", en_la_base: 160, en_codificar: 160 },
    ],
    sin_codigo_en_la_base: 0, sin_codigo_en_codificar: 34,
  }],
};

describe("códigos cambiados después de aplicar", () => {
  it("cada código lleva sus dos cifras y las respuestas sin rango cierran la tabla", () => {
    const { preguntas, aplicadosEn } = normalizarCambiosDeCodigos(CRUDO);
    expect(aplicadosEn).toBe("2026-12-09T13:11:02Z");
    const filas = filasCambiadas(preguntas[0]);
    expect(filas.map((f) => [f.categoria, f.enLaBase, f.enCodificar, f.cambio])).toEqual([
      ["18 a 24 años", "83", "49", true], ["30 a 44 años", "160", "160", false], ["Sin rango", "0", "34", true],
    ]);
    expect(filas[0].antes).toBe("18 a 29 años");
    expect(filas[1].antes).toBe("");
  });

  it("un motor anterior o una base sin aplicar no declara cambios", () => {
    expect(normalizarCambiosDeCodigos(undefined).preguntas).toEqual([]);
    expect(normalizarCambiosDeCodigos({ aplicados_en: {}, preguntas: [] })).toEqual({ aplicadosEn: null, preguntas: [] });
    expect(rotuloDeCambiadas(1)).toBe("1 pregunta cambió");
    expect(rotuloDeCambiadas(3)).toBe("3 preguntas cambiaron");
  });

  it("la banda lo dice en Analítica y en Gráficos, y no en las demás secciones", async () => {
    const marca = { hecha: false, desactualizada: true, causa: "1 pregunta cambió después de aplicar.", motivo: "codigos_cambiaron" };
    const marcas = { base: "b", porSeccion: { codificacion: marca } } as unknown as MarcasDeBaseActiva;
    const textoEn = async (ruta: string, m: MarcasDeBaseActiva) => {
      const caja = document.createElement("div");
      const raiz = createRoot(caja);
      await act(async () => { raiz.render(<MemoryRouter initialEntries={[ruta]}><CodigosSinAplicarEnBanda marcas={m} /></MemoryRouter>); });
      const texto = caja.textContent;
      await act(async () => raiz.unmount());
      return texto;
    };
    expect(await textoEn("/analitica", marcas)).toBe("1 pregunta cambió");
    expect(await textoEn("/graficos/laminas", marcas)).toBe("1 pregunta cambió");
    expect(await textoEn("/carga", marcas)).toBe("");
    const porBase = { base: "b", porSeccion: { codificacion: { ...marca, motivo: "base_cambio" } } } as unknown as MarcasDeBaseActiva;
    expect(await textoEn("/analitica", porBase)).toBe("");
  });
});

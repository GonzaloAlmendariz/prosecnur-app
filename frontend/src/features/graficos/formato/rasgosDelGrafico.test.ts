// Hallazgo 9 de la revisión: el recuadro "Formato X" del inspector describe el gráfico de ESA lámina. En una de barras
// agrupadas con ACNUR decía "Columnas" (el rasgo de las categóricas) y se leía como que ese gráfico sale en columnas.
import { describe, expect, it } from "vitest";
import { aparienciaDeFormato, formatoPulso, rasgosDeFormato } from "./modeloFormato";

const acnur = aparienciaDeFormato({ id: "acnur_kobo_cruncher_plus", origen: "app", plantilla: "acnur_16_9" });
const textos = (g: string | null, f = acnur) => rasgosDeFormato(f, "617", g).map((r) => r.texto);

describe("rasgos del gráfico de la lámina", () => {
  it("barras agrupadas: barras horizontales, decimales, base y referencia; nunca columnas", () => {
    expect(textos("p_barras_agrupadas")).toEqual(["Barras horizontales", "Un decimal", "617 respuestas de la muestra total (100%)", "Guías de 0 a 100"]);
    expect(textos("p_barras_agrupadas", formatoPulso())).toEqual(["Barras horizontales", "Sin decimales", "Base: 617", "Barra de fondo"]);
  });

  it("categóricas: columnas o barras según el formato", () => {
    expect(textos("p_barras_categoricas")[0]).toBe("Columnas");
    expect(textos("p_barras_categoricas", formatoPulso())[0]).toBe("Barras horizontales");
  });

  it("torta o dona según el formato; el tipo Dona siempre es dona", () => {
    expect(textos("p_pie")[0]).toBe("Dona");
    expect(textos("p_pie", formatoPulso())[0]).toBe("Pie");
    expect(textos("p_donut", formatoPulso())[0]).toBe("Dona");
    expect(textos("p_pie")).toHaveLength(3);
  });

  it("un tipo sin rasgo propio sólo lleva los comunes: decimales y base", () => {
    expect(textos("p_radar")).toEqual(["Un decimal", "617 respuestas de la muestra total (100%)"]);
    expect(textos("p_barras_apiladas")).toEqual(["Un decimal", "617 respuestas de la muestra total (100%)"]);
  });

  it("con decimales propios, los del formato no se nombran", () => {
    expect(rasgosDeFormato(acnur, "617", "p_barras_agrupadas", true).map((r) => r.clave)).toEqual(["forma", "base", "referencia"]);
  });
});

/**
 * R2 (16 nov 2026): en Ritmo del campo las barras del día se escalaban contra su propio máximo y el único eje rotulado
 * era el acumulado (0 a 800). El día de 68 se leía como ~360. Aquí la barra tiene que medir lo que dice el eje que
 * tiene al lado.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { DiaDelRitmo, ModeloResumen } from "./resumenModel";
import { ALTO_POR_DIA, RitmoDelCampo } from "./RitmoDelCampo";
import { altoEnEscala, geometriaDelRitmo } from "./ritmoDelCampoModelo";

const DIARIO = [59, 60, 61, 62, 63, 64, 61, 68];

function modeloCon(diario: readonly number[], meta: number, cabecera: ModeloResumen["cabecera"] = null): ModeloResumen {
  let acumulado = 0;
  const ritmo: DiaDelRitmo[] = diario.map((cuentan, indice) => {
    acumulado += cuentan;
    const dia = String(indice + 1).padStart(2, "0");
    return { fecha: `2026-11-${dia}`, rotulo: `${dia}/11`, cuentan, observacion: 5, acumulado };
  });
  return { ritmo, meta, cuentan: acumulado, cabecera } as unknown as ModeloResumen;
}

/** Las marcas de un eje HTML del gráfico, en el orden en que salen. */
function marcasDelEje(html: string, clase: string): number[] {
  const bloque = new RegExp(`<span class="mon-res-eje-y ${clase}"[^>]*>(.*?)</span>`).exec(html)?.[1] ?? "";
  return [...bloque.matchAll(/<b[^>]*>([\d,]+)<\/b>/g)].map((m) => Number(m[1].replace(/,/g, "")));
}

describe("Ritmo del campo: cada serie contra su eje", () => {
  const modelo = modeloCon(DIARIO, 800);
  const geometria = geometriaDelRitmo(modelo);

  it("el acumulado va contra la meta y las de cada día contra su propio eje", () => {
    expect(geometria.acumulado.tope).toBe(800);
    expect(geometria.porDia.tope).toBe(80);
    expect(geometria.porDia.marcas).toEqual([0, 20, 40, 60, 80]);
  });

  it("la barra del mejor día mide lo que dice el eje por día que se muestra", () => {
    const html = renderToStaticMarkup(<RitmoDelCampo modelo={modelo} />);
    const eje = marcasDelEje(html, "is-dia");
    expect(eje).toEqual([0, 40, 80]);
    const barra = /<rect class="mon-res-barra" data-cuentan="68"[^>]*height="([\d.]+)"/.exec(html);
    expect(barra).not.toBeNull();
    const util = ALTO_POR_DIA - 6;
    const tope = Math.max(...eje);
    expect(Number(barra?.[1])).toBeCloseTo((68 / tope) * util, 3);
    // El acumulado tiene su eje propio, rotulado hasta la meta.
    expect(Math.max(...marcasDelEje(html, "is-acumulado"))).toBe(800);
    expect(html).toContain("Efectivas por día");
    expect(html).toContain("Acumulado para la meta");
  });

  it("el promedio dice cuántos días faltan a ese ritmo, y no lo dice si la meta va por celdas", () => {
    expect(Math.round(geometria.promedio ?? 0)).toBe(62);
    expect(geometria.diasAlPromedio).toBe(Math.ceil((800 - 498) / (498 / 8)));
    expect(geometriaDelRitmo(modeloCon(DIARIO, 400)).diasAlPromedio).toBeNull();
    const conCuotas = modeloCon(DIARIO, 800, { meta: 800 } as unknown as ModeloResumen["cabecera"]);
    expect(geometriaDelRitmo(conCuotas).diasAlPromedio).toBeNull();
  });

  it("un valor sobre el tope no se sale del panel", () => {
    expect(altoEnEscala(120, geometria.porDia, 58)).toBe(58);
    expect(altoEnEscala(0, geometria.porDia, 58)).toBe(0);
  });
});

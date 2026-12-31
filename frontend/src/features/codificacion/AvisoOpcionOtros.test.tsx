import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { leerAvisoOtro } from "../../api/codificacionAvisoOtro";
import type { PlanPregunta } from "../../api/dashboard";
import { AvisoOpcionOtros, AvisosOpcionOtrosEnAplicar } from "./AvisoOpcionOtros";

const corregido = { tipo: "corregido", antes: "Verduras, frutas, entre otros", ahora: "Otro, especifique" };
const pregunta = (parent: string, aviso_otro?: unknown) => ({ parent, aviso_otro }) as PlanPregunta;

describe('aviso de la opción "Otros"', () => {
  it("lee el aviso del motor y descarta lo que no lo es", () => {
    expect(leerAvisoOtro(corregido)).toEqual(corregido);
    expect(leerAvisoOtro({ tipo: ["por_revisar"], antes: ["No sabe"], ahora: ["No sabe"] }))
      .toEqual({ tipo: "por_revisar", antes: "No sabe", ahora: "No sabe" });
    for (const nada of [null, undefined, {}, [], "x", { tipo: "otra" }]) expect(leerAvisoOtro(nada)).toBeNull();
  });

  it("dice de qué opción a cuál pasó y que hay que volver a aplicar, con su confirmación", () => {
    const html = renderToStaticMarkup(<AvisoOpcionOtros aviso={leerAvisoOtro(corregido)!} ocupada={false} onConfirmar={vi.fn()} />);
    expect(html).toContain("Verduras, frutas, entre otros");
    expect(html).toContain("Otro, especifique");
    expect(html).toContain("vuelve a aplicarla");
    expect(html).toContain("Confirmar opción");
  });

  it("en Aplicar sale solo en las preguntas que lo traen", () => {
    expect(renderToStaticMarkup(<AvisosOpcionOtrosEnAplicar preguntas={[pregunta("p1"), pregunta("p2", {})]} />)).toBe("");
    const html = renderToStaticMarkup(<AvisosOpcionOtrosEnAplicar preguntas={[pregunta("p1"), pregunta("compra", corregido)]} />);
    expect(html).toContain("compra: opción");
    expect(html).not.toContain("p1");
  });
});

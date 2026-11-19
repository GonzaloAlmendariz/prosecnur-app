import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BarraTasa } from "../PrimitivasGrafico";

describe("BarraTasa dibuja con transform", () => {
  it("entrega la proporción como --p y no como width", () => {
    const html = renderToStaticMarkup(<BarraTasa label="Asistencia" valor={0.4} tono="asistencia" />);
    expect(html).toContain("--p:0.4");
    expect(html).not.toMatch(/style="width:/);
  });

  it("un valor sin dato dibuja la barra vacía, no llena", () => {
    const html = renderToStaticMarkup(<BarraTasa label="Asistencia" valor={null} tono="asistencia" />);
    expect(html).toContain("--p:0");
  });

  it("con intervalo conserva el tramo cierto por ancho y la barra por escala", () => {
    const html = renderToStaticMarkup(<BarraTasa label="Asistencia" valor={0.8} cotaInferior={0.5} tono="asistencia" />);
    expect(html).toContain("--p:0.8");
    expect(html).toContain("cmv2-graf-tasa-cierto");
  });
});

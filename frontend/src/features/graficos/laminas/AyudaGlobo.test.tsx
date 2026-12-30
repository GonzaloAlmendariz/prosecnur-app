// El globo de ayuda se abre fijo a la ventana: la cabecera del panel recorta lo que se le sale.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { lugarDelGlobo, NombreConAyuda } from "./AyudaGlobo";

describe("el globo de ayuda", () => {
  it("no sale por la derecha ni por abajo de la ventana", () => {
    expect(lugarDelGlobo({ left: 1270, top: 110, bottom: 130 }, 170, 1440, 1000)).toEqual({ position: "fixed", left: 1172, top: 136 });
    expect(lugarDelGlobo({ left: 40, top: 560, bottom: 580 }, 170, 1024, 600)).toEqual({ position: "fixed", left: 32, top: 384 });
  });
  it("el signo baja con la última palabra del nombre", () => {
    expect(renderToStaticMarkup(<NombreConAyuda nombre="Diferencias con el total" rotulo="x" detalle="y" />)).toMatch(/^Diferencias con el <span class="pulso-f6-ayuda-ultima">total<span/);
    expect(renderToStaticMarkup(<NombreConAyuda nombre="Barras" rotulo="x" detalle="" />)).toBe("Barras");
  });
});

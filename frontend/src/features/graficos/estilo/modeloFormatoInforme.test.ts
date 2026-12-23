import { describe, expect, it } from "vitest";
import { colorTopTwoBoxDelInforme, conFormatoInforme, formatoInformeModificado, leerFormatoInforme, presetsConFormatoInforme, sinFormatoInforme } from "./modeloFormatoInforme";

describe("formato del informe en el estilo del cliente", () => {
  it("lee solo las claves conocidas y acepta escalares de largo 1", () => {
    expect(leerFormatoInforme({ formato_informe: { pie_linea: ["si"], otra: "x", seccion_color: "" } })).toEqual({ pie_linea: "si" });
    expect(leerFormatoInforme({})).toEqual({});
  });
  it("fija y quita claves; sin ninguna el bloque no se guarda", () => {
    const a = conFormatoInforme({ letra: { paso: "estandar" } }, "seccion_estilo", "banda");
    expect(a.formato_informe).toEqual({ seccion_estilo: "banda" });
    expect(formatoInformeModificado(a)).toBe(true);
    const b = conFormatoInforme(a, "seccion_estilo", undefined);
    expect("formato_informe" in b).toBe(false);
    expect(b.letra).toEqual({ paso: "estandar" });
    expect(sinFormatoInforme(a)).toEqual({ letra: { paso: "estandar" } });
  });
});

describe("color del Top Two Box del informe", () => {
  it("sin elegir es el verde del estándar; elegido, viaja a presets.base y no cuenta como cambio de la portada", () => {
    expect(colorTopTwoBoxDelInforme({})).toBe("#70AD47");
    const e = conFormatoInforme({}, "color_top_two_box", "#CA5651");
    expect(colorTopTwoBoxDelInforme(e)).toBe("#CA5651");
    expect(presetsConFormatoInforme({ base: {} }, e).base).toEqual({ color_top_two_box: "#CA5651" });
    expect(formatoInformeModificado(e)).toBe(false);
  });
  it("restablecer la portada lo conserva", () => {
    const e = conFormatoInforme(conFormatoInforme({}, "color_top_two_box", "#CA5651"), "portada_fondo", "#FFFFFF");
    expect(sinFormatoInforme(e).formato_informe).toEqual({ color_top_two_box: "#CA5651" });
  });
});

describe("presetsConFormatoInforme", () => {
  it("lleva el formato elegido a presets.base para que el formato guardado lo reproduzca", () => {
    const e = { formato_informe: { portada_fondo: "#081F5C", seccion_estilo: "banda" } };
    const p = presetsConFormatoInforme({ base: { fuente: "Arial" }, barras: { x: 1 } }, e);
    expect(p.base).toEqual({ fuente: "Arial", portada_fondo: "#081F5C", seccion_estilo: "banda" });
    expect(p.barras).toEqual({ x: 1 });
  });
  it("una clave que los presets ya traen manda, como en el motor", () => {
    const e = { formato_informe: { portada_fondo: "#081F5C" } };
    expect(presetsConFormatoInforme({ base: { args: { portada_fondo: "#FFFFFF" } } }, e).base).toEqual({ args: { portada_fondo: "#FFFFFF" } });
  });
  it("sin formato elegido devuelve los mismos presets", () => {
    const presets = { base: {} };
    expect(presetsConFormatoInforme(presets, {})).toBe(presets);
  });
});

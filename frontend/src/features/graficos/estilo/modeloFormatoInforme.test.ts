import { describe, expect, it } from "vitest";
import { conFormatoInforme, formatoInformeModificado, leerFormatoInforme, sinFormatoInforme } from "./modeloFormatoInforme";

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

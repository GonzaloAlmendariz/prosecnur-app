import { describe, expect, it } from "vitest";
import { COMBINACIONES, combinacionVigente, conCombinacion } from "./modeloCombinaciones";
import { leerFormatoInforme } from "./modeloFormatoInforme";

const por = (id: string) => COMBINACIONES.find((c) => c.id === id)!;

describe("combinaciones de color del informe", () => {
  it("aplicar una combinación fija los seis colores y se reconoce como vigente con su título", () => {
    const e = conCombinacion({}, por("marino-verde"));
    expect(leerFormatoInforme(e)).toMatchObject({ portada_fondo: "#F2F5F9", seccion_color: "#4F9C3F", pie_linea_color: "#D9E2EC" });
    expect(combinacionVigente(e, "#122842")).toBe("marino-verde");
    expect(combinacionVigente(e, "#000000")).toBeNull();
  });

  it("Pulso quita los colores y conserva la barra de fondo", () => {
    const e = conCombinacion({ formato_informe: { barra_fondo: "si" } }, por("grafito-rojo"));
    const vuelta = conCombinacion(e, por("pulso"));
    expect(leerFormatoInforme(vuelta)).toEqual({ barra_fondo: "si" });
    expect(combinacionVigente(vuelta, undefined)).toBe("pulso");
  });

  it("un color cambiado a mano deja de coincidir con la combinación", () => {
    const e = { formato_informe: { ...leerFormatoInforme(conCombinacion({}, por("tinta"))), seccion_color: "#FF0000" } };
    expect(combinacionVigente(e, "#171717")).toBeNull();
  });
});

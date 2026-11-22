import { describe, expect, it } from "vitest";
import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import { conMedidaDelMapa } from "./MedidaDelMapa";

describe("medida del mapa en el inspector", () => {
  it("los casos cuentan la pregunta territorial; el resultado conserva la pregunta del bloque y nunca la territorial", () => {
    const resultado = bloqueDePrueba("mapa_resultado", { variables: ["C1_negative"] });
    expect(conMedidaDelMapa(resultado, "mapa_cobertura", "M5_district")).toMatchObject({ tipo: "mapa_cobertura", consulta: { medida: "frecuencia", variables: ["M5_district"], cruce: null } });
    const cobertura = bloqueDePrueba("mapa_cobertura", { variables: ["M5_district"] });
    expect(conMedidaDelMapa(cobertura, "mapa_resultado", "M5_district")).toMatchObject({ tipo: "mapa_resultado", consulta: { variables: [] } });
    const promedio = bloqueDePrueba("mapa_resultado", { medida: "promedio", variables: ["A7_trust"] });
    expect(conMedidaDelMapa(promedio, "mapa_resultado", "M5_district").consulta?.medida).toBe("promedio");
  });
});

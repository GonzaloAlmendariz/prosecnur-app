// G2 (19-12): el informe empieza en blanco; el estilo de cliente solo se ofrece cuando el formato vigente es de un cliente.
import { describe, expect, it } from "vitest";
import { conEstiloDeCliente, ROTULO_AGREGAR_LAMINA } from "./AccionesInformeVacio";

describe("AccionesInformeVacio", () => {
  it("con Pulso no se ofrece armar el informe entero; con un formato de cliente, sí", () => {
    expect(conEstiloDeCliente("pulso")).toBe(false);
    expect(conEstiloDeCliente(null)).toBe(false);
    expect(conEstiloDeCliente("acnur")).toBe(true);
    expect(ROTULO_AGREGAR_LAMINA).toBe("Agregar lámina");
  });
});

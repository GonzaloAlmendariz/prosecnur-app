import { describe, expect, it } from "vitest";
import { normalizeMuestraEnviada } from "../../../../../api/monitoreoMuestraEnviada";
import { avisoDeMuestra, origenDeLaMuestra, TEXTO_SIN_ENVIO } from "./AvisoDeMuestraEnviada";

// Z14 del checklist de zonas (2026-11-15): Monitoreo trabajaba 150 UMP "Viene de
// Hojas de ruta" y callaba que la muestra todavía no se envió.
describe("aviso de la muestra de campo", () => {
  it("sin envío y con muestra viva, el aviso se dibuja con la acción de enviar", () => {
    const aviso = avisoDeMuestra(normalizeMuestraEnviada({ estado: "sin_envio", fuente: "viva", ump_vivas: 150 }));
    expect(aviso).toEqual({ titulo: "Muestra sin enviar", texto: TEXTO_SIN_ENVIO, accion: "Enviar desde Hojas de ruta" });
  });

  it("si el backend trae su texto, manda el del backend", () => {
    const aviso = avisoDeMuestra(normalizeMuestraEnviada({ estado: "sin_envio", fuente: "viva", ump_vivas: 150, texto: "Monitoreo mide contra la muestra de Hojas de ruta tal como está ahora (150 UMP)." }));
    expect(aviso?.texto).toMatch(/150 UMP/);
  });

  it("la tarjeta dice que la muestra es la viva y no se envió", () => {
    expect(origenDeLaMuestra(normalizeMuestraEnviada({ estado: "sin_envio", fuente: "viva", ump_vivas: 150 }))).toBe("Muestra viva de Hojas de ruta, todavía sin enviar.");
    expect(origenDeLaMuestra(normalizeMuestraEnviada({ estado: "igual", fuente: "envio" }))).toBe("Viene de Hojas de ruta.");
  });

  it("con la muestra enviada igual a la viva no hay aviso; sin envío ni muestra viva tampoco", () => {
    expect(avisoDeMuestra(normalizeMuestraEnviada({ estado: "igual" }))).toBeNull();
    expect(avisoDeMuestra(normalizeMuestraEnviada({ estado: "sin_envio" }))).toBeNull();
  });
});

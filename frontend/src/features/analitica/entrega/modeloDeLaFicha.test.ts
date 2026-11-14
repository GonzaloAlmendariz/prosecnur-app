/** H20 (texto): las fuentes de la ficha sin "en la sesión" ni "Sin dato: Sin ...". */
import { describe, expect, it } from "vitest";

import { detalleDeFuente } from "./modeloDeLaFicha";

describe("detalle de una fuente de la ficha técnica", () => {
  it("sin hojas de ruta lo dice sin la jerga del motor", () => {
    const t = detalleDeFuente({ key: "hojas_ruta", label: "Hojas de ruta", available: false, detail: "Sin contexto de rutas en la sesión." });
    expect(t).toBe("Sin hojas de ruta en el proyecto");
    expect(t).not.toMatch(/sesión|Sin dato/);
  });

  it("no antepone Sin dato a una frase que ya empieza por Sin", () => {
    expect(detalleDeFuente({ key: "panel", label: "Base longitudinal", available: false, detail: "Sin base panel consolidable en la sesión." }))
      .toBe("Sin base panel en el proyecto");
  });

  it("un detalle sin Sin conserva el prefijo, y una fuente disponible va tal cual sin punto final", () => {
    expect(detalleDeFuente({ key: "otra", label: "Otra", available: false, detail: "3 mediciones detectadas." })).toBe("Sin dato: 3 mediciones detectadas");
    expect(detalleDeFuente({ key: "calc_muestra", label: "Cálculo", available: true, detail: "Parámetros muestrales disponibles." })).toBe("Parámetros muestrales disponibles");
    expect(detalleDeFuente({ key: "otra", label: "Otra", available: false })).toBe("Sin dato");
  });
});

import { describe, expect, it } from "vitest";
import { motivoSinExportar } from "./exportarInformeRegla";

describe("por qué Exportar está apagado (G2)", () => {
  it("dice la causa: sin láminas, errores del plan o el informe todavía cargando", () => {
    expect(motivoSinExportar({ padrePermite: true, errores: 0, laminas: 0 })).toBe("El informe no tiene láminas.");
    expect(motivoSinExportar({ padrePermite: true, errores: 1, laminas: 5 })).toBe("El plan tiene 1 error: está en Avisos.");
    expect(motivoSinExportar({ padrePermite: true, errores: 3, laminas: 5 })).toBe("El plan tiene 3 errores: están en Avisos.");
    expect(motivoSinExportar({ padrePermite: false, errores: 0, laminas: 5 })).toBe("El informe todavía se está cargando.");
    expect(motivoSinExportar({ padrePermite: true, errores: 0, laminas: 5 })).toBeNull();
  });
});

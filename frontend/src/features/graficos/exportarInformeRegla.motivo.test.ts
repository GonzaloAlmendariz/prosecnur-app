import { describe, expect, it } from "vitest";
import { motivoSinExportar, puedeGenerarInforme } from "./exportarInformeRegla";

describe("por qué Exportar está apagado (G14: exportar sin bloquear)", () => {
  it("solo se apaga sin láminas, mientras carga o con un informe compartido sin aprobar", () => {
    expect(motivoSinExportar({ padrePermite: true, laminas: 0 })).toBe("El informe no tiene láminas.");
    expect(motivoSinExportar({ padrePermite: false, laminas: 5 })).toBe("El informe todavía se está cargando.");
    expect(motivoSinExportar({ padrePermite: true, laminas: 5 })).toBeNull();
    expect(motivoSinExportar({ padrePermite: true, laminas: 5, compartidoSinAprobar: true })).not.toBeNull();
  });

  it("los colores sin fijar ya no impiden generar: salen con los de la paleta", () => {
    expect(puedeGenerarInforme({ planSinErrores: true, coloresPendientes: 26 })).toBe(true);
    expect(puedeGenerarInforme({ planSinErrores: true, coloresPendientes: 0 })).toBe(true);
  });
});

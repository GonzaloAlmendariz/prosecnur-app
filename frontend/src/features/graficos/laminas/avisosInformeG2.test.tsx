// G2 de la segunda pasada de Gráficos (2026-11-14): un informe vacío no es un aviso, "0 avisos" no lleva triángulo y el
// cero de los avisos al generar dice sobre cuántas láminas se cuenta.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { chipAvisos } from "./BarraLaminas";
import { PanelAvisos, textoCoberturaAvisos, textoSinAvisosAlGenerar } from "./PanelAvisos";
import { rotuloLamina } from "../rotuloLamina";
import type { LaminaEnEstructura } from "./modeloEstructura";

const lamina = (id: string, posicion: number): LaminaEnEstructura => ({
  id, posicion, tipo: "p_slide_1_grafico", titulo: id, tipoLabel: "Un gráfico", ranuras: 1, ranurasLlenas: 1, antetituloHeredado: null,
});

describe("chip de avisos de la barra", () => {
  it("con el informe vacío y nada que avisar no hay chip", () => {
    expect(chipAvisos({ nLaminas: 0, nAvisos: 0, nBloquean: 0 }).visible).toBe(false);
  });

  it("con láminas y sin avisos dice Sin avisos en tono quieto", () => {
    expect(chipAvisos({ nLaminas: 52, nAvisos: 0, nBloquean: 0 })).toEqual({
      visible: true, n: 0, texto: "Sin avisos", tono: "quieto", titulo: "Avisos del informe",
    });
  });

  it("lo que bloquea se marca aparte y lo dice en el título, con concordancia", () => {
    expect(chipAvisos({ nLaminas: 3, nAvisos: 1, nBloquean: 1 })).toMatchObject({ texto: "1 aviso", tono: "bloquea", titulo: "1 bloquea la exportación" });
    expect(chipAvisos({ nLaminas: 3, nAvisos: 4, nBloquean: 2 })).toMatchObject({ texto: "4 avisos", tono: "bloquea", titulo: "2 bloquean la exportación" });
    expect(chipAvisos({ nLaminas: 3, nAvisos: 2, nBloquean: 0 })).toMatchObject({ texto: "2 avisos", tono: "avisa" });
  });
});

describe("avisos al generar con su base", () => {
  it("el vacío dice cuántas láminas se previsualizaron", () => {
    expect(textoSinAvisosAlGenerar(0, 0)).toBe("El informe no tiene láminas.");
    expect(textoSinAvisosAlGenerar(0, 52)).toBe("Ninguna lámina previsualizada todavía: estos avisos llegan con la vista previa de cada lámina.");
    expect(textoSinAvisosAlGenerar(3, 52)).toBe("Sin avisos en 3 de 52 láminas previsualizadas.");
    expect(textoSinAvisosAlGenerar(52, 52)).toBe("Sin avisos en las 52 láminas.");
    expect(textoSinAvisosAlGenerar(1, 1)).toBe("Sin avisos en la lámina.");
    expect(textoCoberturaAvisos(1, 1)).toBe("1 de 1 lámina previsualizada");
  });

  it("el panel ya no habla del motor ni promete un cero sobre láminas no vistas", () => {
    const html = renderToStaticMarkup(
      <PanelAvisos
        panel={{ abierto: true, abrir: () => {}, cerrar: () => {}, alternar: () => {}, props: { "data-pulso-panel": "avisos" } }}
        grupos={{ bloquean: [], revisar: [], motor: [], plan: [], equivalencias: [] }}
        estructura={{ nodos: [], laminas: [lamina("a", 1), lamina("b", 2)] }}
        onIr={() => {}}
      />,
    );
    expect(html).not.toContain("motor");
    expect(html).toContain("Avisos al generar");
    expect(html).toContain("Ninguna lámina previsualizada todavía");
  });
});

describe("rótulo de lámina en los avisos", () => {
  it("usa comillas rectas", () => {
    expect(rotuloLamina({ payload: { titulo: "Satisfacción" } }, 2)).toBe('Lámina 3, "Satisfacción"');
  });
});

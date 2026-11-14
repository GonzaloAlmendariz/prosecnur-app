// «Rótulo junto a la barra» (F5, Gonzalo 2026-10-14: «es un rótulo personalizado, es un switcher que da a un campo abierto»).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Slide } from "../../../api/graficos";
import { DependenciaLamina } from "./DependenciaLamina";

vi.mock("../useVariables", async (orig) => ({ ...(await orig<typeof import("../useVariables")>()), useVariables: () => ({ variables: [] }) }));

const lamina = (dependencia: Record<string, unknown>, inferior = "p_barras_apiladas"): Slide => ({
  id: "s1", tipo: "p_slide_2_graficos_vertical",
  payload: {
    superior: { graficador: "p_barras_agrupadas", args: { var: "e$trabaja" } },
    inferior: { graficador: inferior, args: { var: "e$relacion" } },
    meta: { dependencia },
  },
} as unknown as Slide);
const pintar = (s: Slide) => renderToStaticMarkup(<DependenciaLamina slide={s} />);

describe("DependenciaLamina · rótulo junto a la barra", () => {
  it("apagado, sólo el interruptor; encendido, el campo abierto con lo escrito", () => {
    const apagado = pintar(lamina({ de: "superior", habilita: ["Sí"] }));
    expect(apagado).toContain("Rótulo junto a la barra");
    expect(apagado).toMatch(/role="switch"[^>]*aria-checked="false"/);
    expect(apagado).not.toContain('placeholder="Participaron"');
    const encendido = pintar(lamina({ de: "superior", habilita: ["Sí"], rotulo: "Trabajan" }));
    expect(encendido).toMatch(/role="switch"[^>]*aria-checked="true"/);
    expect(encendido).toMatch(/value="Trabajan"[^>]*placeholder="Participaron"|placeholder="Participaron"[^>]*value="Trabajan"/);
    expect(pintar(lamina({ de: "superior", habilita: ["Sí"], rotulo: "" }))).toContain('placeholder="Participaron"');
  });

  it("sólo cuando el dependiente es una escala", () => {
    expect(pintar(lamina({ de: "superior", habilita: ["Sí"] }, "p_barras_agrupadas"))).not.toContain("Rótulo junto a la barra");
  });
});

describe("DependenciaLamina · select del kit (G4, hallazgo 18)", () => {
  it("el mando es el combobox del kit con la dependencia elegida, sin <select> visible", () => {
    const html = pintar(lamina({ de: "superior", habilita: ["Sí"] }));
    expect(html).toMatch(/<button[^>]*role="combobox"[^>]*class="pulso-select-trigger pulso-select-trigger--sm pulso-f6-dato-select"/);
    expect(html).toContain("El gráfico de abajo depende del de arriba");
    expect(html).not.toMatch(/<select(?![^>]*aria-hidden="true")/);
    expect(pintar(lamina({}))).toMatch(/role="combobox"[\s\S]*?<span[^>]*>No<\/span>/);
  });
  it("la propuesta del formulario cita las respuestas con comillas rectas", async () => {
    const { quienesPorDefecto } = await import("./DependenciaLamina");
    expect(quienesPorDefecto(["Sí", "No"])).toBe('que respondieron "Sí" o "No"');
  });
});

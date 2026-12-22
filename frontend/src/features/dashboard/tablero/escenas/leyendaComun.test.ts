/**
 * @vitest-environment happy-dom
 *
 * Una sola leyenda para los gráficos de una escena con la misma lista de respuestas.
 */

import { describe, expect, it, vi } from "vitest";
import { ponerLeyendaComun } from "./leyendaComun";

const bloque = (opciones: readonly string[], tono = "#a") =>
  `<div class="tb-esc-bloque is-grafico"><div class="tb-bloque-cuerpo"><ul class="tb-escala-ley" data-larga="si">${opciones.map((o) => `<li style="--tb-tono: ${tono}"><i></i>${o}</li>`).join("")}</ul></div></div>`;

function escena(html: string, atributos = ""): HTMLElement {
  const d = document.createElement("div");
  d.innerHTML = `<div class="tb-esc" data-composicion="dos-lado" ${atributos}>${html}<div class="tb-esc-leyenda"></div></div>`;
  return d.firstElementChild as HTMLElement;
}
const comun = (r: HTMLElement) => [...r.querySelectorAll(".tb-esc-leyenda li")].map((li) => li.textContent);

describe("leyenda común de la escena", () => {
  it("dos gráficos con la misma lista la dicen una vez", () => {
    const r = escena(bloque(["De acuerdo", "En desacuerdo"]) + bloque(["De acuerdo", "En desacuerdo"]));
    ponerLeyendaComun(r);
    expect(r.hasAttribute("data-leyenda-comun")).toBe(true);
    expect(comun(r)).toEqual(["De acuerdo", "En desacuerdo"]);
    expect(r.querySelector(".tb-esc-leyenda > ul")?.hasAttribute("data-larga")).toBe(false);
  });

  it("con otra lista, otros colores o un solo gráfico, cada uno conserva la suya", () => {
    for (const html of [bloque(["Sí", "No"]) + bloque(["De acuerdo"]), bloque(["Sí"], "#a") + bloque(["Sí"], "#b"), bloque(["Sí"])]) {
      const r = escena(html);
      ponerLeyendaComun(r);
      expect(r.hasAttribute("data-leyenda-comun")).toBe(false);
      expect(comun(r)).toEqual([]);
    }
  });

  it("si no entra en su renglón, ningún gráfico pierde la suya", () => {
    const r = escena(bloque(["De acuerdo"]) + bloque(["De acuerdo"]));
    const lugar = r.querySelector(".tb-esc-leyenda") as HTMLElement;
    Object.defineProperty(lugar, "clientWidth", { value: 1136 });
    const ancho = vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(1300);
    ponerLeyendaComun(r);
    expect(r.hasAttribute("data-leyenda-comun")).toBe(false);
    expect(comun(r)).toEqual([]);
    ancho.mockReturnValue(1100);
    ponerLeyendaComun(r);
    expect(comun(r)).toEqual(["De acuerdo"]);
    ancho.mockRestore();
  });

  it("sin su renglón no aplica (en foco, con la tarjeta de diferencias)", () => {
    const r = escena(bloque(["Sí"]) + bloque(["Sí"]));
    ponerLeyendaComun(r);
    expect(comun(r)).toEqual(["Sí"]);
    r.querySelector(".tb-esc-leyenda")?.remove();
    ponerLeyendaComun(r);
    expect(r.hasAttribute("data-leyenda-comun")).toBe(false);
  });
});

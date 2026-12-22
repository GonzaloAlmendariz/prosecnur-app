// @vitest-environment happy-dom
/**
 * Cuánto ancho le queda al dock en una cabecera de una sola fila. happy-dom no hace layout: los anchos se declaran a mano
 * y los estilos van en línea.
 */
import { afterEach, describe, expect, it } from "vitest";
import { medirCupoDelDock } from "./useCupoDelDock";

function ancho(el: Element, medidas: { offsetWidth?: number; scrollWidth?: number; clientWidth?: number }) {
  for (const [clave, valor] of Object.entries(medidas)) Object.defineProperty(el, clave, { value: valor, configurable: true });
}

function cabecera(estiloAcciones: string, envuelve = false, natural = 486) {
  document.body.innerHTML = `
    <header class="pulso-app-header" style="padding: 0 12px; column-gap: 10px; flex-wrap: ${envuelve ? "wrap" : "nowrap"}">
      <div class="pulso-nav-cluster"><nav><ul class="pulso-module-dock"></ul></nav></div>
      <div class="pulso-app-header-actions" style="${estiloAcciones}"></div>
    </header>`;
  const q = (s: string) => document.querySelector<HTMLElement>(s)!;
  ancho(q("header"), { clientWidth: 1024 });
  ancho(q(".pulso-nav-cluster"), { offsetWidth: 579 });
  ancho(q(".pulso-module-dock"), { offsetWidth: 418 });
  ancho(q(".pulso-app-header-actions"), { scrollWidth: natural });
  return medirCupoDelDock(q("nav"))?.cupo;
}

afterEach(() => { document.body.innerHTML = ""; });

describe("medirCupoDelDock", () => {
  // 1024 - 24 de relleno - 161 de marca y marco del cluster = 839.
  it("sin reserva declarada, las acciones conservan su ancho natural", () => {
    expect(cabecera("")).toBe(839 - 10 - 486);
  });

  it("con --pulso-dock-reserva, el proyecto cede hasta ese ancho y caben los ocho módulos (418 px)", () => {
    const cupo = cabecera("--pulso-dock-reserva: 300px");
    expect(cupo).toBe(839 - 10 - 300);
    expect(cupo).toBeGreaterThanOrEqual(418);
  });

  it("unas acciones más angostas que la reserva no apartan ancho de más", () => {
    expect(cabecera("--pulso-dock-reserva: 300px", false, 180)).toBe(839 - 10 - 180);
  });

  it("si la cabecera envuelve, las acciones no descuentan", () => {
    expect(cabecera("", true)).toBe(839);
  });
});

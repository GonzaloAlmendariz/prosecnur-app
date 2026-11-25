// @vitest-environment happy-dom
/**
 * La copia del dibujo anterior al comparar (`copiaDeLaPartida.ts`) coincide con el dibujo: lleva lo que el ajuste puso
 * en el lugar (letra, paso y aire entre filas, compactado, líneas de los rótulos) y las reglas de `escenario.css` y
 * `foco.css` que dan el alto de fila valen también para ella. Antes la copia se creaba sin nada de eso y sus filas no
 * coincidían con las barras (inventario de recorridos, fila 4.1: a 300 ms las cifras fuera de la fila de su barra).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ATRIBUTOS_DEL_LUGAR, copiaDelLugar } from "./copiaDeLaPartida";

function lugarAjustado(): { slot: HTMLElement; lam: HTMLElement } {
  const slot = document.createElement("div");
  slot.className = "tb-esc-bloque tb-lam-slot is-grafico";
  slot.dataset.escClave = "b1";
  slot.dataset.zoomMax = "1.6";
  slot.dataset.compacto = "minimo";
  slot.dataset.lineas = "3";
  slot.dataset.ajuste = "lleno";
  slot.dataset.principal = "";
  slot.style.setProperty("--esc-paso", "1.3em");
  slot.style.setProperty("--esc-aire-compacto", "0.4em");
  slot.style.setProperty("--esc-letra", "14.3");
  slot.style.setProperty("--esc-desfase", "12px");
  const lam = document.createElement("div");
  lam.className = "tb-lam-bloque";
  lam.dataset.tipo = "barras";
  lam.style.setProperty("--lam-zoom", "1.1");
  lam.innerHTML = '<article class="tb-bloque"><div class="tb-barras"><div class="tb-barra" id="x">Propia</div></div></article>';
  slot.appendChild(lam);
  document.body.appendChild(slot);
  return { slot, lam };
}

describe("la copia del dibujo anterior", () => {
  it("lleva las variables y los atributos que el ajuste puso en el lugar", () => {
    const { slot, lam } = lugarAjustado();
    const copia = copiaDelLugar(slot, lam);
    expect(copia.classList.contains("tb-partida-copia")).toBe(true);
    expect(copia.dataset.compacto).toBe("minimo");
    expect(copia.dataset.lineas).toBe("3");
    expect(copia.dataset.ajuste).toBe("lleno");
    expect(copia.hasAttribute("data-principal")).toBe(true);
    expect(copia.style.getPropertyValue("--esc-paso")).toBe("1.3em");
    expect(copia.style.getPropertyValue("--esc-aire-compacto")).toBe("0.4em");
    expect(copia.style.getPropertyValue("--esc-letra")).toBe("14.3");
    expect(copia.style.getPropertyValue("--esc-desfase")).toBe("12px");
    // El dibujo copiado conserva su escala.
    expect(copia.querySelector<HTMLElement>(":scope > .tb-lam-bloque")?.style.getPropertyValue("--lam-zoom")).toBe("1.1");
  });

  it("no es un lugar de la escena: nadie la cuenta, la ajusta ni la vuela", () => {
    const { slot, lam } = lugarAjustado();
    const copia = copiaDelLugar(slot, lam);
    expect(copia.classList.contains("tb-esc-bloque")).toBe(false);
    expect(copia.hasAttribute("data-esc-clave")).toBe(false);
    expect(copia.hasAttribute("data-zoom-max")).toBe(false);
    expect(copia.querySelector("[id]")).toBeNull();
    expect(copia.querySelector("[data-tipo]")).toBeNull();
  });

  it("guarda el ajuste del dibujo que se fue, aunque el lugar se ajuste de nuevo para el que llega", () => {
    const { slot, lam } = lugarAjustado();
    const copia = copiaDelLugar(slot, lam);
    slot.removeAttribute("data-compacto");
    slot.dataset.ajuste = "natural";
    slot.style.setProperty("--esc-paso", "2.4em");
    expect(copia.dataset.compacto).toBe("minimo");
    expect(copia.dataset.ajuste).toBe("lleno");
    expect(copia.style.getPropertyValue("--esc-paso")).toBe("1.3em");
  });
});

/** Los selectores de una hoja, sin comentarios, partidos por coma. */
function selectores(css: string): string[] {
  const limpio = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: string[] = [];
  for (const m of limpio.matchAll(/([^{}]+)\{/g)) {
    const cabeza = m[1].trim();
    if (cabeza.startsWith("@")) continue;
    for (const s of cabeza.split(/,(?![^(]*\))/)) out.push(s.trim());
  }
  return out;
}

describe("las reglas del alto de fila valen también para la copia", () => {
  const ATRIBUTO = new RegExp(`\\.tb-esc-bloque(?:\\[data-(?:${ATRIBUTOS_DEL_LUGAR.join("|")})|:(?:is|not)\\(\\[data-(?:${ATRIBUTOS_DEL_LUGAR.join("|")}))`);
  for (const hoja of ["escenario.css", "foco.css"]) {
    it(`en ${hoja}, toda regla del dibujo que lee un atributo del lugar la lee también en la copia`, () => {
      const css = readFileSync(join(__dirname, hoja), "utf8");
      const sueltas = selectores(css).filter((s) => {
        // Solo las que bajan al dibujo: las del lugar mismo (su borde, su aire de arriba) no tocan la copia.
        const resto = s.split(/\.tb-esc-bloque(?![-\w])/)[1] ?? "";
        const baja = /^(?:\[[^\]]*\]|:[\w-]+\([^)]*\))*\s*>?\s*\.tb-(?!esc-bloque-cab|esc-foco|esc-rot)/.test(resto);
        return ATRIBUTO.test(s) && baja;
      });
      expect(sueltas).toEqual([]);
    });
  }
  it("el dibujo de la copia crece en su caja como el del lugar", () => {
    const css = readFileSync(join(__dirname, "escenario.css"), "utf8");
    expect(selectores(css)).toContain(":is(.tb-esc-bloque, .tb-partida-copia) > .tb-lam-bloque");
  });
});

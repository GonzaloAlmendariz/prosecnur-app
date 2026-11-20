// @vitest-environment happy-dom
// P17 del loop (19/11): Alt+↑/↓ movía la lámina activa aunque el foco estuviera en otra fila de la Estructura (el foco
// quedaba en una lámina que no se movía) y el lector de pantalla no oía que hubo un movimiento.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { anuncioDeMovimiento, posicionEnfocadaEnEstructura } from "./useAtajosLaminas";

afterEach(() => { document.body.innerHTML = ""; });

describe("posicionEnfocadaEnEstructura", () => {
  it("lee la posición de la fila enfocada, por su botón o por su asa", () => {
    document.body.innerHTML = `<ul><li class="pulso-f6-fila-ordenable"><button id="asa">asa</button><button id="fila" data-foco-lamina="4">Lámina 4</button></li></ul><button id="otro">otro</button>`;
    (document.getElementById("fila") as HTMLButtonElement).focus();
    expect(posicionEnfocadaEnEstructura(document)).toBe(4);
    (document.getElementById("asa") as HTMLButtonElement).focus();
    expect(posicionEnfocadaEnEstructura(document)).toBe(4);
    (document.getElementById("otro") as HTMLButtonElement).focus();
    expect(posicionEnfocadaEnEstructura(document)).toBeNull();
  });
});

describe("anuncioDeMovimiento", () => {
  it("dice el lugar nuevo, o que ya está en un extremo", () => {
    expect(anuncioDeMovimiento(2, "down", 9)).toBe("Lámina movida al lugar 3 de 9.");
    expect(anuncioDeMovimiento(1, "up", 9)).toBe("La lámina ya está en el primer lugar.");
    expect(anuncioDeMovimiento(9, "down", 9)).toBe("La lámina ya está en el último lugar.");
  });
});

describe("el workbench mueve la enfocada y lo anuncia", () => {
  it("onMover usa la fila enfocada y escribe el anuncio en una región viva", () => {
    const fuente = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "LaminasWorkbench.tsx"), "utf8");
    expect(fuente).toMatch(/posicionEnfocadaEnEstructura\(document\)/);
    expect(fuente).toMatch(/setAnuncioMover\(anuncioDeMovimiento\(/);
    expect(fuente).toMatch(/role="status" aria-live="polite">\{anuncioMover\}/);
  });
});

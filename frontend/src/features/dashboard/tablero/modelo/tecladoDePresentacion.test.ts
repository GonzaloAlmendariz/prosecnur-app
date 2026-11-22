import { describe, expect, it } from "vitest";

import { accionDeTecla, indiceTrasAccion } from "./tecladoDePresentacion";

describe("teclado de la presentación", () => {
  it("flechas, espacio, inicio, fin y Esc", () => {
    expect(accionDeTecla({ key: "ArrowRight" })).toBe("siguiente");
    expect(accionDeTecla({ key: " " })).toBe("siguiente");
    expect(accionDeTecla({ key: "ArrowLeft" })).toBe("anterior");
    expect(accionDeTecla({ key: "Home" })).toBe("primera");
    expect(accionDeTecla({ key: "End" })).toBe("ultima");
    expect(accionDeTecla({ key: "Escape" })).toBe("salir");
    expect(accionDeTecla({ key: "f" })).toBe("pantalla_completa");
  });

  it("con Cmd, Ctrl o Alt la tecla es del sistema; en un campo solo Esc", () => {
    expect(accionDeTecla({ key: "ArrowRight", metaKey: true })).toBeNull();
    expect(accionDeTecla({ key: "f", ctrlKey: true })).toBeNull();
    expect(accionDeTecla({ key: " ", enCampo: true })).toBeNull();
    expect(accionDeTecla({ key: "Escape", enCampo: true })).toBe("salir");
    expect(accionDeTecla({ key: "q" })).toBeNull();
  });

  it("el índice no sale del recorrido", () => {
    expect(indiceTrasAccion("siguiente", 7, 8)).toBe(7);
    expect(indiceTrasAccion("anterior", 0, 8)).toBe(0);
    expect(indiceTrasAccion("ultima", 2, 8)).toBe(7);
    expect(indiceTrasAccion("salir", 2, 8)).toBeNull();
    expect(indiceTrasAccion("siguiente", 0, 0)).toBeNull();
  });
});

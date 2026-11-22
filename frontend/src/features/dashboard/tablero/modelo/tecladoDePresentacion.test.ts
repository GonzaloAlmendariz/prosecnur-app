import { describe, expect, it } from "vitest";

import { accionDeTecla, esperaAutomatica, indiceTrasAccion, parteSiguiente, partesPorMostrar, reloj } from "./tecladoDePresentacion";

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

  it("A alterna la reproducción automática, N la vista del expositor y ? los atajos", () => {
    expect(accionDeTecla({ key: "a" })).toBe("automatica");
    expect(accionDeTecla({ key: "N" })).toBe("expositor");
    expect(accionDeTecla({ key: "?" })).toBe("atajos");
  });
});

describe("construcción por partes y reproducción automática", () => {
  it("la parte siguiente es la primera que todavía no se ve; con la lámina entera, ninguna", () => {
    expect(parteSiguiente([1, 2, 3, 5], 2)).toBe(3);
    expect(parteSiguiente([1, 2, 3, 5], 3)).toBe(5);
    expect(parteSiguiente([1, 2, 3, 5], 5)).toBeNull();
    expect(parteSiguiente([1, 2], 99)).toBeNull();
  });

  it("la duración de la lámina se reparte entre los pasos que quedan", () => {
    expect(partesPorMostrar([1, 2, 3, 5], 2)).toBe(3);
    expect(esperaAutomatica(9, [1, 2, 3, 5], 2)).toBe(3000);
    expect(esperaAutomatica(null, [1, 2], 99)).toBe(8000);
  });

  it("el reloj del expositor cuenta minutos y segundos", () => {
    expect(reloj(3200)).toBe("00:03");
    expect(reloj(125000)).toBe("02:05");
  });
});

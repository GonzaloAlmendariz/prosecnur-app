import { afterEach, describe, expect, it, vi } from "vitest";

import { construirCorte } from "../../corte/corteContract";
import { bajadaDeSalida, filasDeSalidas, panelFueraDeLaVista } from "./filasDeSalidas";

const listo = construirCorte({ ingesta: 10, oficial: 8, meta: 10, hasSnapshot: true, generationStatus: "complete", cutAt: "2026-11-16T23:10:00Z" });
const bloqueado = construirCorte({ ingesta: 10, oficial: 8, meta: 10, hasSnapshot: true, generationStatus: "stale", cutAt: "2026-11-16T23:10:00Z" });

describe("filas de Salidas", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("nombra el estado bloqueado igual en el PDF y en los Sheets (el Sheets, masculino)", () => {
    const filas = filasDeSalidas({ familia: "territorial", corte: bloqueado });
    const estados = Object.fromEntries(filas.map((fila) => [fila.clave, fila.estado]));
    expect(estados["pdf-cliente"]).toBe("Bloqueado");
    expect(estados["sheets-cliente"]).toBe("Bloqueado");
    expect(filas.some((fila) => fila.estado === "Bloqueada")).toBe(false);
  });

  it("fecha la publicación del Sheets en hora de Lima", () => {
    vi.stubEnv("TZ", "UTC");
    const filas = filasDeSalidas({
      familia: "telefonico",
      corte: listo,
      // 02:00 UTC del 3 de julio son las 21:00 del 2 de julio en Lima.
      clientSheets: { spreadsheet_id: "x", updated_at: "2026-07-03T02:00:00Z" },
      internalSheets: { spreadsheet_id: "y" },
    });
    const estados = Object.fromEntries(filas.map((fila) => [fila.clave, fila.estado]));
    expect(estados["sheets-cliente"]).toBe("Publicado el 02/07");
    expect(estados["sheets-interno"]).toBe("Publicado");
  });

  it("el PDF listo describe su objeto sin la fórmula de quién lo recibe", () => {
    const pdf = filasDeSalidas({ familia: "telefonico", corte: listo }).find((fila) => fila.clave === "pdf-cliente");
    expect(pdf?.estado).toBe("Listo para generar");
    expect(pdf?.detalle).toBe("Avance del corte vigente para el cliente.");
    expect(pdf?.detalle).not.toMatch(/recibe/);
  });

  it("la bajada del panel dice el destino de cada salida", () => {
    expect(bajadaDeSalida("pdf-cliente")).toBe("Destino: cliente");
    expect(bajadaDeSalida("sheets-cliente")).toBe("Destino: cliente");
    expect(bajadaDeSalida("sheets-interno")).toBe("Destino: equipo");
    expect(bajadaDeSalida("pdf-produccion")).toBe("Destino: equipo");
    expect(bajadaDeSalida("base-final")).toBe("Destino: Procesamiento");
  });
});

describe("panelFueraDeLaVista", () => {
  it("lleva el panel a la vista sólo cuando su título no asoma en la ventana", () => {
    // Una columna a 1024 x 600: el panel empieza bajo la lista.
    expect(panelFueraDeLaVista(780, 600)).toBe(true);
    expect(panelFueraDeLaVista(560, 600)).toBe(true);
    // Dos columnas: el panel está arriba, a la derecha de la lista.
    expect(panelFueraDeLaVista(153, 900)).toBe(false);
    expect(panelFueraDeLaVista(480, 600)).toBe(false);
  });
});

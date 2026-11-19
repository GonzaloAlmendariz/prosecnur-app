// @vitest-environment happy-dom
// La animación de soltado y las constantes del reordenamiento de Gráficos.
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CURVA_ASENTAR, DURACION_ASENTAR_MS, DURACION_VUELTA_MS, TRANSICION_ORDENABLE, crearAnimacionDeSoltado,
} from "./movimientoArrastre";

const matchMediaOriginal = window.matchMedia;
afterEach(() => { vi.unstubAllGlobals(); window.matchMedia = matchMediaOriginal; });

describe("animación de soltado del fantasma", () => {
  it("con movimiento reducido es nula: el fantasma se retira de golpe", () => {
    expect(crearAnimacionDeSoltado(() => true, true)).toBeNull();
  });

  it("matchMedia con reducido activo también la apaga cuando no se pasa el parámetro", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    window.matchMedia = (() => ({ matches: true })) as unknown as typeof window.matchMedia;
    expect(crearAnimacionDeSoltado(() => true)).toBeNull();
  });

  it("si el orden cambió aterriza en 220 ms; si no, vuelve a su origen en 160 ms (se decide al soltar)", () => {
    let cambio = false;
    const animacion = crearAnimacionDeSoltado(() => cambio, false);
    expect(animacion).not.toBeNull();
    // Igual que dnd-kit: la configuración se esparce en el instante de soltar.
    expect((({ ...animacion }) as { duration: number }).duration).toBe(DURACION_VUELTA_MS);
    cambio = true;
    const alSoltar = { ...animacion } as { duration: number; easing: string };
    expect(alSoltar.duration).toBe(DURACION_ASENTAR_MS);
    expect(alSoltar.easing).toBe(CURVA_ASENTAR);
  });

  it("los valores replican los tokens de movimiento de la casa", () => {
    expect(DURACION_ASENTAR_MS).toBe(220);
    expect(DURACION_VUELTA_MS).toBe(160);
    expect(CURVA_ASENTAR).toBe("cubic-bezier(0.23, 1, 0.32, 1)");
    expect(TRANSICION_ORDENABLE).toEqual({ duration: 220, easing: CURVA_ASENTAR });
  });
});

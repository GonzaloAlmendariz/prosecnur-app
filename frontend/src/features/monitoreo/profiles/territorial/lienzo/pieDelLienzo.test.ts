import { describe, expect, it } from "vitest";
import { anchoDeLaEscala, LEYENDA_MINIMA, MARGENES_DEL_PIE, reservaDelPie } from "./pieDelLienzo";

describe("leyenda y pie del lienzo", () => {
  it("el pie mide la escala del zoom actual, no una reserva fija", () => {
    // 1 km en 126 px (s = 0.126): la escala mide 126 + 22.
    expect(anchoDeLaEscala(0.126)).toBe(148);
    const { pie, modo } = reservaDelPie(612, 0.126, 96);
    expect(pie).toBe(148 + 8 + 96);
    expect(modo).toBe("al-lado");
    // La leyenda termina antes de que empiece la escala, con aire.
    const finDeLeyenda = 12 + (612 - pie - MARGENES_DEL_PIE);
    const inicioDeEscala = 612 - 12 - pie;
    expect(inicioDeEscala - finDeLeyenda).toBeGreaterThanOrEqual(12);
  });

  it("si a la leyenda no le queda un ancho legible, el pie sube sobre ella", () => {
    expect(reservaDelPie(400, 0.17, 96).modo).toBe("encima");
    const justo = reservaDelPie(0, 0.126, 96).pie + MARGENES_DEL_PIE + LEYENDA_MINIMA;
    expect(reservaDelPie(justo, 0.126, 96).modo).toBe("al-lado");
    expect(reservaDelPie(justo - 1, 0.126, 96).modo).toBe("encima");
  });
});

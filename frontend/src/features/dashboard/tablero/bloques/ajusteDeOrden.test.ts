/** El ranking se compacta solo cuando su contenido pasa del alto del cuerpo (`ajusteDeOrden.ts`). */
import { describe, expect, it } from "vitest";
import { desborda } from "./ajusteDeOrden";

describe("ajuste del ranking a su caja", () => {
  it("desborda solo si el contenido pasa del alto, sin contar el redondeo", () => {
    expect(desborda({ scrollHeight: 300, clientHeight: 240 })).toBe(true);
    expect(desborda({ scrollHeight: 241, clientHeight: 240 })).toBe(false);
    expect(desborda({ scrollHeight: 200, clientHeight: 240 })).toBe(false);
  });
});

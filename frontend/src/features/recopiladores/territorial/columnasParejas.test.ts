import { describe, expect, it } from "vitest";

import { columnasParejas } from "./TableroDeEntrega";

describe("columnasParejas", () => {
  it("reparte en filas parejas, hasta 4 por fila", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map(columnasParejas)).toEqual([1, 2, 3, 4, 3, 3, 4, 4, 3]);
    expect(columnasParejas(0)).toBe(1);
  });
});

/** La barra de la sala se aparta cuando el puntero se queda quieto 5 segundos, como en el prototipo del foco. */
import { describe, expect, it } from "vitest";

import { QUIETO_MS } from "./Presentacion";

describe("barra de la sala", () => {
  it("se aparta a los 5 segundos de puntero quieto", () => {
    expect(QUIETO_MS).toBe(5000);
  });
});

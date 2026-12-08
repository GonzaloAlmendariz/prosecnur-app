import { describe, expect, it } from "vitest";
import { esMetadato, typeLabelAutomatico } from "./paletaAutomaticos";

describe("hallazgo 27: datos automáticos en la paleta", () => {
  it("se reconocen por su tipo y se nombran sin el código ni la marca", () => {
    expect(["start", "end", "deviceid", "username"].every(esMetadato)).toBe(true);
    expect(esMetadato("integer")).toBe(false);
    expect(typeLabelAutomatico("start")).toBe("Inicio");
    expect(typeLabelAutomatico("deviceid")).toBe("Dispositivo");
  });
});

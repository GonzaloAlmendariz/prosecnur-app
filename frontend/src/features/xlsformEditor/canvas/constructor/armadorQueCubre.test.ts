// Mata: la misma regla mostrada en dos editores a la vez (el armador de rango y el armador general de condiciones).
import { describe, expect, it } from "vitest";
import { armadorQueCubre } from "./armadorQueCubre";

describe("qué armador entiende la regla", () => {
  it("un rango de número lo cubre el armador de rango", () => {
    expect(armadorQueCubre("integer", ". >= 18 and . <= 65")).toBe("rango");
  });
  it("un formato de texto lo cubre el armador de formato", () => {
    expect(armadorQueCubre("text", "regex(., '^[A-Z]{3}[1-9]{4}$')")).toBe("formato");
  });
  it("una regla que ningún armador entiende va al armador general", () => {
    expect(armadorQueCubre("integer", ". >= ${edad_min} or . = 99")).toBeNull();
    expect(armadorQueCubre("integer", "")).toBeNull();
  });
});

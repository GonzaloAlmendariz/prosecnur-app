import { describe, expect, it } from "vitest";
import { encuestadorDeFila, estadoEnCampoDeFila } from "./reemplazoHeredado";

const titular = { unit_id: "T1", role: "titular", titular_id: null } as const;
const reemplazo = { unit_id: "R1", role: "reemplazo", titular_id: "T1" } as const;
const rotulo = (id: string) => ({ T1: "001", R1: "001-R1" } as Record<string, string>)[id];

describe("reemplazo con lo heredado de su titular (ADR 0149, regla 5)", () => {
  it("el reemplazo sin asignación propia lleva al encuestador de su titular", () => {
    const enc = new Map([["T1", "Ana Ruiz (E01)"]]);
    expect(encuestadorDeFila(titular, enc)).toEqual({ texto: "Ana Ruiz (E01)", heredado: false });
    expect(encuestadorDeFila(reemplazo, enc)).toEqual({ texto: "Ana Ruiz (E01)", heredado: true });
  });

  it("si el reemplazo tiene encuestador propio, gana el propio", () => {
    const enc = new Map([["T1", "Ana Ruiz (E01)"], ["R1", "Luis Paz (E02)"]]);
    expect(encuestadorDeFila(reemplazo, enc)).toEqual({ texto: "Luis Paz (E02)", heredado: false });
  });

  it("sin encuestador en la titular, el reemplazo queda en blanco", () => {
    expect(encuestadorDeFila(reemplazo, new Map())).toBeNull();
  });

  it("con la titular Reemplazada, el reemplazo dice a cuál reemplaza", () => {
    expect(estadoEnCampoDeFila(reemplazo, new Map([["T1", "Reemplazada"]]), rotulo)).toEqual({ texto: "Reemplaza a 001", heredado: true });
  });

  it("con la titular en otro estado, el reemplazo no inventa uno", () => {
    expect(estadoEnCampoDeFila(reemplazo, new Map([["T1", "En campo"]]), rotulo)).toBeNull();
    expect(estadoEnCampoDeFila(reemplazo, new Map([["T1", "Reemplazada"], ["R1", "Finalizada"]]), rotulo)).toEqual({ texto: "Finalizada", heredado: false });
  });
});

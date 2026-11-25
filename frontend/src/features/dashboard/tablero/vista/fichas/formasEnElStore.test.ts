/**
 * Lo elegido en "Ver como" vive mientras dura la respuesta en vivo (decisión 4 del dueño): se recuerda por escena y por
 * gráfico, y volver al guion o pasar a otra escena lo olvida (`estado/useVivoStore.ts`).
 */
import { beforeEach, describe, expect, it } from "vitest";
import { useVivoStore } from "../../estado/useVivoStore";

const puntos = { variable: "SEXO", forma: "puntos", grupos: null } as const;

beforeEach(() => useVivoStore.getState().reiniciar());

describe("Ver como en el estado en vivo", () => {
  it("se recuerda por escena y por gráfico; elegir la automática lo olvida", () => {
    const s = useVivoStore.getState();
    s.entrarEn("e1");
    s.elegirForma("e1", "u~b1", puntos);
    s.elegirForma("e1", "u~b2", { variable: "SEXO", forma: null, grupos: ["1", "2"] });
    expect(Object.keys(useVivoStore.getState().formas.e1)).toEqual(["u~b1", "u~b2"]);
    useVivoStore.getState().elegirForma("e1", "u~b1", null);
    expect(useVivoStore.getState().formas.e1).toEqual({ "u~b2": { variable: "SEXO", forma: null, grupos: ["1", "2"] } });
  });

  it("volver al guion y pasar a otra escena lo olvidan", () => {
    const s = useVivoStore.getState();
    s.entrarEn("e1");
    s.elegirForma("e1", "u~b1", puntos);
    useVivoStore.getState().volver();
    expect(useVivoStore.getState().formas.e1).toBeUndefined();
    useVivoStore.getState().elegirForma("e1", "u~b1", puntos);
    useVivoStore.getState().entrarEn("e2");
    expect(useVivoStore.getState().formas).toEqual({});
  });
});

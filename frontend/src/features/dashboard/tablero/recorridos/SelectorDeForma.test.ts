import { describe, expect, it } from "vitest";

import type { Paso } from "../modelo/tipos";
import { aperturaParaLaForma } from "./SelectorDeForma";

const paso = (maqueta: Paso["maqueta"]) => ({ maqueta }) as Paso;

describe("aperturaParaLaForma", () => {
  it("la escena elegida si es una apertura; si no, la primera apertura del guion; sin aperturas, ninguna", () => {
    const pasos = [paso("grafico"), paso("separador"), paso("cifra"), paso("portada")];
    expect(aperturaParaLaForma(pasos, 1)).toBeNull();
    expect(aperturaParaLaForma(pasos, 0)).toBe(1);
    expect(aperturaParaLaForma(pasos, 2)).toBe(1);
    expect(aperturaParaLaForma([paso("grafico"), paso("texto")], 0)).toBe(1);
    expect(aperturaParaLaForma([paso("grafico"), paso("cifra")], 0)).toBeNull();
  });
});

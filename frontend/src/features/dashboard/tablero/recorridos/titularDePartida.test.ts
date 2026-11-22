import { describe, expect, it } from "vitest";

import { tableroVacio } from "../modelo/normalizar";
import type { Maqueta, Paso, Tablero } from "../modelo/tipos";
import { titularDePartidaDe } from "../vista/maquetas/comun";

const paso = (maqueta: Maqueta, titular = ""): Paso => ({ maqueta, titular } as unknown as Paso);
const tablero = (titulo: string): Tablero => ({ ...tableroVacio(), identidad: { ...tableroVacio().identidad, titulo } });

describe("texto de muestra del campo Titular", () => {
  it("es el titular que la lámina dibuja con el campo vacío", () => {
    expect(titularDePartidaDe(paso("portada"), tablero("Encuesta de percepción"))).toBe("Encuesta de percepción");
    expect(titularDePartidaDe(paso("cierre"), tablero(""))).toBe("Ficha técnica");
    expect(titularDePartidaDe(paso("metodologia"), tablero(""))).toBe("Metodología");
  });

  it("no depende de lo que el analista ya escribió", () => {
    expect(titularDePartidaDe(paso("cierre", "Cómo se hizo"), tablero(""))).toBe("Ficha técnica");
  });

  it("donde la lámina no dibuja titular de partida, el campo queda sin texto de muestra", () => {
    expect(titularDePartidaDe(paso("portada"), tablero(""))).toBe("");
    expect(titularDePartidaDe(paso("grafico"), tablero("Encuesta"))).toBe("");
  });
});

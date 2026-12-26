import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { normalizeNseDeLaMuestra } from "../../../../api/hojasRutaNse";
import { CuadroNse, notaNse } from "./NseDeLaMuestra";

const nivel = (nivelNse: string, codigo: number, muestra: number, fuera = false) => ({ nivel: nivelNse, codigo, titulares: 10, muestra, esperado: 0.2, desde: 0.1, hasta: 0.3, fuera });
const crudo = (extra: object = {}) => ({ ok: true, titulares: 100, distritos: 8, titulares_sin_dato: 0, sin_dato: 0.01, concluye: true, niveles: [nivel("Alto", 1, 0.25), nivel("Bajo", 5, 0.12)], ...extra });

describe("NSE de la muestra según el diseño", () => {
  // Mata: volver a avisar por una distancia fija, que salía en 7 de cada 10 selecciones correctas.
  it("dentro del rango no avisa aunque se aleje 8 puntos de lo esperado", () => {
    const d = normalizeNseDeLaMuestra(crudo())!;
    expect(notaNse(d)).toBe("");
    const html = renderToStaticMarkup(<CuadroNse datos={d} />);
    expect(html).toContain("100 UMP titulares en 8 distritos");
    expect(html).not.toContain("hr-mapa-aviso");
  });

  it("fuera del rango nombra el nivel y remite al marco, nunca a la semilla", () => {
    const d = normalizeNseDeLaMuestra(crudo({ niveles: [nivel("Alto", 1, 0.2), nivel("Bajo", 5, 0.4, true)] }))!;
    expect(notaNse(d)).toBe("Bajo queda fuera del rango habitual. Revisa los distritos y el marco elegible.");
    expect(renderToStaticMarkup(<CuadroNse datos={d} />)).not.toMatch(/semilla/i);
  });

  it("sin NSE suficiente lo dice y no concluye", () => {
    expect(notaNse(normalizeNseDeLaMuestra(crudo({ concluye: false, sin_dato: 0.082 }))!)).toContain("8.2 %");
  });

  it("una respuesta sin niveles no dibuja nada", () => {
    expect(normalizeNseDeLaMuestra({ ok: true, niveles: [] })).toBeNull();
    expect(normalizeNseDeLaMuestra(null)).toBeNull();
  });
});

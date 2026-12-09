import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { normalizarMuestraRural } from "../../../../api/hojasRutaMuestraRural";
import { faltaEnCampos, MuestraRuralVista } from "./MuestraRuralDistrito";
import { nombreDeUnidad, papelesDeMuestra } from "./muestraRural";

const crudo = {
  ok: true,
  muestra: {
    ubigeo: "140308",
    parametros: { n: 80, k: 8, semilla: 2017, icc: 0.05 },
    marco: { centros: 195, con_poblacion: 192, unidades: 150, poblacion: 46484 },
    centros: [
      { upm: "1403080001", centros: ["1403080001", "1403080090"], nombres: ["OLMOS", "EL TAMBOR"], poblacion: 14504, pi: 1, titular: true, cierto: true, encuestas: 25 },
      { upm: "1403080027", centros: ["1403080027"], nombres: ["CAPILLA CENTRAL"], poblacion: 158, pi: 0.0346, titular: true, cierto: false, encuestas: 8, reemplazo: "1403080028" },
      { upm: "1403080028", centros: ["1403080028"], nombres: ["EL PARAISO"], poblacion: 44, pi: 0.01, titular: false, cierto: false, encuestas: 0, reemplaza_a: "1403080027" },
      { upm: "123", centros: [], nombres: [], encuestas: 8 },
    ],
    encuestas: 33,
    margen: { n: 33, k_medio: 21, icc: 0.05, deff: 2, margen_mas: 0.1706, margen: 0.2413 },
    avisos: [{ code: "I_X", message: "75 centros poblados chicos se juntaron." }],
  },
};

describe("muestra rural del distrito (ADR 0158)", () => {
  it("normaliza la muestra y descarta filas sin código", () => {
    const m = normalizarMuestraRural(crudo);
    expect(m?.centros).toHaveLength(3);
    expect(m?.centros[1]).toMatchObject({ reemplazo: "1403080028", encuestas: 8, cierto: false });
    expect(m?.centros[2].reemplazaA).toBe("1403080027");
    expect(m?.margen.margen).toBe(0.2413);
    expect(normalizarMuestraRural({ ok: true, muestra: null })).toBeNull();
  });

  it("cada centro de un grupo lleva el papel de su unidad", () => {
    const p = papelesDeMuestra(normalizarMuestraRural(crudo));
    expect(p.get("1403080090")).toBe("titular");
    expect(p.get("1403080028")).toBe("reemplazo");
    expect(p.has("1403080002")).toBe(false);
    expect(nombreDeUnidad(["OLMOS", "EL TAMBOR"], (s) => s.toLowerCase())).toBe("olmos y 1 más");
  });

  it("los campos dicen qué falta antes de seleccionar", () => {
    expect(faltaEnCampos({ n: "80", k: "8", semilla: "2017", icc: "" })).toBeNull();
    expect(faltaEnCampos({ n: "4", k: "8", semilla: "1", icc: "" })).toMatch(/no alcanzan/);
    expect(faltaEnCampos({ n: "80", k: "8", semilla: "1", icc: "1.5" })).toMatch(/entre 0 y 1/);
  });

  it("la muestra guardada se dibuja con sus elegidos, el reemplazo y el margen con ICC", () => {
    const html = renderToStaticMarkup(
      <MuestraRuralVista muestra={normalizarMuestraRural(crudo)} leida ocupado={false} error={null} soloRurales={false} centros={[]} onSeleccionar={() => undefined} onQuitar={() => undefined} />,
    );
    expect(html).toContain("Muestra rural");
    expect(html).toContain("Olmos y 1 más");
    expect(html).toContain("Con certeza");
    expect(html).toContain("Reemplazo: El Paraiso");
    expect(html).toContain("±24.1 pp");
    expect(html).toContain("margen con ICC 0.05");
    expect(html).toContain("Volver a seleccionar");
    expect(html).not.toContain("El Paraiso</span><span class=\"hr-pcapa-num\"><b>0");
  });
});

import { describe, expect, it } from "vitest";

import { cruceDeDistritos, distritosDelEstudio, esElMismoDistrito } from "./cruceDeDistritos";

const fmt = (n: number) => n.toLocaleString("es-PE");

/**
 * `0 >= 0` es `true`, y de ahí salía «Hojas de Ruta y Kobo coinciden» en verde
 * sobre un cruce que no existe. Cuarta aparición de la misma veta en tres
 * ticks; ésta es la más barata de escribir por accidente.
 */
describe("el cruce de distritos no coincide si no hay distritos", () => {
  it("sin distritos no declara coincidencia ni se pinta ready", () => {
    const v = cruceDeDistritos(0, 0, fmt);
    expect(v.valor).not.toMatch(/0 de 0/);
    expect(v.pista).not.toMatch(/coinciden/i);
    expect(v.tono).toBe("warning");
  });

  it("con distritos y todos alineados SI coinciden — el control discrimina", () => {
    const v = cruceDeDistritos(12, 12, fmt);
    expect(v.valor).toBe("12 de 12");
    expect(v.pista).toMatch(/coinciden/i);
    expect(v.tono).toBe("ready");
  });

  it("con distritos y cobertura incompleta avisa", () => {
    const v = cruceDeDistritos(9, 12, fmt);
    expect(v.pista).toMatch(/Revisar cobertura/);
    expect(v.tono).toBe("warning");
  });

  it("alineados de más siguen contando como coincidencia", () => {
    // Kobo puede traer un distrito que la ruta no lista; el `>=` original lo
    // trataba como cuadre y eso NO cambia: la reparación es sólo sobre el cero.
    expect(cruceDeDistritos(13, 12, fmt).tono).toBe("ready");
  });
});

describe("los distritos salen del estudio", () => {
  const ate = { kobo_code: "ate", kobo_label: "Ate", ubigeo: "150103", distrito: "ATE" };

  it("sin cruce declarado ni muestra no hay distritos", () => {
    expect(distritosDelEstudio([], [])).toEqual([]);
    expect(distritosDelEstudio([], null)).toEqual([]);
  });

  it("sin cruce declarado usa los de la muestra, y el declarado manda", () => {
    const muestra = [{ ubigeo: "080801", distrito: "Espinar" }];
    expect(distritosDelEstudio([], muestra).map((d) => d.ubigeo)).toEqual(["080801"]);
    expect(distritosDelEstudio([ate], muestra)).toEqual([ate]);
  });

  it("empareja por código, por ubigeo o por nombre sin tildes, y no confunde distritos", () => {
    const fila = distritosDelEstudio([], [{ ubigeo: "080801", distrito: "JESÚS MARÍA" }])[0]!;
    expect(esElMismoDistrito(fila, { name: "080801" })).toBe(true);
    expect(esElMismoDistrito(fila, { name: "jm", label: "Jesus Maria" })).toBe(true);
    expect(esElMismoDistrito(fila, { name: "ate", label: "Ate" })).toBe(false);
    expect(esElMismoDistrito(ate, { name: "otro", label: "" })).toBe(false);
  });
});

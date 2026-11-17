import { describe, expect, it } from "vitest";
import { CIUDAD_SIN_INDICE, ciudadesDelCampo, ciudadVigente, type CiudadDelIndice } from "./ciudadesDelRecorrido";
import type { DistritoDelCampo } from "./modeloRecorrido";

const INDICE: CiudadDelIndice[] = [
  { codigo: "lima", nombre: "Lima y Callao", ubigeos: ["150101", "150115", "070101"] },
  { codigo: "0401", nombre: "Arequipa", ubigeos: ["040101", "040103"] },
  { codigo: "1401", nombre: "Chiclayo", ubigeos: ["140101", "140106"] },
];

function distrito(ubigeo: string, nombre: string, completas: number, pendientes: number, sinIniciar = 0): DistritoDelCampo {
  return { ubigeo, nombre, completas, subsanadas: 0, pendientes, sinIniciar, sinParte: 0, total: completas + pendientes };
}

describe("ciudadesDelCampo", () => {
  it("agrupa por ciudad, de más a menos UMP, y suma sus UMP", () => {
    const ciudades = ciudadesDelCampo([
      distrito("140106", "La Victoria", 1, 4, 2),
      distrito("150115", "La Victoria", 2, 3),
      distrito("040101", "Arequipa", 0, 5, 5),
      distrito("150101", "Lima", 3, 0),
    ], INDICE);
    expect(ciudades.map((ciudad) => ciudad.codigo)).toEqual(["lima", "0401", "1401"]);
    expect(ciudades.map((ciudad) => ciudad.total)).toEqual([8, 5, 5]);
    expect(ciudades[0]).toMatchObject({ nombre: "Lima y Callao", completas: 5, pendientes: 3, total: 8 });
    expect(ciudades[0].distritos.map((item) => item.ubigeo)).toEqual(["150115", "150101"]);
    // Dos distritos con el mismo nombre en ciudades distintas no se mezclan: se cruza por ubigeo.
    expect(ciudades[2]).toMatchObject({ nombre: "Chiclayo", sinIniciar: 2, total: 5 });
  });

  it("deja al final, en su propio grupo, el distrito que el índice no ubica", () => {
    const ciudades = ciudadesDelCampo([distrito("999999", "Fuera", 9, 0), distrito("150101", "Lima", 1, 0)], INDICE);
    expect(ciudades.map((ciudad) => ciudad.codigo)).toEqual(["lima", CIUDAD_SIN_INDICE]);
  });
});

describe("ciudadVigente", () => {
  const ciudades = ciudadesDelCampo([distrito("150101", "Lima", 3, 0), distrito("040101", "Arequipa", 0, 2), distrito("140101", "Chiclayo", 0, 1)], INDICE);

  it("con una sola ciudad no elige ninguna: el campo es esa ciudad", () => {
    expect(ciudadVigente(ciudadesDelCampo([distrito("040101", "Arequipa", 0, 2)], INDICE), "0401", null)).toBeNull();
  });

  it("toma la ciudad pedida y, si no es del estudio, la primera", () => {
    expect(ciudadVigente(ciudades, "1401", null)?.nombre).toBe("Chiclayo");
    expect(ciudadVigente(ciudades, "2001", null)?.nombre).toBe("Lima y Callao");
    expect(ciudadVigente(ciudades, null, null)?.nombre).toBe("Lima y Callao");
  });

  it("dentro de un distrito manda su ciudad aunque la dirección pida otra", () => {
    expect(ciudadVigente(ciudades, "lima", "040101")?.nombre).toBe("Arequipa");
  });
});

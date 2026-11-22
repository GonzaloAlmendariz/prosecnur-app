import { describe, expect, it } from "vitest";
import { normalizarTablero } from "../../modelo/normalizar";
import { bloqueDeTipo } from "./accionesBiblioteca";

const conTerritorio = normalizarTablero({
  schema: "tablero/v1",
  revision: 3,
  paginas: [],
  territorio: { variable: "M5_district", nivel: "distrito", ambitos: [{ codigo: "ate", ubigeo: "150103" }] },
});
const sinTerritorio = normalizarTablero({ schema: "tablero/v1", revision: 3, paginas: [] });

describe("bloque vacío desde la biblioteca", () => {
  it("el mapa de cobertura y las áreas ordenadas nacen con la pregunta territorial y se ven al añadirlos", () => {
    expect(bloqueDeTipo(conTerritorio, "mapa_cobertura").consulta).toMatchObject({ medida: "frecuencia", variables: ["M5_district"], cruce: null });
    expect(bloqueDeTipo(conTerritorio, "areas").consulta).toMatchObject({ medida: "frecuencia", variables: ["M5_district"] });
    // Con título propio: sin él se vería el nombre interno de la pregunta.
    expect(bloqueDeTipo(conTerritorio, "mapa_cobertura").aspecto.titulo).toBe("Casos por distrito");
    expect(bloqueDeTipo(conTerritorio, "areas").aspecto.titulo).toBe("Distrito por número de casos");
  });
  it("el mapa de resultado nace sin pregunta, y sin territorio declarado ningún mapa la trae", () => {
    expect(bloqueDeTipo(conTerritorio, "mapa_resultado").consulta).toBeNull();
    expect(bloqueDeTipo(sinTerritorio, "mapa_cobertura").consulta).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { territorioDePagina } from "../../modelo/bases";
import { normalizarTablero } from "../../modelo/normalizar";
import { bloqueDeTipo } from "./accionesBiblioteca";

const conTerritorio = normalizarTablero({
  schema: "tablero/v1",
  revision: 3,
  paginas: [],
  territorio: { variable: "M5_district", nivel: "distrito", ambitos: [{ codigo: "ate", ubigeo: "150103" }] },
});
/** El territorio de la base de la página donde cae el bloque (`territorioDePagina`). */
const TERRITORIO = territorioDePagina(conTerritorio, null);
const sinTerritorio = normalizarTablero({ schema: "tablero/v1", revision: 3, paginas: [] });

describe("bloque vacío desde la biblioteca", () => {
  it("el mapa de cobertura y las áreas ordenadas nacen con la pregunta territorial y se ven al añadirlos", () => {
    expect(bloqueDeTipo(conTerritorio, "mapa_cobertura", TERRITORIO).consulta).toMatchObject({ medida: "frecuencia", variables: ["M5_district"], cruce: null });
    expect(bloqueDeTipo(conTerritorio, "areas", TERRITORIO).consulta).toMatchObject({ medida: "frecuencia", variables: ["M5_district"] });
    // Con título propio: sin él se vería el nombre interno de la pregunta.
    // El título dice lo que el bloque muestra: el porcentaje de la muestra y, solo si el tablero publica los casos, los casos.
    expect(bloqueDeTipo(conTerritorio, "mapa_cobertura", TERRITORIO).aspecto.titulo).toBe("Distribución de la muestra por distrito");
    expect(bloqueDeTipo(conTerritorio, "areas", TERRITORIO).aspecto.titulo).toBe("Distrito por porcentaje de la muestra");
    const conCasos = { ...conTerritorio, mostrar_casos: true };
    expect(bloqueDeTipo(conCasos, "mapa_cobertura", TERRITORIO).aspecto.titulo).toBe("Casos por distrito");
    expect(bloqueDeTipo(conCasos, "areas", TERRITORIO).aspecto.titulo).toBe("Distrito por número de casos");
  });
  it("el mapa de resultado nace sin pregunta, y sin territorio declarado ningún mapa la trae", () => {
    expect(bloqueDeTipo(conTerritorio, "mapa_resultado", TERRITORIO).consulta).toBeNull();
    expect(bloqueDeTipo(sinTerritorio, "mapa_cobertura").consulta).toBeNull();
  });
});

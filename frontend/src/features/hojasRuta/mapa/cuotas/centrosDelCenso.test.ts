// Centros poblados del área elegidos desde el Censo 2017 y distritos con contorno común del IGN
// (checklist-distritos-rurales-fase1-2026-12-03, ítem 7 y Satipo).
import { describe, expect, it } from "vitest";

import { normalizarDistritosPeru, type CentroPoblado } from "../../../../api/hojasRutaCentrosPoblados";
import { avisoDeContorno } from "../territorio/BuscadorDistritosPeru";
import { buscarDistritosPeru } from "../territorio/distritosSinCiudad";
import { agregarCentros, filtrarCentrosDelCenso, nombreDeCentro } from "./modeloCentrosDelCenso";

const cp = (idccpp: string, nombre: string, area: CentroPoblado["area"]): CentroPoblado => ({ idccpp, codccpp: idccpp.slice(6), nombre, area, lon: -71.8, lat: -13.5, poblacion: null, viviendas: null, altitud: null, regionNatural: "" });
const CENTROS = [cp("0801040001", "SAN JERONIMO", "urbana"), cp("0801040003", "HUACCOTO", "rural"), cp("0801040002", "SANTA ROSA DE HUAYLLA", "rural")];

describe("centros del censo para el área", () => {
  it("escribe el nombre del censo como nombre propio", () => {
    expect(nombreDeCentro(CENTROS[2])).toBe("Santa Rosa de Huaylla");
    expect(nombreDeCentro({ nombre: "", idccpp: "0801040009" })).toBe("0801040009");
  });

  it("filtra por nombre sin tildes o por código, rurales primero", () => {
    expect(filtrarCentrosDelCenso(CENTROS, "").map((c) => c.idccpp)).toEqual(["0801040002", "0801040003", "0801040001"]);
    expect(filtrarCentrosDelCenso(CENTROS, "jerónimo").map((c) => c.idccpp)).toEqual(["0801040001"]);
    expect(filtrarCentrosDelCenso(CENTROS, "0003").map((c) => c.idccpp)).toEqual(["0801040003"]);
  });

  it("agrega con el código del censo, sin repetir y quitando las filas vacías", () => {
    const actuales = [{ codigo: "0801040003", nombre: "Huaccoto" }, { codigo: "", nombre: "" }, { codigo: "cp01", nombre: "Anexo" }];
    expect(agregarCentros(actuales, [CENTROS[1], CENTROS[2]])).toEqual([
      { codigo: "0801040003", nombre: "Huaccoto" },
      { codigo: "cp01", nombre: "Anexo" },
      { codigo: "0801040002", nombre: "Santa Rosa de Huaylla" },
    ]);
  });
});

describe("Satipo: Mazamari y Pangoa con el contorno común del IGN", () => {
  const indice = normalizarDistritosPeru({
    distritos: [
      { ubigeo: "120699", distrito: "MAZAMARI - PANGOA", provincia: "SATIPO", departamento: "JUNIN", contorno_comun: ["120604", "120606"] },
      { ubigeo: "120604", distrito: "MAZAMARI", provincia: "SATIPO", departamento: "JUNIN", contorno: "120699", contorno_nombre: "MAZAMARI - PANGOA" },
      { ubigeo: "120606", distrito: "PANGOA", provincia: "SATIPO", departamento: "JUNIN", contorno: "120699", contorno_nombre: "MAZAMARI - PANGOA" },
      { ubigeo: "120601", distrito: "SATIPO", provincia: "SATIPO", departamento: "JUNIN" },
    ],
  });

  it("cada uno sale en el buscador con su ubigeo y el contorno que lo dibuja", () => {
    const mapa = new Map(indice.map((d) => [d.ubigeo, d] as const));
    expect(buscarDistritosPeru(mapa, "pangoa").map((d) => d.ubigeo)).toEqual(["120606", "120699"]);
    expect(mapa.get("120604")?.contorno).toBe("120699");
    expect(mapa.get("120601")?.contorno).toBeUndefined();
  });

  it("el aviso dice que el contorno es de los dos y que la lista es solo del distrito", () => {
    const [comun, mazamari, , satipo] = indice;
    expect(avisoDeContorno(mazamari)).toBe("El IGN publica Mazamari y Pangoa con un solo contorno, sin límite definido entre ellos: el dibujado es el de los dos. La lista trae solo los centros poblados de este distrito.");
    expect(avisoDeContorno(comun)).toBe("Contorno común del IGN, sin límite definido entre Mazamari y Pangoa: la lista junta los centros poblados de los 2 distritos del censo.");
    expect(avisoDeContorno(satipo)).toBe("");
  });
});

describe("nombres de centros poblados en el mapa y la lista", async () => {
  const { nombreDelCentro } = await import("../territorio/centrosPoblados");
  it("como nombre propio, con números romanos y la mayúscula tras un paréntesis", () => {
    expect(nombreDelCentro({ nombre: "TUPAC AMARU II", codccpp: "0001" })).toBe("Túpac Amaru II");
    expect(nombreDelCentro({ nombre: "BELLO HORIZONTE (LAS PALMAS)", codccpp: "0003" })).toBe("Bello Horizonte (Las Palmas)");
    expect(nombreDelCentro({ nombre: "CAPILLA DE ÑAUPE", codccpp: "0006" })).toBe("Capilla de Ñaupe");
    expect(nombreDelCentro({ nombre: "", codccpp: "0009" })).toBe("0009");
  });
});

import { describe, expect, it } from "vitest";
import type { HojasRutaEstratoMuestral } from "../../../../api/hojasRuta";
import { disenoDelAtlas, gruposPorMacrorregion } from "./disenoDelAtlas";

const ciudad = (ciudad: string, condicion: "forzosa" | "sorteada" | "no_sorteada", rutas: number, macrorregion: string, pi = 1) =>
  ({ ciudad, etiqueta: ciudad, macrorregion, grupo: condicion === "forzosa" ? null : macrorregion, condicion, pi_ciudad: pi, rutas });

const estrato: HojasRutaEstratoMuestral = {
  modo: "provincia",
  rutas_minimas_ciudad: 6,
  regla: "",
  estratos: [{ estrato: "1501", etiqueta: "Lima", n_distritos: 1, poblacion: 1, rutas: 122 }],
  ciudades: [
    ciudad("1501", "forzosa", 122, "centro"),
    ciudad("0701", "forzosa", 13, "centro"),
    ciudad("0218", "sorteada", 11, "norte", 0.6),
    ciudad("0201", "no_sorteada", 0, "norte", 0.3),
  ],
  grupos: [],
  distritos: null,
};

const indice = [
  { codigo: "lima", ubigeos: ["150101", "070101"], poblacion: 10 },
  { codigo: "0218", ubigeos: ["021801"], poblacion: 3 },
  { codigo: "0201", ubigeos: ["020101"], poblacion: 2 },
  { codigo: "1601", ubigeos: ["160101"], poblacion: 4 },
];

describe("Territorio: el diseño en el atlas", () => {
  it("cuenta por provincia y une Lima y Callao en su ciudad del atlas", () => {
    const d = disenoDelAtlas(estrato, indice, [{ n_used: 8 }, { n_used: 0 }, { n_used: 16 }]);
    expect(d?.conteo).toEqual({ fija: 2, aleatoria: 1, "no-seleccionada": 1 });
    // F5: la leyenda y el encabezado cuentan ciudades del mapa; Lima y Callao es una (con dos provincias) y la suma
    // de condiciones da las ciudades del mapa.
    expect(d?.ciudades).toEqual({ fija: 1, aleatoria: 1, "no-seleccionada": 1 });
    expect(d?.porCiudad.get("lima")).toMatchObject({ condicion: "fija", rutas: 135, provincias: 2 });
    expect(d?.porCiudad.get("0218")).toMatchObject({ condicion: "aleatoria", pi: 0.6 });
    expect(d?.porCiudad.get("0201")?.condicion).toBe("no-seleccionada");
    expect(d?.porCiudad.has("1601")).toBe(false);
    expect(d?.distritosConRuta).toBe(2);
    expect(d?.rutas).toBe(146);
  });

  it("agrupa por macrorregión con las visitadas primero", () => {
    const d = disenoDelAtlas(estrato, indice);
    expect(d?.distritosConRuta).toBeNull();
    const g = gruposPorMacrorregion(indice, d!);
    expect(g.map((x) => [x.macrorregion, x.ciudades.map((c) => c.codigo)])).toEqual([["norte", ["0218", "0201"]], ["centro", ["lima"]]]);
  });

  it("sin estrato provincia no hay diseño que mostrar", () => {
    expect(disenoDelAtlas(null, indice)).toBeNull();
  });
});

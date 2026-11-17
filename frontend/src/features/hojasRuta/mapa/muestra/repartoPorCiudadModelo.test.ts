import { describe, expect, it } from "vitest";
import type { HojasRutaEstratoMuestral } from "../../../../api/hojasRuta";
import type { FilaTamano } from "./motorTamano";
import { estratoVigente, repartoPorCiudad } from "./repartoPorCiudadModelo";

const fila = (ubigeo: string, distrito: string, nUsado: number): FilaTamano => ({ ubigeo, distrito, poblacion: 1000, nMinimo: 144, nUsado, margen: 0.4, margenObjetivo: 0.1, deff: 1 });

const estrato: HojasRutaEstratoMuestral = {
  modo: "provincia_lima_areas",
  rutas_minimas_ciudad: 6,
  regla: "",
  estratos: [
    { estrato: "1501-centro", etiqueta: "Lima Centro", n_distritos: 1, poblacion: 1, rutas: 2 },
    { estrato: "1501-norte", etiqueta: "Lima Norte", n_distritos: 1, poblacion: 1, rutas: 1 },
    { estrato: "0218", etiqueta: "Santa", n_distritos: 2, poblacion: 1, rutas: 2 },
  ],
  ciudades: [
    { ciudad: "1501", etiqueta: "Lima", macrorregion: "lima", grupo: null, condicion: "forzosa", pi_ciudad: 1, rutas: 3 },
    { ciudad: "0218", etiqueta: "Santa", macrorregion: "norte", grupo: "norte", condicion: "sorteada", pi_ciudad: 0.41, rutas: 2 },
    { ciudad: "0201", etiqueta: "Huaraz", macrorregion: "norte", grupo: "norte", condicion: "no_sorteada", pi_ciudad: 0.2, rutas: 0 },
  ],
  grupos: [],
  distritos: null,
};

describe("Muestra con estrato provincia: reparto por ciudad", () => {
  it("separa fijas, aleatorias y no seleccionadas, sin pintar como alarma los distritos sin ruta", () => {
    const r = repartoPorCiudad([
      fila("150101", "LIMA", 16), fila("150132", "SAN JUAN DE LURIGANCHO", 8),
      fila("021801", "CHIMBOTE", 16), fila("021809", "SANTA", 0),
      fila("020101", "HUARAZ", 0),
    ], estrato, 8);
    expect(r.fijas.map((c) => [c.nombre, c.rutas, c.entrevistas, c.distritos.length, c.sinRuta])).toEqual([["Lima", 3, 24, 2, 0]]);
    expect(r.fijas[0].areas).toEqual([{ etiqueta: "Lima Centro", rutas: 2 }, { etiqueta: "Lima Norte", rutas: 1 }]);
    expect(r.aleatorias.map((c) => [c.nombre, c.rutas, c.entrevistas, c.sinRuta, c.pi])).toEqual([["Chimbote (Santa)", 2, 16, 1, 0.41]]);
    expect(r.noVisitadas.map((c) => c.nombre)).toEqual(["Huaraz"]);
    expect(r.distritosConRuta).toBe(3);
  });

  it("rige solo con el mismo estrato y sin N por distrito", () => {
    expect(estratoVigente(estrato, "provincia_lima_areas", false)).toBe(estrato);
    expect(estratoVigente(estrato, "provincia", false)).toBeNull();
    expect(estratoVigente(estrato, "provincia_lima_areas", true)).toBeNull();
    expect(estratoVigente(null, "distrito", false)).toBeNull();
  });
});

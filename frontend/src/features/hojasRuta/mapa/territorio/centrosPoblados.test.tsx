import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { normalizarCentrosPoblados } from "../../../../api/hojasRutaCentrosPoblados";
import { CAPAS_DENTRO, capaDelLienzo } from "./capaDentro";
import { cajaDeCentro, ordenarCentros, RADIO_MAX, RADIO_MIN, radioDeCentro, resumirCentros, type CentroEnMapa } from "./centrosPoblados";
import { cajaDelFoco, claveFoco } from "./focoDistrito";
import { PanelCentrosPoblados } from "./PanelCentrosPoblados";
import { buscarDistritosPeru } from "./distritosSinCiudad";
import { SelectorCapaDentro } from "./SelectorCapaDentro";

const c = (codccpp: string, nombre: string, area: "urbana" | "rural", poblacion: number | null = null, regionNatural = ""): CentroEnMapa => ({
  idccpp: `140308${codccpp}`, codccpp, nombre, area, lon: -79.7, lat: -6, x: 100, y: 200, poblacion, viviendas: poblacion === null ? null : Math.ceil(poblacion / 4), altitud: poblacion === null ? null : 180, regionNatural,
});

describe("centros poblados del distrito", () => {
  it("el normalizador descarta filas sin código o sin coordenadas", () => {
    const r = normalizarCentrosPoblados({
      ok: [true], ubigeo: ["140308"], distrito: ["OLMOS"],
      centros: [
        { idccpp: ["1403080001"], codccpp: ["0001"], nombre: ["OLMOS"], area: ["urbana"], lon: [-79.7], lat: [-5.9] },
        { idccpp: "14030800", nombre: "CORTO", lon: -79, lat: -5 },
        { idccpp: "1403080004", nombre: "SIN COORDENADAS", area: "rural" },
      ],
      alerts: [],
    });
    expect(r.ok).toBe(true);
    expect(r.centros.map((x) => x.nombre)).toEqual(["OLMOS"]);
    expect(r.aviso).toBeNull();
    const fuera = normalizarCentrosPoblados({ ok: false, centros: [], alerts: [{ message: "El distrito no figura en la capa." }] });
    expect(fuera.aviso).toBe("El distrito no figura en la capa.");
  });

  it("el normalizador lee población, viviendas, altitud y región natural, y un NA del motor queda sin dato", () => {
    const r = normalizarCentrosPoblados({
      ok: true,
      centros: [
        { idccpp: "1403080001", nombre: "OLMOS", area: "urbana", lon: -79.7, lat: -5.9, poblacion: 10553, viviendas: 3180, altitud: 175, region_natural: "Chala" },
        { idccpp: "1403080002", nombre: "EL VIRREY", area: "rural", lon: -79.6, lat: -5.8, poblacion: "NA", viviendas: "NA", altitud: "NA" },
      ],
    });
    expect(r.centros[0]).toMatchObject({ poblacion: 10553, viviendas: 3180, altitud: 175, regionNatural: "Chala" });
    expect(r.centros[1]).toMatchObject({ poblacion: null, viviendas: null, altitud: null, regionNatural: "" });
  });

  it("los más poblados van primero; sin dato al final y los empates por código", () => {
    const orden = ordenarCentros([c("0120", "SEÑOR CAUTIVO", "rural", 40), c("0004", "LAS ANIMAS", "rural", null), c("0001", "OLMOS", "urbana", 10553), c("0009", "EL PARAISO", "rural", 40)]);
    expect(orden.map((x) => x.codccpp)).toEqual(["0001", "0009", "0120", "0004"]);
  });

  it("el área del símbolo es proporcional a la población, con piso para los vacíos", () => {
    expect(radioDeCentro(10000, 10000)).toBe(RADIO_MAX);
    // Un cuarto de la población: la mitad del radio (área a un cuarto).
    expect(radioDeCentro(2500, 10000)).toBeCloseTo(RADIO_MAX / 2);
    expect(radioDeCentro(1, 10000)).toBe(RADIO_MIN);
    expect(radioDeCentro(0, 10000)).toBe(RADIO_MIN);
    expect(radioDeCentro(null, 10000)).toBe(RADIO_MIN);
  });

  it("el resumen reparte la población por área y región sin perder ni duplicar habitantes", () => {
    const r = resumirCentros([c("0001", "OLMOS", "urbana", 900, "Chala"), c("0002", "A", "rural", 80, "Yunga marítima"), c("0003", "B", "rural", 20, "Chala"), c("0004", "C", "rural", 0, "Chala"), c("0005", "D", "rural", null)]);
    expect(r.centros).toBe(5);
    expect(r.poblacion).toBe(1000);
    expect(r.conDato).toBe(4);
    expect(r.sinPoblacion).toBe(2);
    expect(r.porArea).toEqual([{ area: "urbana", centros: 1, poblacion: 900 }, { area: "rural", centros: 4, poblacion: 100 }]);
    expect(r.porArea.reduce((s, a) => s + a.poblacion, 0)).toBe(r.poblacion);
    // De la costa hacia arriba: Chala antes que Yunga marítima.
    expect(r.porRegion.map((x) => x.region)).toEqual(["Chala", "Yunga marítima"]);
    expect(r.porRegion[0]).toEqual({ region: "Chala", centros: 3, poblacion: 920 });
  });

  it("la capa existe en el selector, pinta las manzanas limpias y su foco encuadra el punto", () => {
    expect(CAPAS_DENTRO.map(([k]) => k)).toContain("centros");
    expect(capaDelLienzo("centros")).toBe("manzanas");
    const caja = cajaDeCentro({ x: 1000, y: 2000 });
    expect(caja).toEqual([-500, 500, 2500, 3500]);
    const foco = { tipo: "centro", id: "1403080001", caja } as const;
    expect(claveFoco(foco)).toBe("centro:1403080001");
    expect(cajaDelFoco(foco, [], [])).toEqual(caja);
  });

  it("el panel da la población del distrito, su reparto y la lista de mayor a menor", () => {
    const html = renderToStaticMarkup(<PanelCentrosPoblados estado={{ centros: [c("0004", "LAS ANIMAS", "rural", 100, "Chala"), c("0001", "OLMOS", "urbana", 900, "Chala"), c("0007", "PAMPA", "rural", 0, "Chala")], cargando: false, aviso: null }} />);
    expect(html).toContain("habitantes censados");
    expect(html).toContain("1,000");
    expect(html).toContain("Población por área");
    expect(html).toContain("900 (90.0 %)");
    expect(html).toContain("Por región natural");
    expect(html).toContain("Rural, 180 m s. n. m.");
    expect(html).toContain("1 centro poblado tiene viviendas pero ninguna persona censada.");
    expect(html.indexOf("Olmos")).toBeLessThan(html.indexOf("Las Animas"));
    // Sin población en el directorio, el panel no inventa cifras ni bloques.
    const sin = renderToStaticMarkup(<PanelCentrosPoblados estado={{ centros: [c("0001", "OLMOS", "urbana")], cargando: false, aviso: null }} />);
    expect(sin).not.toContain("Población por área");
    expect(sin).toContain("Sin dato");
  });

  it("el panel lista los centros con su código y área, y el vacío dice la causa", () => {
    const html = renderToStaticMarkup(<PanelCentrosPoblados estado={{ centros: [c("0004", "LAS ANIMAS", "rural"), c("0001", "OLMOS", "urbana")], cargando: false, aviso: null }} />);
    expect(html).toContain("Centros poblados");
    expect(html).toContain("Censo 2017");
    // Los nombres del censo se muestran como nombre propio ("Las Animas", no "LAS ANIMAS").
    expect(html.indexOf("Olmos")).toBeLessThan(html.indexOf("Las Animas"));
    expect(html).not.toContain("LAS ANIMAS");
    expect(html).toContain("Urbana");
    expect(html).toContain("Rural");
    const vacio = renderToStaticMarkup(<PanelCentrosPoblados estado={{ centros: [], cargando: false, aviso: "El distrito no figura en la capa de centros poblados del Censo 2017." }} />);
    expect(vacio).toContain("Sin centros poblados");
    expect(vacio).toContain("no figura en la capa");
  });
});

describe("distritos fuera de las ciudades del atlas", () => {
  const indice = new Map([
    ["140308", { ubigeo: "140308", distrito: "OLMOS", provincia: "LAMBAYEQUE", departamento: "LAMBAYEQUE" }],
    ["150106", { ubigeo: "150106", distrito: "CARABAYLLO", provincia: "LIMA", departamento: "LIMA" }],
    ["080901", { ubigeo: "080901", distrito: "SANTO TOMAS", provincia: "CHUMBIVILCAS", departamento: "CUSCO" }],
  ]);
  it("el buscador encuentra por nombre sin tildes o por ubigeo, y pide al menos dos letras", () => {
    expect(buscarDistritosPeru(indice, "olm").map((d) => d.ubigeo)).toEqual(["140308"]);
    expect(buscarDistritosPeru(indice, "santo tomás").map((d) => d.ubigeo)).toEqual(["080901"]);
    expect(buscarDistritosPeru(indice, "1501").map((d) => d.ubigeo)).toEqual(["150106"]);
    expect(buscarDistritosPeru(indice, "o")).toEqual([]);
  });
  it("el selector de un distrito sin manzanas solo ofrece Centros poblados", () => {
    const html = renderToStaticMarkup(<SelectorCapaDentro capa="centros" onCapa={() => undefined} sinManzanas />);
    expect(html).toContain("Centros poblados");
    expect(html).not.toContain("Manzanas");
    // El mismo selector con manzanas sí las ofrece: la prueba no pasa por ausencia.
    expect(renderToStaticMarkup(<SelectorCapaDentro capa="centros" onCapa={() => undefined} />)).toContain("Manzanas");
  });
});

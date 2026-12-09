import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { normalizarCentrosPoblados } from "../../../../api/hojasRutaCentrosPoblados";
import { CAPAS_DENTRO, capaDelLienzo } from "./capaDentro";
import { cajaDeCentro, ordenarCentros, type CentroEnMapa } from "./centrosPoblados";
import { cajaDelFoco, claveFoco } from "./focoDistrito";
import { PanelCentrosPoblados } from "./PanelCentrosPoblados";
import { buscarDistritosPeru } from "./distritosSinCiudad";
import { SelectorCapaDentro } from "./SelectorCapaDentro";

const c = (codccpp: string, nombre: string, area: "urbana" | "rural"): CentroEnMapa => ({
  idccpp: `140308${codccpp}`, codccpp, nombre, area, lon: -79.7, lat: -6, x: 100, y: 200,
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

  it("los urbanos van primero y luego por código del censo", () => {
    const orden = ordenarCentros([c("0120", "SEÑOR CAUTIVO", "rural"), c("0004", "LAS ANIMAS", "rural"), c("0001", "OLMOS", "urbana")]);
    expect(orden.map((x) => x.codccpp)).toEqual(["0001", "0004", "0120"]);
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

  it("normaliza la población y las viviendas del directorio, y deja null si faltan", () => {
    const r = normalizarCentrosPoblados({ ok: true, centros: [{ idccpp: "1403080001", nombre: "OLMOS", area: "urbana", lon: -79.7, lat: -5.98, poblacion: 14504, viviendas: 4167 }, { idccpp: "1403080002", nombre: "X", area: "rural", lon: -79.7, lat: -5.9 }] });
    expect(r.centros[0]).toMatchObject({ poblacion: 14504, viviendas: 4167 });
    expect(r.centros[1].poblacion).toBeNull();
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
    // Sin población del directorio no hay cifra de habitantes ni un 0 inventado.
    expect(html).not.toContain("habitantes");
    expect(html).toContain("Sin dato");
    const conPoblacion = renderToStaticMarkup(
      <PanelCentrosPoblados estado={{ centros: [{ ...c("0001", "OLMOS", "urbana"), poblacion: 14504 }, { ...c("0004", "LAS ANIMAS", "rural"), poblacion: 230 }], cargando: false, aviso: null }} />,
    );
    expect(conPoblacion).toContain("14,734");
    expect(conPoblacion).toContain("habitantes");
    expect(conPoblacion).toContain("14,504");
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

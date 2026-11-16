import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import { buildTerritorialMapProjection } from "../TerritorialRouteCoverageAtlas";
import { proyectarLonLat } from "../../../../hojasRuta/mapa/lienzo/camara";
import { cajaDe, type PiezasDistrito, type PiezaVia } from "../../../../hojasRuta/mapa/lienzo/piezas";
import {
  afinDeProyeccion,
  anchoAproximado,
  atribucionDeVias,
  construirCapaDeCalles,
  cubreCalles,
  FUENTE_GPS,
  grosores,
  metrosALonLat,
  metrosAVista,
  rotulosEnVista,
} from "./callesDelMapa";

// Dos GPS reales de San Juan de Lurigancho (~2 km entre sí): el encuadre de una jornada.
const GPS = [
  { lon: -77.0102, lat: -11.9804 },
  { lon: -76.9921, lat: -11.9921 },
];
const proyeccion = buildTerritorialMapProjection([], [], [], 36, GPS);
const afin = afinDeProyeccion(proyeccion);

function via(id: string, rango: 1 | 2 | 3, nombre: string, puntos: number[]): PiezaVia {
  const anillos = [puntos];
  return { ubigeo: "150132", rango, nombre, id, longitudM: 0, anillos, caja: cajaDe(anillos) };
}

function distrito(vias: PiezaVia[], fuenteCalles: string | null = "inei_2017"): PiezasDistrito {
  return { ubigeo: "150132", nombre: "San Juan de Lurigancho", caja: [-3000, -6000, 3000, 0], manzanas: [], vias, zonas: [], fuenteCalles };
}

describe("metros de la geometría v2 en el viewBox de Monitoreo", () => {
  test("un GPS cae donde cae su lon/lat: la geometría y los puntos coinciden", () => {
    for (const p of GPS) {
      const directo = proyeccion.project(p.lon, p.lat);
      const [x, y] = proyectarLonLat(p.lon, p.lat);
      const [vx, vy] = metrosAVista(afin, x, y);
      // proyectarLonLat redondea al metro: el desvío no pasa de medio metro por eje.
      const unMetro = Math.abs(afin.bx);
      expect(Math.abs(vx - directo.x)).toBeLessThanOrEqual(unMetro);
      expect(Math.abs(vy - directo.y)).toBeLessThanOrEqual(unMetro);
    }
  });

  test("metros → viewBox es exactamente la proyección de su lon/lat", () => {
    const ll = metrosALonLat(-2150, -5530);
    const p = proyeccion.project(ll.lon, ll.lat);
    const [vx, vy] = metrosAVista(afin, -2150, -5530);
    expect(vx).toBeCloseTo(p.x, 6);
    expect(vy).toBeCloseTo(p.y, 6);
  });

  test("el norte queda arriba: más metros hacia el sur es más abajo en el viewBox", () => {
    expect(afin.by).toBeGreaterThan(0);
    expect(afin.bx).toBeGreaterThan(0);
  });
});

describe("cobertura y atribución", () => {
  test("solo Lima y Callao traen calles", () => {
    expect(cubreCalles("150132")).toBe(true);
    expect(cubreCalles("070101")).toBe(true);
    expect(cubreCalles("040101")).toBe(false);
    expect(cubreCalles("130101")).toBe(false);
    expect(cubreCalles(null)).toBe(false);
  });

  test("la atribución nombra la fuente que sirvió las vías", () => {
    expect(atribucionDeVias([distrito([], "inei_2017")], true)).toBe("vías INEI 2017");
    expect(atribucionDeVias([distrito([], "osm")], true)).toBe("vías OpenStreetMap");
    expect(atribucionDeVias([distrito([], "inei_2017"), distrito([], "osm")], true)).toBe("vías INEI 2017 y OpenStreetMap");
  });

  test("sin vías dibujadas, o sin fuente declarada, no se atribuye nada", () => {
    expect(atribucionDeVias([distrito([], "inei_2017")], false)).toBe("");
    expect(atribucionDeVias([distrito([], null)], true)).toBe("");
    expect(atribucionDeVias([], true)).toBe("");
  });

  test("el GPS no supone la plataforma", () => {
    expect(FUENTE_GPS).not.toMatch(/kobo/i);
  });

  test("ningún mapa de Monitoreo territorial atribuye a Kobo ni da OpenStreetMap por sentado", () => {
    const archivos = [
      "../control/RecorridoTab.tsx",
      "../recorrido/RecorridoGps.tsx",
      "../recorrido/MapaDelRecorrido.tsx",
      "../avance/MapaDeCasos.tsx",
      "../modelo/MapaDeLaMuestra.tsx",
      "../control/MapaDeMovimientos.tsx",
    ];
    for (const archivo of archivos) {
      const fuente = readFileSync(resolve(__dirname, archivo), "utf8");
      // Lo que se pinta (JSX y literales), no los comentarios.
      const sinComentarios = fuente.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
      expect(sinComentarios, archivo).not.toMatch(/GPS de Kobo|calles OpenStreetMap|"OpenStreetMap"/);
    }
  });
});

describe("capa de calles", () => {
  const avenida = via("a1", 2, "AV. GRAN CHIMU", [-2100, -4800, -1200, -4800, -300, -4800]);
  const jiron = via("j1", 1, "JR. LOS ANDES", [-1200, -5400, -1200, -4300]);

  test("un tramo que llega en dos distritos se dibuja una vez", () => {
    const capa = construirCapaDeCalles([distrito([avenida]), distrito([avenida, jiron])], afin, [0, 0, 1000, 620]);
    expect(capa.piezas.map((v) => v.id).sort()).toEqual(["a1", "j1"]);
    expect(capa.vias[2]).toMatch(/^M/);
    expect(capa.vias[3]).toBe("");
  });

  test("lo que cae fuera del recorte no se dibuja", () => {
    const lejos = via("lejos", 3, "VIA EXPRESA", [40000, 40000, 41000, 40000]);
    const capa = construirCapaDeCalles([distrito([avenida, lejos])], afin, [0, 0, 1000, 620]);
    expect(capa.piezas.map((v) => v.id)).toEqual(["a1"]);
  });

  test("los jirones aparecen con zoom; las avenidas siempre", () => {
    expect(grosores(0.1, 1).map((g) => g.rango)).toEqual([2, 3]);
    expect(grosores(0.5, 1).map((g) => g.rango)).toEqual([1, 2, 3]);
    // Más cerca, más grueso en pantalla (hasta su techo).
    const [lejos] = grosores(0.1, 1).filter((g) => g.rango === 2);
    const [cerca] = grosores(0.5, 1).filter((g) => g.rango === 2);
    expect(cerca.relleno).toBeGreaterThan(lejos.relleno);
  });

  test("la avenida lleva su nombre legible sobre su trazo, dentro de la vista", () => {
    const capa = construirCapaDeCalles([distrito([avenida, jiron])], afin, [0, 0, 1000, 620]);
    const rotulos = rotulosEnVista(capa, afin, { x: 0, y: 0, ancho: 1000, alto: 620 }, { ancho: 1000, alto: 620 }, anchoAproximado);
    const av = rotulos.find((r) => r.clave === "AV. GRAN CHIMU");
    expect(av?.texto).toBe("Av. Gran Chimu");
    expect(av && Math.abs(av.grados)).toBeLessThan(1);
    const [, yVia] = metrosAVista(afin, -1200, -4800);
    expect(av && Math.abs(av.y - yVia)).toBeLessThan(1);
    for (const r of rotulos) {
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.x).toBeLessThanOrEqual(1000);
    }
  });

  test("un nombre no se pone sobre un punto del mapa", () => {
    const capa = construirCapaDeCalles([distrito([avenida])], afin, [0, 0, 1000, 620]);
    const libres = rotulosEnVista(capa, afin, { x: 0, y: 0, ancho: 1000, alto: 620 }, { ancho: 1000, alto: 620 }, anchoAproximado);
    expect(libres.length).toBeGreaterThan(0);
    const ocupadas = libres.map((r) => ({ x: r.x - 60, y: r.y - 12, w: 120, h: 24 }));
    const conPuntos = rotulosEnVista(capa, afin, { x: 0, y: 0, ancho: 1000, alto: 620 }, { ancho: 1000, alto: 620 }, anchoAproximado, ocupadas);
    for (const r of conPuntos) for (const o of ocupadas) expect(Math.abs(r.x - (o.x + 60)) > 60 || Math.abs(r.y - (o.y + 12)) > 12).toBe(true);
  });
});

describe("pedido de la geometría", () => {
  test("fuera de Lima y Callao no se pide nada ni queda cargando", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { createElement } = await import("react");
    const { useCallesDelMapa } = await import("./useCallesDelMapa");
    const leer = (ubigeos: string[]) => {
      let visto: ReturnType<typeof useCallesDelMapa> | null = null;
      function Sonda() {
        visto = useCallesDelMapa(ubigeos);
        return null;
      }
      renderToStaticMarkup(createElement(Sonda));
      return visto as unknown as ReturnType<typeof useCallesDelMapa>;
    };
    const arequipa = leer(["040101", "040102"]);
    expect(arequipa).toMatchObject({ cargando: false, fueraDeCobertura: true, distritos: [] });
    const lima = leer(["150132"]);
    expect(lima).toMatchObject({ cargando: true, fueraDeCobertura: false });
  });
});

// @vitest-environment happy-dom
/**
 * Contornos del mapa en la app: se piden con el territorio guardado solo si la página tiene un
 * mapa, una vez por territorio (Datos y Diseño comparten la lectura), y un error llega en llano.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GeoDelTablero } from "../modelo/geo";
import type { Pagina, Territorio } from "../modelo/tipos";

const geo = vi.fn<(nivel?: string) => Promise<GeoDelTablero>>();
vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroGeo: (nivel?: string) => geo(nivel),
}));

// Las preguntas de lugar del estudio, para el tablero sin territorio guardado (`territorioDelEstudio.ts`).
const lugares = vi.fn<() => Promise<{ baseDatos: string; lugares: unknown[]; desmarcadas: string[]; candidatas: unknown[] }>>();
vi.mock("../../../../api/territorio", async (original) => ({
  ...(await original<typeof import("../../../../api/territorio")>()),
  apiTerritorioDelEstudio: () => lugares(),
}));

const { ErrorDeTerritorio } = await import("../../../../api/dashboardTablero");
const { olvidarGeo, pedirGeo, useGeoDelTablero } = await import("./geoDelTablero");

const contornos: GeoDelTablero = { nivel: "distrito", procedencia: null, vista: [-77.2, -12.2, -76.8, -11.9], areas: [], territorio: null, avisos: [] };
const territorio: Territorio = { variable: "M5_district", nivel: "distrito", ambitos: [{ codigo: "ate", ubigeo: "150103" }] };
const bloque = (tipo: Pagina["bloques"][number]["tipo"]) => ({
  id: `b-${tipo}`, tipo, posicion: { col: 0, fila: 0, ancho: 6, alto: 6 }, consulta: null, aspecto: {}, interaccion: {}, animacion: {},
});
const conMapa: Pagina = { id: "p1", nombre: "Territorio", icono: "", base_datos: null, filtro: null, bloques: [bloque("mapa_cobertura")] };
const sinMapa: Pagina = { id: "p2", nombre: "Resumen", icono: "", base_datos: null, filtro: null, bloques: [bloque("barras")] };

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  geo.mockReset();
  lugares.mockReset();
  lugares.mockResolvedValue({ baseDatos: "", lugares: [], desmarcadas: [], candidatas: [] });
  olvidarGeo();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

let visto: ReturnType<typeof useGeoDelTablero> | null = null;
function Sonda({ t, p }: { t: Territorio | null; p: Pagina }) {
  visto = useGeoDelTablero(t, p);
  return null;
}
const montar = async (t: Territorio | null, p: Pagina) => {
  await act(async () => {
    root.render(<Sonda t={t} p={p} />);
  });
  await act(async () => {
    await Promise.resolve();
  });
};

describe("contornos del mapa en la app", () => {
  it("sin territorio guardado, los pide con la única pregunta de lugar del estudio que tiene ubigeos", async () => {
    geo.mockResolvedValue(contornos);
    lugares.mockResolvedValue({
      baseDatos: "",
      lugares: [{ variable: "M5_district", etiqueta: "Distrito", nivel: "distrito", origen: "formulario", opciones: [{ codigo: "ate", etiqueta: "Ate", ubigeo: "150103", area: null, zona: null, estado: "con_area", sugerido: null }], conArea: 1, total: 1, zonas: [] }],
      desmarcadas: [],
      candidatas: [],
    });
    await montar(null, conMapa);
    await act(async () => {
      await Promise.resolve();
    });
    expect(geo).toHaveBeenCalledWith("distrito");
    expect(visto).toEqual({ geo: contornos });
  });

  it("no los pide si la página no tiene mapa, o si no hay territorio guardado ni pregunta de lugar en el estudio", async () => {
    await montar(territorio, sinMapa);
    expect(visto).toEqual({ geo: null });
    await montar(null, conMapa);
    expect(visto).toEqual({ geo: null });
    expect(geo).not.toHaveBeenCalled();
  });

  it("los pide una vez por territorio, con su nivel, y los entrega a la vista", async () => {
    geo.mockResolvedValue(contornos);
    await montar(territorio, conMapa);
    expect(visto).toEqual({ geo: contornos });
    await pedirGeo({ ...territorio });
    expect(geo).toHaveBeenCalledTimes(1);
    expect(geo).toHaveBeenCalledWith("distrito");
    await pedirGeo({ ...territorio, ambitos: [...territorio.ambitos, { codigo: "sjl", ubigeo: "150132" }] });
    expect(geo).toHaveBeenCalledTimes(2);
  });

  it("un error llega con su causa en llano y no se guarda: la siguiente vista lo intenta otra vez", async () => {
    geo.mockRejectedValueOnce(new ErrorDeTerritorio("x", "sin_cartografia", {}));
    await montar(territorio, conMapa);
    expect(visto).toEqual({ geo: null, errorDeGeo: "Ninguna opción tiene contorno en la cartografía disponible para este nivel." });
    geo.mockResolvedValue(contornos);
    await expect(pedirGeo(territorio)).resolves.toBe(contornos);
    expect(geo).toHaveBeenCalledTimes(2);
  });
});

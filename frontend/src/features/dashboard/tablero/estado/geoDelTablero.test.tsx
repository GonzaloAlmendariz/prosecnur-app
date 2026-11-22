// @vitest-environment happy-dom
/**
 * Contornos del mapa en la app: se piden con el territorio guardado solo si la página tiene un
 * mapa, una vez por territorio (Datos y Diseño comparten la lectura), y un error llega en llano.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { GeoDelTablero } from "../modelo/geo";
import type { Pagina, Tablero } from "../modelo/tipos";

const geo = vi.fn<(nivel?: string) => Promise<GeoDelTablero>>();
vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroGeo: (nivel?: string) => geo(nivel),
}));

const { ErrorDeTerritorio } = await import("../../../../api/dashboardTablero");
const { olvidarGeo, pedirGeo, useGeoDelTablero } = await import("./geoDelTablero");

const contornos: GeoDelTablero = { nivel: "distrito", procedencia: null, vista: [-77.2, -12.2, -76.8, -11.9], areas: [], territorio: null, avisos: [] };
const territorio: NonNullable<Tablero["territorio"]> = { variable: "M5_district", nivel: "distrito", ambitos: [{ codigo: "ate", ubigeo: "150103" }] };
const bloque = (tipo: Pagina["bloques"][number]["tipo"]) => ({
  id: `b-${tipo}`, tipo, posicion: { col: 0, fila: 0, ancho: 6, alto: 6 }, consulta: null, aspecto: {}, interaccion: {}, animacion: {},
});
const conMapa: Pagina = { id: "p1", nombre: "Territorio", icono: "", filtro: null, bloques: [bloque("mapa_cobertura")] };
const sinMapa: Pagina = { id: "p2", nombre: "Resumen", icono: "", filtro: null, bloques: [bloque("barras")] };

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  geo.mockReset();
  olvidarGeo();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

let visto: ReturnType<typeof useGeoDelTablero> | null = null;
function Sonda({ t, p }: { t: Tablero["territorio"] | null; p: Pagina }) {
  visto = useGeoDelTablero(t, p);
  return null;
}
const montar = async (t: Tablero["territorio"] | null, p: Pagina) => {
  await act(async () => {
    root.render(<Sonda t={t} p={p} />);
  });
  await act(async () => {
    await Promise.resolve();
  });
};

describe("contornos del mapa en la app", () => {
  it("no los pide si la página no tiene mapa o el tablero no declara territorio", async () => {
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

// @vitest-environment happy-dom
/**
 * Un mapa de otra base se dibuja con los contornos del territorio de la suya. Caso medido: la página es de la base
 * principal, cuyo territorio parte Lima (Lima Metropolitana apunta a la provincia 1501); el mapa de la madre es de la
 * base de crianza, donde "Lima" apunta al departamento 15. Con la geo de la página, Lima salía partida y Lima
 * Metropolitana sin pintar; con la de su base, Lima va entera.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AreaDelMapa, GeoDelTablero } from "../modelo/geo";
import type { Bloque, Pagina, Tablero, Territorio } from "../modelo/tipos";
import { tableroVacio } from "../modelo/normalizar";
import { basesDeLosMapas } from "../modelo/bases";
import { contextosDePagina } from "../modelo/contratoVista";

const geo = vi.fn<(nivel?: string, base?: string | null) => Promise<GeoDelTablero>>();
vi.mock("../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../api/dashboardTablero")>()),
  apiTableroGeo: (nivel?: string, base?: string | null) => geo(nivel, base),
}));

const { olvidarGeo, useGeoDeLasBases, geoDeLasBasesLista } = await import("./geoDelTablero");

const area = (ubigeo: string, extra: Partial<AreaDelMapa> = {}): AreaDelMapa => ({
  ubigeo, nombre: ubigeo, estudio: true, codigo: null, contorno: "limite", centro: null, anillos: [[0, 0, 1, 0, 1, 1]], ...extra,
});
const geoDe = (areas: AreaDelMapa[]): GeoDelTablero => ({ nivel: "departamento", procedencia: null, vista: [-1, -1, 1, 1], areas, territorio: null, avisos: [] });
// La geo de la base principal parte Lima; la de crianza la trae entera.
const geoPrincipal = geoDe([area("1501", { parteDe: "15" }), area("15", { parteDe: "15" })]);
const geoCrianza = geoDe([area("15")]);

const territorioPrincipal: Territorio = { variable: "dep", nivel: "departamento", ambitos: [{ codigo: "15", ubigeo: "1501" }, { codigo: "16", ubigeo: "15" }] };
const territorioCrianza: Territorio = { variable: "dep_madre", nivel: "departamento", ambitos: [{ codigo: "1", ubigeo: "15" }] };

const mapa = (id: string, base: string | null): Bloque =>
  ({ id, tipo: "mapa_resultado", posicion: { col: 0, fila: 0, ancho: 6, alto: 6 }, consulta: base ? { base_datos: base } : null, aspecto: {}, interaccion: {}, animacion: {} }) as unknown as Bloque;

const tablero: Tablero = (() => {
  const t = tableroVacio();
  return { ...t, bases: { ...t.bases, predeterminada: "principal" }, territorio: { principal: territorioPrincipal, datos_crianza: territorioCrianza } };
})();
const pagina: Pagina = { id: "familia", nombre: "Familia", icono: "", base_datos: null, filtro: null, bloques: [mapa("propio", null), mapa("madre", "datos_crianza")] };

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  geo.mockReset();
  geo.mockImplementation((_n, base) => Promise.resolve(base === "datos_crianza" ? geoCrianza : geoPrincipal));
  olvidarGeo();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

let visto: ReturnType<typeof useGeoDeLasBases> | null = null;
function Sonda() {
  visto = useGeoDeLasBases(tablero, pagina, null);
  return null;
}

describe("contornos de un mapa de otra base", () => {
  it("la página pide aparte la base de cada mapa que no es la suya", () => {
    expect(basesDeLosMapas(tablero, pagina, null)).toEqual(["datos_crianza"]);
  });

  it("el mapa de la madre se dibuja con la geo de crianza, con Lima entera", async () => {
    await act(async () => {
      root.render(<Sonda />);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(geo).toHaveBeenCalledWith("departamento", "datos_crianza");
    expect(visto && geoDeLasBasesLista(visto)).toBe(true);
    const contexto = contextosDePagina({ tablero, filtro: [], modo: "lector", movimientoReducido: true, pagina, geo: geoPrincipal, bases: { activa: null, varias: true, geo: visto ?? {} } });
    const lima = (b: Bloque) => contexto(b).geo?.areas.filter((a) => a.ubigeo.startsWith("15")) ?? [];
    expect(lima(pagina.bloques[1])).toEqual([area("15")]);
    expect(lima(pagina.bloques[1])[0].parteDe).toBeUndefined();
    // El mapa de la base principal sigue partiendo Lima.
    expect(lima(pagina.bloques[0]).map((a) => a.ubigeo)).toEqual(["1501", "15"]);
  });
});

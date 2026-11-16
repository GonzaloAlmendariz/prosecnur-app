// @vitest-environment happy-dom
/**
 * N1 (séptima ronda, 16/11), en la ficha montada: el caso 26509bbc (P316, 23/06, "R66") decía "El formulario no figura
 * entre los casos de la UMP R66 del corte" porque se pedía `casos-ump?ump=R66`. El motor lo agrupa en la UMP 66, la de
 * su manzana de reemplazo; la ficha lo encuentra ahí y lo rotula "R66.1".
 */
import { StrictMode, act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CasoDeUmpConGps, CasosDeUmp } from "../../../../../api/monitoreoCasosUmp";
import { anotarManzana, type ManzanaDeLaMuestra } from "./gpsJornadaModel";
import { vaciarCasosDeUmp } from "../recorrido/casosDeUmpEnCache";

const pedidas: string[] = [];
const ID = "26509bbc-ecf3-4694-b8ad-d59a21c9206e";
const REEMPLAZO_66 = "150117028000180";

const caso: CasoDeUmpConGps = {
  id: ID, orden: 3, fechaIso: "2026-06-23", hora: "10:14", momento: "", duracionSegundos: 900, lat: -11.9, lon: -77.0,
  gpsEstado: "geo_no_defendible", distanciaM: 40, idManzana: REEMPLAZO_66, manzana: "0180", tipoManzana: "reemplazo",
  aplicador: "P316", codigoPulso: "P316", sexo: "", edad: null, consentimiento: true, motivos: [], anulado: false, estado: "no_cuenta",
  distanciaPropiaM: 8303.2,
};

vi.mock("../../../../../api/monitoreoCasosUmp", () => ({
  getMonitoreoTerritorialCasosUmp: (ump: string): Promise<CasosDeUmp> => {
    pedidas.push(ump);
    // Lo que devuelve el motor sobre ACNURCG: por la UMP escrita no hay casos; por la de la manzana, nueve.
    const casos = ump === "66" ? [caso] : [];
    return Promise.resolve({ ump, fase: "field", casos, resumen: { total: casos.length, anulados: 0, conGps: casos.length } });
  },
}));

vi.mock("./useCartografiaDeManzanas", () => ({
  useCartografiaDeManzanas: () => ({ manzanas: new Map(), piezas: [], cargando: false }),
  contornosDeLimaEnElLienzo: () => [],
  claveDeManzana: (id: string) => id,
}));

const { DistanciaDelCaso } = await import("./DistanciaDelCaso");

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  pedidas.length = 0;
  vaciarCasosDeUmp();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

async function montar(props: { ump: string; idManzana: string }, { estricto = false } = {}) {
  const indice = new Map<string, ManzanaDeLaMuestra>();
  anotarManzana(indice, REEMPLAZO_66, { ump: "66", tipo: "reemplazo", orden: 1, manzana: "0180" });
  const ficha = <DistanciaDelCaso {...props} responseId={ID} version="v1" metrosDeLaBandeja={8303.2} indice={indice} />;
  await act(async () => {
    root.render(estricto ? <StrictMode>{ficha}</StrictMode> : ficha);
  });
  await act(async () => {
    await Promise.resolve();
  });
}

describe("la ficha de un caso de UMP de reemplazo (N1)", () => {
  it("pide los casos por la UMP de su manzana y encuentra el formulario", async () => {
    await montar({ ump: "R66", idManzana: REEMPLAZO_66 });
    expect(pedidas).toEqual(["66"]);
    expect(host.textContent).not.toMatch(/no figura|no incluye/);
    const datos = [...host.querySelectorAll("dl dd")].map((dd) => dd.textContent);
    expect(datos[0]).toBe("R66.1, manzana 0180");
    expect(datos[1]).toBe("8.3 km");
  });

  it("si la manzana no está en la muestra y la UMP escrita no lo trae, dice esa causa", async () => {
    await montar({ ump: "R67", idManzana: "999999999999999" });
    expect(pedidas).toEqual(["67", "R67"]);
    expect(host.textContent).toBe("La manzana del formulario no está en la muestra del corte y la UMP R67, la que escribió el encuestador, no lo incluye.");
  });
});

describe("una sola petición por UMP al abrir la ficha (G7-4)", () => {
  it("con el doble montaje de StrictMode, casos-ump sale una vez", async () => {
    await montar({ ump: "R66", idManzana: REEMPLAZO_66 }, { estricto: true });
    expect(pedidas).toEqual(["66"]);
    expect([...host.querySelectorAll("dl dd")][0]?.textContent).toBe("R66.1, manzana 0180");
  });

  it("cerrar y volver a abrir la ficha del mismo caso no vuelve a pedir", async () => {
    await montar({ ump: "R66", idManzana: REEMPLAZO_66 }, { estricto: true });
    act(() => root.render(<></>));
    await montar({ ump: "R66", idManzana: REEMPLAZO_66 }, { estricto: true });
    expect(pedidas).toEqual(["66"]);
  });

  it("la búsqueda en la UMP escrita también sale una vez por UMP", async () => {
    await montar({ ump: "R67", idManzana: "999999999999999" }, { estricto: true });
    expect(pedidas).toEqual(["67", "R67"]);
  });
});

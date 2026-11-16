// @vitest-environment happy-dom
import { act, StrictMode, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CasosDeUmp } from "../../../../../api/monitoreoCasosUmp";

const red = vi.hoisted(() => ({ pedidos: [] as string[] }));

vi.mock("../../../../../api/monitoreoCasosUmp", () => ({
  getMonitoreoTerritorialCasosUmp: (ump: string) => {
    red.pedidos.push(ump);
    return Promise.resolve({ ump, fase: "field", casos: [], resumen: { total: 0, anulados: 0, conGps: 0 } });
  },
}));

const { pedirCasosDeUmp, vaciarCasosDeUmp, VIGENCIA_MS } = await import("./casosDeUmpEnCache");
const { useCasosDelRecorrido } = await import("./useCasosDelRecorrido");

const DATOS = { ump: "67", fase: "field", casos: [], resumen: { total: 0, anulados: 0, conGps: 0 } } as unknown as CasosDeUmp;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vaciarCasosDeUmp();
  red.pedidos = [];
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function Sonda({ ump, version, alCambiar }: { ump: string | null; version: string; alCambiar: (tipo: string) => void }) {
  const estado = useCasosDelRecorrido(ump, version);
  useEffect(() => { alCambiar(estado.tipo); }, [alCambiar, estado.tipo]);
  return null;
}

describe("casos de la UMP, una petición por UMP y corte", () => {
  it("el doble montaje de StrictMode y un remontaje piden la UMP una sola vez", async () => {
    const tipos: string[] = [];
    const alCambiar = (tipo: string) => tipos.push(tipo);
    await act(async () => {
      root.render(<StrictMode><Sonda ump="67" version="corte-1" alCambiar={alCambiar} /></StrictMode>);
    });
    await act(async () => {
      root.render(<StrictMode><Sonda key="otra" ump="67" version="corte-1" alCambiar={alCambiar} /></StrictMode>);
    });
    expect(red.pedidos).toEqual(["67"]);
    expect(tipos.at(-1)).toBe("listo");
  });

  it("otra UMP u otro corte sí piden", async () => {
    const alCambiar = () => undefined;
    await act(async () => { root.render(<Sonda ump="67" version="corte-1" alCambiar={alCambiar} />); });
    await act(async () => { root.render(<Sonda ump="68" version="corte-1" alCambiar={alCambiar} />); });
    await act(async () => { root.render(<Sonda ump="67" version="corte-2" alCambiar={alCambiar} />); });
    expect(red.pedidos).toEqual(["67", "68", "67"]);
  });

  it("las llamadas en vuelo comparten la promesa; un error no se guarda", async () => {
    const pedir = vi.fn<(ump: string) => Promise<CasosDeUmp>>()
      .mockRejectedValueOnce(new Error("sin red"))
      .mockResolvedValue(DATOS);
    const a = pedirCasosDeUmp("67", "v", pedir);
    const b = pedirCasosDeUmp("67", "v", pedir);
    expect(a).toBe(b);
    await expect(a).rejects.toThrow("sin red");
    await expect(pedirCasosDeUmp("67", "v", pedir)).resolves.toBe(DATOS);
    expect(pedir).toHaveBeenCalledTimes(2);
  });

  it("el resultado vence y se vuelve a pedir", async () => {
    let ahora = 0;
    const reloj = () => ahora;
    const pedir = vi.fn<(ump: string) => Promise<CasosDeUmp>>().mockResolvedValue(DATOS);
    await pedirCasosDeUmp("67", "v", pedir, reloj);
    ahora = VIGENCIA_MS - 1;
    await pedirCasosDeUmp("67", "v", pedir, reloj);
    expect(pedir).toHaveBeenCalledTimes(1);
    ahora = VIGENCIA_MS + 1;
    await pedirCasosDeUmp("67", "v", pedir, reloj);
    expect(pedir).toHaveBeenCalledTimes(2);
  });
});

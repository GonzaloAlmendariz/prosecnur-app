// @vitest-environment happy-dom
// Lo que un enlace pide al llegar ("Importar la lista" abre el selector, "Cambiar en Salida a campo" abre el paso
// Audiencia) viaja en el state de la navegación, se consume una vez y no queda en el historial.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { conBasename, leerLlegada, useConsumirLlegada, type Llegada } from "./llegada";

describe("leerLlegada", () => {
  test("lee el envío de la lista de prueba que pide el editor (M2) y descarta uno vacío", () => {
    expect(leerLlegada({ envioDePrueba: "recordatorio-1" })).toEqual({ envioDePrueba: "recordatorio-1" });
    expect(leerLlegada({ envioDePrueba: "  " })).toEqual({});
    expect(leerLlegada({ envioDePrueba: 3 })).toEqual({});
  });
  test("descarta lo que no es del contrato", () => {
    expect(leerLlegada(null)).toEqual({});
    expect(leerLlegada("x")).toEqual({});
    expect(leerLlegada({ abrirSelectorDeLista: "si", pasoDeLaRuta: "inventado" })).toEqual({});
    expect(leerLlegada({ abrirSelectorDeLista: true, pasoDeLaRuta: "audiencia", otra: 1 })).toEqual({ abrirSelectorDeLista: true, pasoDeLaRuta: "audiencia" });
  });
});

let host: HTMLDivElement;
let root: Root;
const vistos: unknown[] = [];

function Probador({ listo, alLlegar }: { listo: boolean; alLlegar: (v: unknown) => void }) {
  useConsumirLlegada("pasoDeLaRuta", listo, alLlegar);
  const location = useLocation();
  vistos.push(location.state);
  return null;
}

function Enlace({ llegada }: { llegada: Llegada }) {
  const navegar = useNavigate();
  return <button type="button" onClick={() => navegar("/material-campo?seccion=entrega", { state: llegada })}>ir</button>;
}

beforeEach(() => {
  vistos.length = 0;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("useConsumirLlegada", () => {
  test("llama una vez cuando está listo y borra el pedido del state", () => {
    const alLlegar = vi.fn();
    const pintar = (listo: boolean) => act(() => root.render(
      <MemoryRouter initialEntries={["/"]}>
        <Enlace llegada={{ pasoDeLaRuta: "audiencia", abrirSelectorDeLista: true }} />
        <Probador listo={listo} alLlegar={alLlegar} />
      </MemoryRouter>,
    ));
    pintar(false);
    act(() => host.querySelector("button")!.click());
    expect(alLlegar).not.toHaveBeenCalled();
    pintar(true);
    expect(alLlegar).toHaveBeenCalledTimes(1);
    expect(alLlegar).toHaveBeenCalledWith("audiencia");
    // El otro pedido sigue para quien lo consuma; el del paso ya no está.
    expect(vistos[vistos.length - 1]).toEqual({ abrirSelectorDeLista: true });
    pintar(true);
    expect(alLlegar).toHaveBeenCalledTimes(1);
  });

  test("sin pedido no hace nada", () => {
    const alLlegar = vi.fn();
    act(() => root.render(<MemoryRouter><Probador listo alLlegar={alLlegar} /></MemoryRouter>));
    expect(alLlegar).not.toHaveBeenCalled();
  });

  test("con un basename, la app sigue en su ruta después de consumir la llegada", () => {
    const alLlegar = vi.fn();
    const rutas: string[] = [];
    function Ruta() { rutas.push(useLocation().pathname); return null; }
    act(() => root.render(
      <MemoryRouter basename="/pulso" initialEntries={[{ pathname: "/pulso/material-campo", state: { pasoDeLaRuta: "envios" } }]}>
        <Probador listo alLlegar={alLlegar} />
        <Ruta />
      </MemoryRouter>,
    ));
    expect(alLlegar).toHaveBeenCalledWith("envios");
    // Sin el basename, el replace iría a "/material-campo", fuera de "/pulso", y el router dejaría de pintar.
    expect(rutas[rutas.length - 1]).toBe("/material-campo");
    expect(vistos[vistos.length - 1]).toBeNull();
  });
});

describe("conBasename", () => {
  test("une como useNavigate", () => {
    expect(conBasename("/", "/material-campo")).toBe("/material-campo");
    expect(conBasename("/pulso", "/material-campo")).toBe("/pulso/material-campo");
    expect(conBasename("/pulso/", "/")).toBe("/pulso");
  });
});

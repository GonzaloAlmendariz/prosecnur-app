// @vitest-environment happy-dom
/**
 * Regla general de `useMonitoreoDireccionTraducida` (D1, 16/11): la vista sigue a la URL sólo cuando la URL cambia.
 * Si otro escritor (un panel, `useFocoMonitoreo`) movió la URL y después la vista cambia por un clic, la URL vieja
 * no se relee como pedido: antes devolvía la vista a la pestaña que se abandonaba.
 */
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useFocoMonitoreo, useMonitoreoDireccionTraducida, type MonitoreoDireccionPublica } from "./useMonitoreoDireccion";

const visto = { search: "" };

function Arnes() {
  const [publica, setPublica] = useState<MonitoreoDireccionPublica>({ seccion: "control" as MonitoreoDireccionPublica["seccion"], pestana: "lista", panel: null });
  const [, escribirFoco] = useFocoMonitoreo();
  useMonitoreoDireccionTraducida({
    publica,
    modo: "prueba",
    panelesPropios: ["ficha"],
    panelesDeLaPestana: publica.pestana === "lista" ? ["ficha"] : [],
    pideOtraVista: (pedida) => pedida.seccion !== publica.seccion || pedida.pestana !== publica.pestana,
    onPedida: (pedida) => setPublica({ seccion: pedida.seccion as MonitoreoDireccionPublica["seccion"], pestana: pedida.pestana ?? "", panel: null }),
  });
  visto.search = useLocation().search;
  return (
    <>
      <button type="button" id="abrir" onClick={() => escribirFoco("x1", { panel: "ficha" })} />
      <button type="button" id="ir" onClick={() => setPublica({ seccion: "avance" as MonitoreoDireccionPublica["seccion"], pestana: "resumen", panel: null })} />
      <button type="button" id="enlace" onClick={() => escribirFoco(null, { seccion: "avance", pestana: "resumen", panel: null })} />
      <output id="vista">{`${publica.seccion}/${publica.pestana}`}</output>
    </>
  );
}

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root.render(<MemoryRouter initialEntries={["/monitoreo?modo=prueba&seccion=control&pestana=lista"]}><Arnes /></MemoryRouter>);
  });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const pulsar = (id: string) => act(() => (host.querySelector(`#${id}`) as HTMLButtonElement).click());
const params = () => new URLSearchParams(visto.search);
const vista = () => host.querySelector("#vista")!.textContent;

describe("useMonitoreoDireccionTraducida sigue a la URL sólo cuando la URL cambia", () => {
  it("con un panel abierto por otro escritor, cambiar de vista no rebota a la anterior", () => {
    pulsar("abrir");
    expect(params().get("panel")).toBe("ficha");
    pulsar("ir");
    expect(vista()).toBe("avance/resumen");
    expect(params().get("seccion")).toBe("avance");
    expect(params().get("panel")).toBeNull();
    expect(params().get("foco")).toBeNull();
  });

  it("un pedido real por la URL se sigue igual", () => {
    pulsar("enlace");
    expect(vista()).toBe("avance/resumen");
    expect(params().get("pestana")).toBe("resumen");
  });
});

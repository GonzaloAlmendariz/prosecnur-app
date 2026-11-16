// @vitest-environment happy-dom
/**
 * N7c (quinta ronda, 16/11): la ficha del caso de la Bandeja vivía solo en `foco` y, al cambiar de sección con la
 * barra, el `foco` se arrastraba a Insumos, Modelo y Avance. Ahora es el panel `caso`: el enlace viejo se reescribe a
 * `panel=caso&foco=…` y, al salir de la pestaña, el panel y su foco se limpian como los demás paneles.
 */
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useFocoMonitoreo, useMonitoreoDireccionTraducida } from "../../../useMonitoreoDireccion";
import { PANELES_DEL_PERFIL, panelesSuperpuestos, type DireccionTerritorial } from "../navegacion/direccionTerritorial";
import { fichaSinPanel, useFichaDelCaso } from "./useFichaDelCaso";

const visto = { search: "" };

function Ficha({ otroPanelAbierto = false }: { otroPanelAbierto?: boolean }) {
  const [foco, escribirFoco] = useFocoMonitoreo();
  const ficha = useFichaDelCaso({ foco, hayCaso: foco === "55d44a44", otroPanelAbierto, escribirFoco });
  return ficha.abierto ? <aside {...ficha.props} /> : null;
}

function Arnes({ inicial }: { inicial: DireccionTerritorial }) {
  const [direccion, setDireccion] = useState(inicial);
  useMonitoreoDireccionTraducida({
    publica: direccion,
    modo: "territorial",
    panelesPropios: PANELES_DEL_PERFIL,
    panelesDeLaPestana: panelesSuperpuestos(direccion.seccion, direccion.pestana),
    pideOtraVista: () => false,
    onPedida: () => {},
  });
  visto.search = useLocation().search;
  return (
    <>
      {direccion.pestana === "bandeja" ? <Ficha /> : null}
      <button type="button" id="a-avance" onClick={() => setDireccion({ seccion: "avance", pestana: "resumen", panel: null })} />
      <button type="button" id="a-recorrido" onClick={() => setDireccion({ seccion: "control", pestana: "recorrido", panel: null })} />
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
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function montar(search: string) {
  act(() => {
    root.render(
      <MemoryRouter initialEntries={[`/monitoreo${search}`]}>
        <Arnes inicial={{ seccion: "control", pestana: "bandeja", panel: null }} />
      </MemoryRouter>,
    );
  });
}

const params = () => new URLSearchParams(visto.search);
const pulsar = (id: string) => act(() => (host.querySelector(`#${id}`) as HTMLButtonElement).click());

describe("la ficha del caso de la Bandeja es el panel caso (N7c)", () => {
  it("el enlace viejo sin panel abre la ficha y se reescribe; al salir a Avance se van el panel y el foco", () => {
    montar("?modo=territorial&seccion=control&pestana=bandeja&foco=55d44a44");
    expect(params().get("panel")).toBe("caso");
    expect(params().get("foco")).toBe("55d44a44");
    expect(host.querySelector('[data-pulso-panel="caso"]')).not.toBeNull();

    pulsar("a-avance");
    expect(params().get("seccion")).toBe("avance");
    expect(params().get("pestana")).toBe("resumen");
    expect(params().get("panel")).toBeNull();
    expect(params().get("foco")).toBeNull();
  });

  it("la forma nueva se queda como está y tampoco viaja a otra pestaña de Control", () => {
    montar("?modo=territorial&seccion=control&pestana=bandeja&panel=caso&foco=55d44a44");
    expect(params().get("panel")).toBe("caso");
    pulsar("a-recorrido");
    expect(params().get("pestana")).toBe("recorrido");
    expect(params().get("panel")).toBeNull();
    // GPS de la jornada no recibe el caso como si fuera un encuestador.
    expect(params().get("foco")).toBeNull();
  });

  it("con otro panel abierto (Anular caso) no se reescribe; al cerrarlo, la ficha vuelve a ser el panel", () => {
    expect(fichaSinPanel({ hayCaso: true, fichaAbierta: false, otroPanelAbierto: true })).toBe(false);
    expect(fichaSinPanel({ hayCaso: true, fichaAbierta: false, otroPanelAbierto: false })).toBe(true);
    expect(fichaSinPanel({ hayCaso: true, fichaAbierta: true, otroPanelAbierto: false })).toBe(false);
    // Un foco que no nombra un caso de la lista (el motivo, `decidir:<ump>`) no abre nada.
    expect(fichaSinPanel({ hayCaso: false, fichaAbierta: false, otroPanelAbierto: false })).toBe(false);
  });
});

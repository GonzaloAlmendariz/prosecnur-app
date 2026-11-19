// @vitest-environment happy-dom
/**
 * El panel "Conectar fuente" sale con animación y devuelve el foco al control que lo abrió (W13): sigue montado, con la
 * marca de salida, hasta que termina la animación o vence el respaldo.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SALIDA_MODAL_RESPALDO_MS } from "../../../components/salidaDeModal";
import { PanelConectarFuente } from "./PanelConectarFuente";

vi.mock("../../../api/client", async (original) => ({
  ...(await original<typeof import("../../../api/client")>()),
  apiConnectionsList: vi.fn(() => new Promise(() => undefined)),
}));

let host: HTMLDivElement;
let root: Root;
let ir: (ruta: string) => void = () => undefined;

function Espia() {
  const navigate = useNavigate();
  ir = (ruta) => navigate(ruta, { replace: true });
  return null;
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  host.remove();
  document.body.innerHTML = "";
});

function montar() {
  act(() => root.render(
    <MemoryRouter initialEntries={["/monitoreo?modo=telefonico"]}>
      <Espia />
      <PanelConectarFuente sources={[]} familia="telefonico" actoresSugeridos={[]} />
    </MemoryRouter>,
  ));
}

describe("PanelConectarFuente, salida", () => {
  test("el botón abre el panel con velo y panel lateral", () => {
    montar();
    const boton = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Conectar fuente")) as HTMLButtonElement;
    act(() => { boton.focus(); boton.click(); });
    const fondo = document.querySelector(".fuentes-conectar-fondo");
    expect(fondo).not.toBeNull();
    expect(fondo?.hasAttribute("data-saliendo")).toBe(false);
    expect(fondo?.querySelector(".fuentes-conectar[role='dialog']")).not.toBeNull();
  });

  test("al cerrar sigue montado con la marca de salida, sin dirección de panel, y luego se retira", () => {
    montar();
    const boton = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Conectar fuente")) as HTMLButtonElement;
    act(() => { boton.focus(); boton.click(); });
    expect(document.querySelector(".fuentes-conectar-fondo[data-pulso-panel]")).not.toBeNull();
    act(() => ir("/monitoreo?modo=telefonico"));
    const saliendo = document.querySelector(".fuentes-conectar-fondo[data-saliendo]");
    expect(saliendo).not.toBeNull();
    expect(saliendo?.hasAttribute("data-pulso-panel")).toBe(false);
    expect(saliendo?.getAttribute("aria-hidden")).toBe("true");
    expect(document.activeElement).toBe(boton);
    act(() => { vi.advanceTimersByTime(SALIDA_MODAL_RESPALDO_MS + 10); });
    expect(document.querySelector(".fuentes-conectar-fondo")).toBeNull();
  });

  test("mientras sale, su contenido es inerte, el velo no es inerte y un clic en el velo no vuelve a cerrar", () => {
    montar();
    const boton = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Conectar fuente")) as HTMLButtonElement;
    act(() => { boton.focus(); boton.click(); });
    act(() => ir("/monitoreo?modo=telefonico"));
    const velo = document.querySelector(".fuentes-conectar-fondo[data-saliendo]") as HTMLElement;
    expect(velo.hasAttribute("inert")).toBe(false);
    expect(velo.querySelector(".fuentes-conectar")?.closest("[inert]")).not.toBeNull();
    expect((velo.children[0] as HTMLElement).hasAttribute("inert")).toBe(true);
    act(() => { velo.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); });
    expect(document.querySelector(".fuentes-conectar-fondo[data-saliendo]")).not.toBeNull();
  });

  test("al terminar la animación del velo se retira antes del respaldo, y la de un hijo no", () => {
    montar();
    const boton = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Conectar fuente")) as HTMLButtonElement;
    act(() => { boton.focus(); boton.click(); });
    act(() => ir("/monitoreo?modo=telefonico"));
    const velo = document.querySelector(".fuentes-conectar-fondo[data-saliendo]") as HTMLElement;
    act(() => { velo.querySelector(".fuentes-conectar")?.dispatchEvent(new Event("animationend", { bubbles: true })); });
    expect(document.querySelector(".fuentes-conectar-fondo")).not.toBeNull();
    act(() => { velo.dispatchEvent(new Event("animationend", { bubbles: true })); });
    expect(document.querySelector(".fuentes-conectar-fondo")).toBeNull();
  });

  test("Escape cierra y deja la salida en marcha", () => {
    montar();
    const boton = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("Conectar fuente")) as HTMLButtonElement;
    act(() => { boton.focus(); boton.click(); });
    act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); });
    expect(document.querySelector(".fuentes-conectar-fondo[data-saliendo]")).not.toBeNull();
  });
});

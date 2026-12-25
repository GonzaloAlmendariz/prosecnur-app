// @vitest-environment happy-dom
/**
 * Lo que se abre dentro de un diálogo: el calendario de CampoFecha (Popover del kit) y el desplegable (PulsoSelect).
 *
 * Un diálogo modal pone `pointer-events: none` en el body y retiene el foco. Un panel dibujado fuera de él no recibía
 * clics ni teclas, y con dos versiones de la pieza de capas de Radix, Escape cerraba el desplegable y el diálogo a la
 * vez y el body quedaba sin responder al ratón (25 dic 2026).
 */
import fs from "node:fs";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, test } from "vitest";

import { CampoFecha } from "./CampoFecha";
import { Dialog } from "./Dialog";
import { PulsoSelect } from "./PulsoSelect";

let host: HTMLDivElement;
let root: Root;

function Escena() {
  const [abierto, setAbierto] = useState(true);
  const [fecha, setFecha] = useState("2026-12-10");
  return (
    <MemoryRouter>
      <Dialog open={abierto} onOpenChange={setAbierto} title="Plan">
        <CampoFecha value={fecha} onChange={setFecha} aria-label="Fecha" />
        <PulsoSelect value="1" onValueChange={() => {}} aria-label="Días" options={[{ value: "1", label: "Uno" }, { value: "2", label: "Dos" }]} />
        <output>{fecha}</output>
      </Dialog>
    </MemoryRouter>
  );
}

const espera = (ms = 0) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s);
const tecla = (key: string, en: Element = document.activeElement ?? document.body) =>
  act(() => { en.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); });

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.scrollIntoView ??= () => {};
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(<Escena />));
  await espera();
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = "";
  document.body.removeAttribute("style");
});

async function abrirCalendario() {
  act(() => { $<HTMLButtonElement>('button[aria-label^="Fecha"]')!.click(); });
  await espera(60);
}

test("el calendario se dibuja dentro del diálogo y recibe el foco", async () => {
  await abrirCalendario();
  const panel = $(".pulso-popover")!;
  expect(panel.closest(".pulso-overlay")).not.toBeNull();
  expect((document.activeElement as HTMLElement).dataset.iso).toBe("2026-12-10");
});

test("con flecha y Enter se elige la fecha y el diálogo sigue abierto", async () => {
  await abrirCalendario();
  tecla("ArrowRight");
  await espera();
  tecla("Enter");
  await espera(150);
  expect($("output")!.textContent).toBe("2026-12-11");
  expect($(".pulso-popover")).toBeNull();
  expect($(".pulso-overlay")).not.toBeNull();
});

test("Escape cierra primero el calendario y después el diálogo", async () => {
  await abrirCalendario();
  tecla("Escape");
  await espera(150);
  expect($(".pulso-popover")).toBeNull();
  expect($(".pulso-overlay")).not.toBeNull();
  tecla("Escape");
  await espera(50);
  expect($(".pulso-overlay")).toBeNull();
});

test("Escape cierra primero el desplegable, y al cerrar el diálogo el body responde al ratón", async () => {
  const lista = $<HTMLButtonElement>('[role="combobox"]')!;
  act(() => lista.focus());
  tecla("Enter", lista);
  await espera(20);
  expect($('[role="listbox"]')).not.toBeNull();
  tecla("Escape");
  await espera(20);
  expect($('[role="listbox"]')).toBeNull();
  expect($(".pulso-overlay")).not.toBeNull();
  tecla("Escape");
  await espera(50);
  expect($(".pulso-overlay")).toBeNull();
  expect(document.body.style.pointerEvents).not.toBe("none");
});

test("una sola versión de la pieza de capas y foco de Radix", () => {
  const lock = fs.readFileSync(`${process.cwd()}/pnpm-lock.yaml`, "utf8");
  for (const pieza of ["react-dismissable-layer", "react-focus-scope", "react-focus-guards"]) {
    const versiones = new Set(Array.from(lock.matchAll(new RegExp(`'@radix-ui/${pieza}@([\\d.]+)`, "g")), (m) => m[1]));
    expect([pieza, ...versiones]).toHaveLength(2);
  }
});

// @vitest-environment happy-dom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Dialog } from "./Dialog";

let host: HTMLDivElement;
let root: Root;
const cerrar = vi.fn();
const guardar = vi.fn(async () => true);

function Caso({ cantidad }: { cantidad: number }) {
  const [abierto, setAbierto] = useState(true);
  return (
    <Dialog
      open={abierto}
      onOpenChange={(si) => { if (!si) { cerrar(); setAbierto(false); } }}
      title="Datos"
      cambiosSinGuardar={{ cantidad, guardar }}
    >
      <input aria-label="Nombre" />
    </Dialog>
  );
}
const esc = () => act(async () => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); });
const boton = (texto: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === texto);

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  cerrar.mockClear();
  guardar.mockClear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ""; });

test("sin cambios, Escape cierra al primer toque", async () => {
  await act(async () => root.render(<Caso cantidad={0} />));
  await esc();
  expect(cerrar).toHaveBeenCalledTimes(1);
});

test("con cambios, Escape pregunta y un segundo Escape vuelve a la edición", async () => {
  await act(async () => root.render(<Caso cantidad={2} />));
  await esc();
  expect(cerrar).not.toHaveBeenCalled();
  expect(document.body.textContent).toContain("2 cambios sin guardar");
  await esc();
  expect(cerrar).not.toHaveBeenCalled();
  expect(boton("Descartar")).toBeUndefined();
});

test("Descartar cierra sin guardar y Guardar guarda y cierra", async () => {
  await act(async () => root.render(<Caso cantidad={1} />));
  await esc();
  await act(async () => boton("Guardar")!.click());
  expect(guardar).toHaveBeenCalledTimes(1);
  expect(cerrar).toHaveBeenCalledTimes(1);
});

test("Descartar no guarda", async () => {
  await act(async () => root.render(<Caso cantidad={1} />));
  await esc();
  await act(async () => boton("Descartar")!.click());
  expect(guardar).not.toHaveBeenCalled();
  expect(cerrar).toHaveBeenCalledTimes(1);
});

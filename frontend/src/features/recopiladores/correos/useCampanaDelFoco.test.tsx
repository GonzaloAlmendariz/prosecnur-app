// @vitest-environment happy-dom
// El foco de la dirección es el bloque del editor solo en la pestaña del editor. En Contactos lleva la fila de la ficha
// abierta: si este hook lo tomara por un bloque, lo borraría y la ficha no se abriría.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it } from "vitest";

import { useCampanaDelFoco } from "./useCampanaDelFoco";
import { useCorreosStore } from "./store";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let search = "";

function Sonda() {
  useCampanaDelFoco();
  search = useLocation().search;
  return null;
}

beforeEach(() => {
  host = document.createElement("div");
  root = createRoot(host);
  useCorreosStore.setState({
    campanas: [{ campaign_id: "ronda-1", name: "Ronda 1" }] as never,
    campanasCarga: "lista", campana: "ronda-1", carga: "lista", seleccion: "identidad" as never, borrador: { blocks: [] } as never,
  });
});
afterEach(() => { act(() => root.unmount()); });

const abrir = (pestana: string) => act(() => root.render(
  <MemoryRouter initialEntries={[`/material-campo?modo=correo&campana=correo.ronda-1&seccion=preparacion&pestana=${pestana}&panel=contacto&foco=4`]}><Sonda /></MemoryRouter>,
));

it("deja el foco de la ficha en Contactos", () => {
  abrir("contactos");
  expect(new URLSearchParams(search).get("foco")).toBe("4");
});

it("quita del editor un bloque que no existe", () => {
  abrir("editor");
  expect(new URLSearchParams(search).get("foco")).not.toBe("4");
});

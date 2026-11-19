// @vitest-environment happy-dom
// El filtro de opciones también rige en una batería en grilla de "Probar". Mata: la fila que ofrece una opción que
// su filtro oculta, y la respuesta que sigue marcada en la grilla cuando deja de verse.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { FormSimulator } from "./FormSimulator";

const wb: XlsformEditorWorkbook = {
  survey: {
    columns: ["type", "name", "label", "appearance", "choice_filter"],
    rows: [
      ["select_one sino", "tiene", "¿Tiene hijos?", "", ""],
      ["begin_group", "bateria", "", "table-list", ""],
      ["select_one frec", "cine", "Cine", "", ""],
      ["select_one frec", "parque", "Parque con juegos", "", "ninos = ${tiene}"],
      ["end_group", "", "", "", ""],
    ],
  },
  choices: {
    columns: ["list_name", "name", "label", "ninos"],
    rows: [
      ["sino", "1", "Sí", ""], ["sino", "2", "No", ""],
      ["frec", "1", "Nunca", ""], ["frec", "2", "A veces", "1"], ["frec", "3", "Siempre", "1"],
    ],
  },
  settings: { columns: [], rows: [] },
};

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
  document.body.innerHTML = "";
});

const pulsar = (el: Element | null | undefined, que: string) => {
  expect(el, que).toBeTruthy();
  act(() => { (el as HTMLElement).click(); });
};
const boton = (texto: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.trim().startsWith(texto));
const respuesta = (texto: string) => [...host.querySelectorAll(".pulso-xfsim-option")].find((b) => b.textContent?.includes(texto));
const celdas = (fila: string) => [...host.querySelectorAll<HTMLElement>(`[data-pregunta-prueba="${fila}"] button`)]
  .map((b) => `${b.getAttribute("aria-label")}${b.getAttribute("aria-checked") === "true" ? " (marcada)" : ""}`);

test("la fila con filtro ofrece sólo sus opciones visibles y suelta la que deja de verse", () => {
  act(() => root.render(<FormSimulator workbook={wb} structure={parseBuilderStructure(wb.survey)} />));
  pulsar(respuesta("Sí"), "Sí");
  pulsar(boton("Siguiente"), "Siguiente");
  expect(celdas("cine")).toEqual(["Cine: Nunca", "Cine: A veces", "Cine: Siempre"]);
  expect(celdas("parque")).toEqual(["Parque con juegos: A veces", "Parque con juegos: Siempre"]);

  pulsar(host.querySelector('[data-pregunta-prueba="parque"] button[aria-label="Parque con juegos: A veces"]'), "A veces");
  pulsar(host.querySelector('[data-pregunta-prueba="cine"] button[aria-label="Cine: Nunca"]'), "Nunca");
  expect(celdas("parque")).toEqual(["Parque con juegos: A veces (marcada)", "Parque con juegos: Siempre"]);

  // Cambia la respuesta de la que depende: la fila se queda sin opciones y su respuesta ya no cuenta.
  pulsar(boton("Anterior"), "Anterior");
  pulsar(respuesta("No"), "No");
  pulsar(boton("Siguiente"), "Siguiente");
  expect(celdas("parque")).toEqual([]);
  expect(celdas("cine")).toEqual(["Cine: Nunca (marcada)", "Cine: A veces", "Cine: Siempre"]);
  pulsar(boton("Anterior"), "Anterior");
  pulsar(respuesta("Sí"), "Sí");
  pulsar(boton("Siguiente"), "Siguiente");
  expect(celdas("parque")).toEqual(["Parque con juegos: A veces", "Parque con juegos: Siempre"]);
});

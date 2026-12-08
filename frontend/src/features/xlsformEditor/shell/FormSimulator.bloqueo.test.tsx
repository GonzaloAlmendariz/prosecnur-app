// @vitest-environment happy-dom
// "Siguiente" en Probar se detiene como en la plataforma (recorrido del 2026-12-08). Mata: con 25 en "¿Cuántas
// personas…?" (regla de 1 a 20) el error se veía y la prueba pasaba igual, armando 25 vueltas; y de la vuelta 1 a la 2
// se pasaba con las obligatorias en blanco.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { FormSimulator } from "./FormSimulator";

const wb: XlsformEditorWorkbook = {
  survey: {
    columns: ["type", "name", "label", "required", "constraint", "constraint_message", "repeat_count"],
    rows: [
      ["begin_group", "hogar", "Hogar", "", "", "", ""],
      ["integer", "n", "¿Cuántas personas viven en el hogar?", "yes", ". >= 1 and . <= 20", "De 1 a 20 personas.", ""],
      ["end_group", "hogar", "", "", "", "", ""],
      ["begin_repeat", "miembro", "Miembro", "", "", "", "${n}"],
      ["text", "nombre", "Nombre del miembro", "yes", "", "", ""],
      ["text", "nota", "Comentario", "", "", "", ""],
      ["end_repeat", "miembro", "", "", "", "", ""],
      ["begin_group", "cierre", "Cierre", "", "", "", ""],
      ["text", "obs", "Observaciones", "", "", "", ""],
      ["end_group", "cierre", "", "", "", "", ""],
    ],
  },
  choices: { columns: ["list_name", "name", "label"], rows: [] },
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

const titulo = () => host.querySelector(".pulso-xfsim-page-title")?.textContent ?? "";
const siguiente = () => act(() => [...host.querySelectorAll<HTMLButtonElement>(".pulso-xfsim-nav button")].find((b) => b.textContent?.includes("Siguiente"))!.click());
const escribir = (etiqueta: string, valor: string) => {
  const input = host.querySelector<HTMLInputElement>(`input[aria-label="${etiqueta}"]`)!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, valor);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};
const avisos = () => [...host.querySelectorAll(".pulso-xfsim-error")].map((p) => p.textContent);
const bloqueo = () => host.querySelector(".pulso-xfsim-bloqueo")?.textContent ?? "";

test("una respuesta fuera de su regla no deja pasar de sección ni arma las vueltas", () => {
  act(() => root.render(<FormSimulator workbook={wb} structure={parseBuilderStructure(wb.survey)} />));
  escribir("¿Cuántas personas viven en el hogar?", "25");
  siguiente();
  expect(titulo()).toContain("Hogar");
  expect(avisos()).toEqual(["De 1 a 20 personas."]);
  expect(bloqueo()).toBe("1 respuesta no cumple su regla.");
  escribir("¿Cuántas personas viven en el hogar?", "2");
  expect(bloqueo()).toBe("");
  siguiente();
  expect(titulo()).toContain("Miembro");
  expect(titulo()).toContain("1 de 2");
});

test("una obligatoria en blanco no deja pasar a la vuelta siguiente y queda marcada", () => {
  act(() => root.render(<FormSimulator workbook={wb} structure={parseBuilderStructure(wb.survey)} />));
  siguiente();
  // Sin responder la obligatoria de la primera sección tampoco se avanza.
  expect(titulo()).toContain("Hogar");
  expect(bloqueo()).toBe("Falta 1 pregunta obligatoria por responder.");
  escribir("¿Cuántas personas viven en el hogar?", "2");
  siguiente();
  expect(titulo()).toContain("1 de 2");
  siguiente();
  expect(titulo()).toContain("1 de 2");
  expect(host.querySelector('[data-pregunta-prueba="nombre"]')?.classList.contains("is-pendiente")).toBe(true);
  escribir("Nombre del miembro", "Ana");
  siguiente();
  expect(titulo()).toContain("2 de 2");
  expect(host.querySelector('[data-pregunta-prueba="nombre"]')?.classList.contains("is-pendiente")).toBe(false);
});

test("Anterior no se bloquea: volver atrás con una obligatoria en blanco se puede", () => {
  act(() => root.render(<FormSimulator workbook={wb} structure={parseBuilderStructure(wb.survey)} />));
  escribir("¿Cuántas personas viven en el hogar?", "1");
  siguiente();
  act(() => [...host.querySelectorAll<HTMLButtonElement>(".pulso-xfsim-nav button")].find((b) => b.textContent?.includes("Anterior"))!.click());
  expect(titulo()).toContain("Hogar");
});

// @vitest-environment happy-dom
// «Nuevo filtro» monta el Dialog del kit (L1): nombre accesible, pasos en la
// banda del stepper y Escape que cierra, sin trampa de foco escrita a mano.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { NuevoFiltroDialogo, type PreguntaDestino } from "./NuevoFiltroDialogo";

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

test("es un diálogo del kit con sus pasos, y Escape lo cierra", () => {
  const onCerrar = vi.fn();
  const workbook = { choices: { columns: [], rows: [] } } as unknown as XlsformEditorWorkbook;
  act(() => root.render(
    <MemoryRouter initialEntries={["/editor-xlsform"]}>
      <NuevoFiltroDialogo preguntas={[]} candidatasDe={() => []} workbook={workbook} onCrear={() => {}} onAbrir={() => {}} onCerrar={onCerrar} />
    </MemoryRouter>,
  ));
  const dialogo = document.querySelector<HTMLElement>("[role='dialog']");
  expect(dialogo?.closest(".pulso-overlay, .xcf-dialogo-kit") ?? dialogo?.querySelector(".xcf-dialogo-kit")).toBeTruthy();
  expect(dialogo?.textContent).toContain("Nuevo filtro");
  const pasos = dialogo?.querySelector(".pulso-pasos");
  expect(pasos?.querySelector('[aria-current="step"]')?.textContent).toContain("Pregunta");
  act(() => {
    (document.activeElement ?? dialogo)!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  });
  expect(onCerrar).toHaveBeenCalled();
});

// Capacitación (2026-12-03): desde Listas de opciones, "Filtrar según otra respuesta" llega con la pregunta elegida y
// el diálogo abre en el detalle de una cascada. Quien empezaba por Listas no encontraba cómo crear la columna de filtro.
test("con una pregunta elegida abre en el detalle de la cascada", () => {
  const workbook = { choices: { columns: ["list_name", "name", "label"], rows: [] } } as unknown as XlsformEditorWorkbook;
  const destino = { name: "provincia", label: "Provincia", fila: 3, lista: "provincias", tipoFiltro: null, tieneFiltro: false } as unknown as PreguntaDestino;
  act(() => root.render(
    <MemoryRouter initialEntries={["/editor-xlsform"]}>
      <NuevoFiltroDialogo preguntas={[destino]} preguntaInicial="provincia" candidatasDe={() => []} workbook={workbook} onCrear={() => {}} onAbrir={() => {}} onCerrar={() => {}} />
    </MemoryRouter>,
  ));
  const dialogo = document.querySelector<HTMLElement>("[role='dialog']");
  expect(dialogo?.textContent).toContain("Filtro para");
  expect(dialogo?.textContent).toContain("cascada");
  expect(dialogo?.textContent).toContain("Pregunta de la que depende");
});

// Práctica del hogar (2026-12-08). H3: "Por opción" se crea eligiendo, por opción, "Siempre" o la respuesta que la
// habilita, y el filtro escrito depende de esa respuesta sin columnas nuevas. H10: "Marcadas en otra pregunta" solo
// ofrece preguntas con la misma lista.
const hogar = {
  survey: {
    columns: ["type", "name", "label", "choice_filter"],
    rows: [
      ["select_one si_no", "trabaja", "¿Trabaja?", ""],
      ["select_multiple parentesco", "convive", "¿Con quiénes vive?", ""],
      ["select_one actividad", "actividad", "¿Actividad principal?", ""],
    ],
  },
  choices: {
    columns: ["list_name", "name", "label"],
    rows: [
      ["si_no", "1", "Sí"], ["si_no", "2", "No"],
      ["parentesco", "1", "Jefe"], ["parentesco", "2", "Hijo"],
      ["actividad", "1", "Ninguna"], ["actividad", "2", "Trabajo"],
    ],
  },
  settings: { columns: [], rows: [] },
} as XlsformEditorWorkbook;
const destinoActividad: PreguntaDestino = { name: "actividad", titulo: "¿Actividad principal?", baseType: "select_one", lista: "actividad", fila: 2, tipoFiltro: null };
const candidatasHogar = () => [
  { name: "trabaja", titulo: "¿Trabaja?", baseType: "select_one", lista: "si_no" },
  { name: "convive", titulo: "¿Con quiénes vive?", baseType: "select_multiple", lista: "parentesco" },
];
const clic = (el: Element | null | undefined) => { expect(el).toBeTruthy(); act(() => { (el as HTMLElement).click(); }); };
const botonCon = (texto: string) => [...document.querySelectorAll<HTMLButtonElement>("[role='dialog'] button")].find((b) => b.textContent?.trim() === texto);
const forma = (titulo: string) => [...document.querySelectorAll<HTMLElement>("[role='radio']")].find((b) => b.querySelector("b")?.textContent === titulo);

function abrirEnForma(titulo: string, onCrear = vi.fn()) {
  act(() => root.render(
    <MemoryRouter initialEntries={["/editor-xlsform"]}>
      <NuevoFiltroDialogo preguntas={[destinoActividad]} candidatasDe={candidatasHogar} workbook={hogar} onCrear={onCrear} onAbrir={() => {}} onCerrar={() => {}} />
    </MemoryRouter>,
  ));
  clic(document.querySelector("[role='option']"));
  clic(botonCon("Continuar"));
  clic(forma(titulo));
  clic(botonCon("Continuar"));
  return onCrear;
}

test("por opción: cada opción elige Siempre o la respuesta que la habilita, y el filtro depende de ella (H3)", () => {
  const onCrear = abrirEnForma("Por opción");
  expect(botonCon("Crear filtro")?.disabled).toBe(true);
  clic(document.querySelector("[role='switch'][aria-label='Trabajo se muestra siempre']"));
  // Hallazgo 17: propone la pregunta más cercana y no elige la respuesta por el usuario.
  const selector = document.querySelector<HTMLSelectElement>("select[aria-label='Pregunta que habilita Trabajo']")!;
  expect(selector.value).toBe("convive");
  expect(botonCon("Crear filtro")?.disabled).toBe(true);
  expect(document.querySelector("[role='dialog']")?.textContent).toContain("Elige al menos una respuesta");
  act(() => {
    selector.value = "trabaja";
    selector.dispatchEvent(new Event("change", { bubbles: true }));
  });
  clic(botonCon("Crear filtro"));
  const [wb] = onCrear.mock.calls[0]! as [XlsformEditorWorkbook];
  expect(wb.survey.rows[2]![3]).toBe("name = '1' or (name = '2' and ${trabaja} = '1')");
  expect(wb.choices.columns).toEqual(["list_name", "name", "label"]);
});

test("marcadas en otra pregunta, sin preguntas previas con la misma lista, no se puede elegir y dice por qué (H10, hallazgo 16)", () => {
  abrirEnForma("Marcadas en otra pregunta");
  const tarjeta = forma("Marcadas en otra pregunta") as HTMLButtonElement;
  expect(tarjeta.disabled).toBe(true);
  expect(tarjeta.textContent).toContain("No hay preguntas antes de esta con la lista actividad.");
  expect((forma("Sin las ya marcadas") as HTMLButtonElement).disabled).toBe(true);
  // Sigue en el paso 2: no hay forma elegida.
  expect(botonCon("Continuar")?.disabled).toBe(true);
});

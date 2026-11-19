// @vitest-environment happy-dom
// Relevo de la lista de Preguntas: cambiar un filtro discreto funde el cuerpo de la lista (data-cambio) sin
// remontarla; escribir en el buscador no lo dispara, ni tampoco el primer render.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { FORMULARIO } from "./preguntas/unidadesDePrueba";

vi.mock("../../api/codificacion", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../api/codificacion")>()),
  apiCodifPreguntasAbiertas: async () => ({ preguntas: FORMULARIO }),
  apiCodifRespuestas: async () => ({ respuestas: [], grupos: [] }),
}));

import { PreguntasLanding } from "./PreguntasLanding";
import { useVistaPreguntas } from "./preguntas/vistaPreguntasStore";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  useVistaPreguntas.setState({ filtro: "con-texto", consulta: "", seleccion: null });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

async function pintar() {
  await act(async () => {
    root.render(<MemoryRouter><PreguntasLanding /></MemoryRouter>);
  });
  await act(async () => { await Promise.resolve(); });
}

const cuerpo = () => host.querySelector<HTMLElement>(".pulso-preg-fundido");
const chip = (rotulo: string) =>
  Array.from(host.querySelectorAll<HTMLButtonElement>("[aria-label='Filtrar preguntas'] button")).find((b) => b.textContent?.includes(rotulo));

describe("PreguntasLanding, relevo de la lista", () => {
  test("el primer render no anima y un filtro nuevo alterna la fase sin remontar el contenedor", async () => {
    await pintar();
    expect(cuerpo()).not.toBeNull();
    expect(cuerpo()?.getAttribute("data-cambio")).toBeNull();
    const lista = host.querySelector(".pulso-preg-unidades");
    expect(lista).not.toBeNull();

    await act(async () => { chip("Todas")?.click(); });
    const primera = cuerpo()?.getAttribute("data-cambio");
    expect(primera).toMatch(/^[ab]$/);
    // El mismo nodo: el contenedor que se desplaza no se remonta.
    expect(host.querySelector(".pulso-preg-unidades")).toBe(lista);

    await act(async () => { chip("Por decidir")?.click(); });
    const segunda = cuerpo()?.getAttribute("data-cambio");
    expect(segunda).toMatch(/^[ab]$/);
    expect(segunda).not.toBe(primera);
    expect(host.querySelector(".pulso-preg-unidades")).toBe(lista);
  });

  test("escribir en el buscador no dispara el fundido", async () => {
    await pintar();
    const buscador = host.querySelector<HTMLInputElement>("input[type='search']");
    expect(buscador).not.toBeNull();
    await act(async () => {
      useVistaPreguntas.getState().buscar("p3");
    });
    expect(cuerpo()?.getAttribute("data-cambio")).toBeNull();
    await act(async () => {
      useVistaPreguntas.getState().buscar("p30");
    });
    expect(cuerpo()?.getAttribute("data-cambio")).toBeNull();
  });

  test("al cambiar de filtro el contenedor vuelve arriba", async () => {
    await pintar();
    const lista = host.querySelector<HTMLElement>(".pulso-preg-unidades");
    if (!lista) throw new Error("sin lista");
    lista.scrollTop = 120;
    await act(async () => { chip("Todas")?.click(); });
    expect(lista.scrollTop).toBe(0);
  });
});

// @vitest-environment happy-dom
/**
 * La galería de recorridos nuevos con el estilo de partida: las tarjetas se dibujan en el estilo elegido y el
 * recorrido nace con él (en blanco o desde un listo).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { contextoDelArmado, fuenteDelArmado, RECORRIDO_DEL_ARMADO, TABLERO_DEL_ARMADO, variablesDelArmado } from "../arnes/armadoDelArnes";
import type { Tablero } from "../modelo/tipos";
import { ProveedorDeRecorridos } from "./contextoDeRecorridos";
import type { RecorridoListo } from "./laminasDePartida";
import { RecorridosListos } from "./RecorridosListos";

const DOC: Tablero = { ...TABLERO_DEL_ARMADO, recorridos: [RECORRIDO_DEL_ARMADO] };
const LISTO: RecorridoListo = { clave: "resumen", nombre: "Resumen ejecutivo", pasos: RECORRIDO_DEL_ARMADO.pasos.slice(0, 3) };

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

function montar(alElegir = vi.fn(), alBlanco = vi.fn()) {
  const fuente = fuenteDelArmado(DOC, RECORRIDO_DEL_ARMADO);
  act(() =>
    root.render(
      <MemoryRouter>
        <ProveedorDeRecorridos valor={contextoDelArmado(DOC, fuente, variablesDelArmado(DOC))}>
          <RecorridosListos listos={[LISTO]} alElegir={alElegir} alBlanco={alBlanco} />
        </ProveedorDeRecorridos>
      </MemoryRouter>,
    ),
  );
  return { alElegir, alBlanco };
}

const estilosDeLasTarjetas = () => new Set([...host.querySelectorAll(".tablero-rec-listo-portada [data-estilo], .tablero-rec-listo-portada[data-estilo]")].map((x) => x.getAttribute("data-estilo")));

describe("recorrido nuevo con su estilo de partida", () => {
  it("parte del claro editorial; elegir otro estilo redibuja las tarjetas y el recorrido nace con él", () => {
    const { alElegir, alBlanco } = montar();
    const elegidos = () => [...host.querySelectorAll<HTMLInputElement>(".tablero-rec-partida input:checked")].map((x) => x.value);
    expect(elegidos()).toEqual(["clasica", "editorial", "tablero"]);
    expect(estilosDeLasTarjetas()).toEqual(new Set(["editorial"]));
    act(() => host.querySelector<HTMLInputElement>('.tablero-rec-partida input[value="sala"]')?.click());
    expect(estilosDeLasTarjetas()).toEqual(new Set(["sala"]));
    act(() => host.querySelector<HTMLButtonElement>(".tablero-rec-listo:not(.tablero-rec-blanco) button")?.click());
    expect(alElegir).toHaveBeenCalledWith(LISTO, { forma: "clasica", estilo: "sala", paleta: "tablero" });
    // La forma también: las tarjetas se dibujan en ella y el recorrido nace con ella.
    act(() => host.querySelector<HTMLInputElement>('.tablero-rec-partida input[value="revista"]')?.click());
    expect(new Set([...host.querySelectorAll(".tablero-rec-listo-portada [data-forma]")].map((x) => x.getAttribute("data-forma")))).toEqual(new Set(["revista"]));
    act(() => host.querySelector<HTMLButtonElement>(".tablero-rec-blanco button")?.click());
    expect(alBlanco).toHaveBeenCalledWith({ forma: "revista", estilo: "sala", paleta: "tablero" });
  });
});

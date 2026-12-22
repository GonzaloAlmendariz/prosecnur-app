// @vitest-environment happy-dom
/**
 * El creador de recorridos: el recorrido nace en blanco, solo con su portada, con el nombre y la forma elegidos (R1:
 * sin recorridos listos con nombre); uno ya creado se abre para editarlo.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { contextoDelArmado, fuenteDelArmado, RECORRIDO_DEL_ARMADO, TABLERO_DEL_ARMADO, variablesDelArmado } from "../arnes/armadoDelArnes";
import type { Tablero } from "../modelo/tipos";
import { ProveedorDeRecorridos } from "./contextoDeRecorridos";
import { CreadorDeRecorrido, type FormatoNuevo } from "./CreadorDeRecorrido";

const DOC: Tablero = { ...TABLERO_DEL_ARMADO, recorridos: [RECORRIDO_DEL_ARMADO] };
const PORTADA = RECORRIDO_DEL_ARMADO.pasos[0];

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

function montar(props: { creados?: boolean } = {}) {
  const alCrear = vi.fn<(f: FormatoNuevo) => void>();
  const alEditar = vi.fn<(id: string) => void>();
  const fuente = fuenteDelArmado(DOC, RECORRIDO_DEL_ARMADO);
  act(() =>
    root.render(
      <MemoryRouter>
        <ProveedorDeRecorridos valor={contextoDelArmado(DOC, fuente, variablesDelArmado(DOC))}>
          <CreadorDeRecorrido portada={PORTADA} creados={props.creados ? [RECORRIDO_DEL_ARMADO] : []} alCrear={alCrear} alEditar={alEditar} />
        </ProveedorDeRecorridos>
      </MemoryRouter>,
    ),
  );
  return { alCrear, alEditar };
}

const crearBoton = () => [...host.querySelectorAll<HTMLButtonElement>(".tablero-rec-listos .pulso-panel-actions .pulso-button--primary")][0];
const vista = (atributo: string) => new Set([...host.querySelectorAll(`.tablero-rec-creador-vista [${atributo}]`)].map((x) => x.getAttribute(atributo)));
const radio = (valor: string) => host.querySelector<HTMLInputElement>(`.tablero-rec-creador input[value="${valor}"]`);
const campoNombre = () => host.querySelector<HTMLInputElement>("#tablero-rec-creador-nombre");

function escribir(input: HTMLInputElement, texto: string) {
  const poner = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    poner.call(input, texto);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("creador de recorridos", () => {
  it("no ofrece recorridos listos: el nuevo nace en blanco, con el nombre y la forma elegidos", () => {
    const { alCrear } = montar();
    // Ni Resumen ejecutivo ni Hallazgos clave: nada que elegir como contenido.
    expect(host.querySelectorAll(".tablero-rec-contenido")).toHaveLength(0);
    expect(host.textContent).not.toMatch(/Resumen ejecutivo|Hallazgos clave|Informe al cliente/);
    expect(radio("clasica")?.checked).toBe(true);
    expect(campoNombre()?.placeholder).toBe("Recorrido 1");
    act(() => radio("revista")?.click());
    expect(vista("data-forma")).toEqual(new Set(["revista"]));
    escribir(campoNombre()!, "Avance de campo");
    expect(host.querySelector(".tablero-rec-creador-nombre")?.textContent).toBe("Avance de campo");
    expect(alCrear).not.toHaveBeenCalled();
    act(() => crearBoton()?.click());
    expect(alCrear).toHaveBeenCalledWith({ nombre: "Avance de campo", forma: "revista", estilo: "editorial", paleta: "tablero" });
  });

  it("sin nombre escrito, el recorrido toma el que propone el campo", () => {
    const { alCrear } = montar({ creados: true });
    expect(campoNombre()?.placeholder).toBe("Recorrido 2");
    act(() => crearBoton()?.click());
    expect(alCrear).toHaveBeenCalledWith(expect.objectContaining({ nombre: "Recorrido 2" }));
  });

  it("los recorridos ya creados se abren con un clic", () => {
    const { alEditar, alCrear } = montar({ creados: true });
    const creado = host.querySelector<HTMLButtonElement>(".tablero-rec-creador-creados button.tablero-rec-contenido");
    expect(creado?.textContent).toContain(RECORRIDO_DEL_ARMADO.nombre);
    act(() => creado?.click());
    expect(alEditar).toHaveBeenCalledWith(RECORRIDO_DEL_ARMADO.id);
    expect(alCrear).not.toHaveBeenCalled();
  });
});

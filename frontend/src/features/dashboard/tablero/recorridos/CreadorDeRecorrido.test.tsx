// @vitest-environment happy-dom
/**
 * El creador de recorridos: lo elegido se ve en la vista previa y el recorrido nace con ello al crearlo (en blanco o
 * desde un listo); uno ya creado se abre para editarlo.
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

const crearBoton = () => [...host.querySelectorAll<HTMLButtonElement>(".tablero-rec-creador-accion button")][0];
const vista = (atributo: string) => new Set([...host.querySelectorAll(`.tablero-rec-creador-vista [${atributo}]`)].map((x) => x.getAttribute(atributo)));
const radio = (valor: string) => host.querySelector<HTMLInputElement>(`.tablero-rec-creador input[value="${valor}"]`);

describe("creador de recorridos", () => {
  it("elegir contenido y forma solo cambia la vista previa; el recorrido se crea con el botón, con lo elegido", () => {
    const { alElegir, alBlanco } = montar();
    expect(radio("listo:resumen")?.checked).toBe(true);
    expect(radio("clasica")?.checked).toBe(true);
    // La vista previa lista todas las escenas que se van a crear.
    expect(host.querySelectorAll(".tablero-rec-creador-escena")).toHaveLength(LISTO.pasos.length);
    act(() => radio("revista")?.click());
    expect(vista("data-forma")).toEqual(new Set(["revista"]));
    expect(alElegir).not.toHaveBeenCalled();
    // Estilo y paleta van plegados en "Más opciones".
    expect(radio("sala")).toBeNull();
    const mas = host.querySelector<HTMLButtonElement>(".tablero-rec-creador-mas");
    expect(mas?.getAttribute("aria-expanded")).toBe("false");
    act(() => mas?.click());
    act(() => radio("sala")?.click());
    expect(vista("data-estilo")).toEqual(new Set(["sala"]));
    act(() => crearBoton()?.click());
    expect(alElegir).toHaveBeenCalledWith(LISTO, { forma: "revista", estilo: "sala", paleta: "tablero" });
    act(() => radio("blanco")?.click());
    expect(host.querySelectorAll(".tablero-rec-creador-escena")).toHaveLength(1);
    act(() => crearBoton()?.click());
    expect(alBlanco).toHaveBeenCalledWith({ forma: "revista", estilo: "sala", paleta: "tablero" });
  });

  it("un recorrido ya creado se elige para editarlo: muestra sus escenas y el botón lo abre", () => {
    const alEditar = vi.fn();
    const fuente = fuenteDelArmado(DOC, RECORRIDO_DEL_ARMADO);
    act(() =>
      root.render(
        <MemoryRouter>
          <ProveedorDeRecorridos valor={contextoDelArmado(DOC, fuente, variablesDelArmado(DOC))}>
            <RecorridosListos listos={[LISTO]} creados={[RECORRIDO_DEL_ARMADO]} alElegir={vi.fn()} alBlanco={vi.fn()} alEditar={alEditar} />
          </ProveedorDeRecorridos>
        </MemoryRouter>,
      ),
    );
    act(() => radio(`creado:${RECORRIDO_DEL_ARMADO.id}`)?.click());
    expect(host.querySelectorAll(".tablero-rec-creador-escena")).toHaveLength(RECORRIDO_DEL_ARMADO.pasos.length);
    // La forma no se elige para uno ya creado: se cambia en su formato.
    expect(radio("clasica")).toBeNull();
    expect(crearBoton()?.textContent).toBe("Editar el recorrido");
    act(() => crearBoton()?.click());
    expect(alEditar).toHaveBeenCalledWith(RECORRIDO_DEL_ARMADO.id);
  });
});

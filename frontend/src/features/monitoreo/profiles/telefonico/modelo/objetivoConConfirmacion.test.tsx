// @vitest-environment happy-dom
/**
 * Modelo › Cuotas: el objetivo total guardaba con cada tecla (600 = guardar 6, 60 y 600) y cada guardado
 * recargaba el corte, así que el campo no dejaba escribir y las metas parpadeaban (19 nov 2026). Ahora se
 * escribe sin guardar y se confirma o descarta en la barra de pendientes.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Cuotas } from "./Cuotas";

type Props = Parameters<typeof Cuotas>[0];

function base(extra: Partial<Props> = {}): Props {
  return {
    variable: "dim_actor",
    etiquetaDeVariable: "EDP",
    candidatas: [{ name: "dim_actor", label: "EDP", categories: 2, universe: 400, meta: 200, enUso: true }],
    onElegir: vi.fn(),
    onUsar: vi.fn(),
    variableGuardada: true,
    filas: [{ value: "Norte", universe: 200, meta: 100, effective: 0 }, { value: "Sur", universe: 200, meta: 100, effective: 0 }],
    pendientes: {},
    onMeta: vi.fn(),
    cambiadas: 0,
    etiquetaConfirmar: "Confirmar 1 meta",
    onConfirmar: vi.fn(),
    onDescartar: vi.fn(),
    onQuitar: vi.fn(),
    onAgregar: vi.fn(),
    objetivoTotal: 200,
    onObjetivoTotal: vi.fn(),
    filtro: "",
    calendario: { ventana: "", reporte: "", fases: 0, dias: [], nota: "" },
    estado: null,
    ...extra,
  };
}

function teclear(input: HTMLInputElement, valor: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  setter.call(input, valor);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("objetivo total con confirmación", () => {
  let contenedor: HTMLDivElement;
  let raiz: Root;
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    contenedor = document.createElement("div");
    document.body.appendChild(contenedor);
    raiz = createRoot(contenedor);
  });
  afterEach(() => {
    act(() => raiz.unmount());
    contenedor.remove();
  });

  const pintar = (props: Props) => act(() => raiz.render(<MemoryRouter><Cuotas {...props} /></MemoryRouter>));
  const objetivo = () => contenedor.querySelector<HTMLInputElement>('input[aria-label="Objetivo total"]')!;
  const boton = (texto: string) => Array.from(contenedor.querySelectorAll("button")).find((b) => b.textContent?.includes(texto));

  it("teclear no guarda: el campo conserva lo escrito y aparece la barra de pendientes", () => {
    const props = base();
    pintar(props);
    act(() => teclear(objetivo(), "6"));
    act(() => teclear(objetivo(), "600"));
    expect(props.onObjetivoTotal).not.toHaveBeenCalled();
    expect(objetivo().value).toBe("600");
    expect(contenedor.textContent).toContain("Objetivo total de 200 a 600, sin confirmar");
  });

  it("confirmar guarda una sola vez el valor final", () => {
    const props = base();
    pintar(props);
    act(() => teclear(objetivo(), "600"));
    act(() => boton("Confirmar objetivo")!.click());
    expect(props.onObjetivoTotal).toHaveBeenCalledTimes(1);
    expect(props.onObjetivoTotal).toHaveBeenCalledWith(600);
  });

  it("descartar vuelve al objetivo guardado sin llamar al servidor", () => {
    const props = base();
    pintar(props);
    act(() => teclear(objetivo(), "600"));
    act(() => boton("Descartar")!.click());
    expect(props.onObjetivoTotal).not.toHaveBeenCalled();
    expect(objetivo().value).toBe("200");
  });

  it("con metas pendientes, el objetivo viaja en la misma confirmación", () => {
    const props = base({ cambiadas: 1, pendientes: { Norte: 120 } });
    pintar(props);
    act(() => teclear(objetivo(), "650"));
    expect(contenedor.textContent).toContain("1 meta ajustada y objetivo total de 200 a 650, sin confirmar");
    act(() => boton("Confirmar 1 meta")!.click());
    expect(props.onConfirmar).toHaveBeenCalledWith(650);
    expect(props.onObjetivoTotal).not.toHaveBeenCalled();
  });

  it("mientras guarda lo dice arriba y el campo no se edita", () => {
    pintar(base({ estado: { tono: "info", texto: "Guardando las cuotas." } }));
    expect(objetivo().disabled).toBe(true);
    expect(contenedor.querySelector(".mon-metas-confirmar.is-guardando")?.textContent).toContain("Guardando las cuotas.");
  });
});

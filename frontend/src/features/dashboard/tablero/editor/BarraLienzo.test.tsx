// @vitest-environment happy-dom
/**
 * Barra del lienzo (T1 de la auditoría del editor): el tipo del bloque se dice con su ícono y su nombre accesible, el
 * tamaño va sin el nombre del tipo, "Tipo de gráfico" abre el panel de tipos y, a poca altura, la barra se dibuja en la
 * ranura de la fila de pestañas sin repetir la página.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { bloqueDePrueba } from "../bloques/pruebaDeBloques";
import { TIPOS_BLOQUE, type Bloque, type Pagina } from "../modelo/tipos";
import { BarraLienzo, ICONO_DE_TIPO, RanuraDeLaBarra, type BarraLienzoProps } from "./BarraLienzo";
import { useGaleriaStore } from "./galeria/panelDeTipos";
import { usePestanaDelInspector } from "./inspector/usePestanaDelInspector";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root;
let contenedor: HTMLDivElement;

beforeEach(() => {
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => raiz.unmount());
  document.body.innerHTML = "";
  useGaleriaStore.setState({ pedido: null, abiertoSinDireccion: false });
});

function pagina(bloques: Bloque[]): Pagina {
  return { id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques };
}

function props(seleccion: Bloque[], extra: Partial<BarraLienzoProps> = {}): BarraLienzoProps {
  return {
    pagina: pagina(seleccion),
    seleccion,
    titulo: () => "¿Cuál es su sexo?",
    alEditarTitulo: vi.fn(),
    alFormato: vi.fn(),
    alDuplicar: vi.fn(),
    alBorrar: vi.fn(),
    alAlinear: vi.fn(),
    alMenu: vi.fn(),
    ...extra,
  };
}

describe("barra del lienzo con un bloque", () => {
  it("dice el tipo con su ícono y deja el tamaño solo", () => {
    act(() => raiz.render(<BarraLienzo {...props([bloqueDePrueba("barras")])} />));
    const tipo = contenedor.querySelector('[role="img"]');
    expect(tipo?.getAttribute("aria-label")).toBe("Barras");
    expect(contenedor.querySelector(".tablero-barra-lienzo-sel small")?.textContent).toBe("4 × 6");
  });

  it("Tipo de gráfico abre el panel de tipos en la pestaña Datos", () => {
    usePestanaDelInspector.setState({ pestana: "formato" });
    act(() => raiz.render(<BarraLienzo {...props([bloqueDePrueba("barras")])} />));
    const boton = contenedor.querySelector<HTMLButtonElement>('button[aria-label="Tipo de gráfico"]');
    expect(boton).not.toBeNull();
    act(() => boton?.click());
    expect(useGaleriaStore.getState().pedido).toBe("abrir");
    expect(usePestanaDelInspector.getState().pestana).toBe("datos");
  });

  it("un bloque sin pregunta no ofrece Tipo de gráfico", () => {
    act(() => raiz.render(<BarraLienzo {...props([bloqueDePrueba("texto", { variables: [] })])} />));
    expect(contenedor.querySelector('button[aria-label="Tipo de gráfico"]')).toBeNull();
    expect(contenedor.querySelector('button[aria-label="Editar título"]')).not.toBeNull();
  });

  it("cada tipo de bloque tiene su ícono", () => {
    for (const t of TIPOS_BLOQUE) expect(ICONO_DE_TIPO[t]).toBeTruthy();
  });

  it("el extremo va a la derecha de la barra", () => {
    act(() => raiz.render(<BarraLienzo {...props([], { extremo: <button type="button">Acercar</button> })} />));
    expect(contenedor.querySelector(".tablero-barra-lienzo-extremo")?.textContent).toBe("Acercar");
  });
});

describe("barra fundida con la fila de pestañas", () => {
  it("con un bloque se dibuja en la ranura y no en el lienzo", () => {
    const ranura = document.createElement("div");
    document.body.appendChild(ranura);
    act(() =>
      raiz.render(
        <RanuraDeLaBarra.Provider value={ranura}>
          <BarraLienzo {...props([bloqueDePrueba("barras")])} />
        </RanuraDeLaBarra.Provider>,
      ),
    );
    expect(contenedor.querySelector(".tablero-barra-lienzo")).toBeNull();
    expect(ranura.querySelector(".tablero-barra-lienzo.is-fundida")).not.toBeNull();
  });

  it("sin selección no repite la página: la ranura queda vacía", () => {
    const ranura = document.createElement("div");
    document.body.appendChild(ranura);
    act(() =>
      raiz.render(
        <RanuraDeLaBarra.Provider value={ranura}>
          <BarraLienzo {...props([])} />
        </RanuraDeLaBarra.Provider>,
      ),
    );
    expect(ranura.childElementCount).toBe(0);
    expect(contenedor.textContent).not.toContain("Panorama");
  });

  it("sin ranura y sin selección dice la página y cuántos bloques tiene", () => {
    act(() => raiz.render(<BarraLienzo {...props([])} />));
    expect(contenedor.textContent).toContain("Panorama");
    expect(contenedor.textContent).toContain("0 bloques");
  });
});

// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { useBibliotecaADemanda } from "./useBibliotecaADemanda";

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

function Editor({ compacto }: { compacto: boolean }) {
  useBibliotecaADemanda(compacto);
  return null;
}

const abierta = () => useSeleccionStore.getState().bibliotecaAbierta;

describe("la biblioteca en escritorio compacto se abre a pedido", () => {
  it("abierta de antes, Diseño en compacto la cierra al montar", () => {
    useSeleccionStore.setState({ bibliotecaAbierta: true });
    act(() => root.render(<Editor compacto />));
    expect(abierta()).toBe(false);
  });

  it("al achicar la ventana se cierra; abrirla después con su botón no la vuelve a cerrar", () => {
    useSeleccionStore.setState({ bibliotecaAbierta: true });
    act(() => root.render(<Editor compacto={false} />));
    expect(abierta()).toBe(true);
    act(() => root.render(<Editor compacto />));
    expect(abierta()).toBe(false);
    act(() => useSeleccionStore.getState().alternarBiblioteca(true));
    act(() => root.render(<Editor compacto />));
    expect(abierta()).toBe(true);
  });

  it("donde cabe como columna no se toca", () => {
    useSeleccionStore.setState({ bibliotecaAbierta: true });
    act(() => root.render(<Editor compacto={false} />));
    expect(abierta()).toBe(true);
  });
});

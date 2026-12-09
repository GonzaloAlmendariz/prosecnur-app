// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useCerrarAlCambiarPestana } from "./useCerrarAlCambiarPestana";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let host: HTMLDivElement;
let root: Root;
beforeEach(() => { host = document.createElement("div"); document.body.appendChild(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); });

function Prueba({ pestana, enCurso, cerrar }: { pestana: string; enCurso: boolean; cerrar: () => void }) {
  useCerrarAlCambiarPestana(pestana, enCurso, cerrar);
  return null;
}

test("al cambiar de pestaña se cierra la tarjeta del XLSForm exportado", () => {
  const cerrar = vi.fn();
  act(() => root.render(<Prueba pestana="constructor" enCurso={false} cerrar={cerrar} />));
  act(() => root.render(<Prueba pestana="constructor" enCurso={false} cerrar={cerrar} />));
  expect(cerrar).not.toHaveBeenCalled();
  act(() => root.render(<Prueba pestana="impreso" enCurso={false} cerrar={cerrar} />));
  expect(cerrar).toHaveBeenCalledTimes(1);
});

test("una exportación en curso no se cierra al cambiar de pestaña", () => {
  const cerrar = vi.fn();
  act(() => root.render(<Prueba pestana="constructor" enCurso cerrar={cerrar} />));
  act(() => root.render(<Prueba pestana="impreso" enCurso cerrar={cerrar} />));
  expect(cerrar).not.toHaveBeenCalled();
});

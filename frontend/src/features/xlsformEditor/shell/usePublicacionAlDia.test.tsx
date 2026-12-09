// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { usePublicacionAlDia } from "./usePublicacionAlDia";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

test("la publicación vale para el libro abierto cuando llegó, hasta la siguiente lectura", () => {
  const leido: boolean[] = [];
  function Sonda({ libro, pub }: { libro: object; pub: object | null }) {
    leido.push(usePublicacionAlDia(libro, pub));
    return null;
  }
  const div = document.createElement("div");
  const root = createRoot(div);
  const libro1 = {};
  const libro2 = {};
  const pubVieja = {};
  const pubNueva = {};
  act(() => root.render(<Sonda libro={libro1} pub={pubVieja} />));
  act(() => root.render(<Sonda libro={libro2} pub={pubVieja} />)); // se eligió la lista
  act(() => root.render(<Sonda libro={libro2} pub={pubNueva} />)); // llegó la revisión tras guardar
  act(() => root.render(<Sonda libro={libro2} pub={null} />));
  expect(leido).toEqual([true, false, true, true]);
  act(() => root.unmount());
});

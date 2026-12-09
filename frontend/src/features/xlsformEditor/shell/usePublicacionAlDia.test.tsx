// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { usePublicacionAlDia } from "./usePublicacionAlDia";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

test("la publicación vale para el libro abierto cuando llegó, hasta la siguiente lectura", () => {
  const leido: boolean[] = [];
  function Sonda({ libro, pub, guardado = true }: { libro: object; pub: object | null; guardado?: boolean }) {
    leido.push(usePublicacionAlDia(libro, pub, guardado));
    return null;
  }
  const div = document.createElement("div");
  const root = createRoot(div);
  const libro1 = {};
  const libro2 = {};
  const pubVieja = {};
  const pubNueva = {};
  act(() => root.render(<Sonda libro={libro1} pub={pubVieja} />));
  const pubAntesDelAutosave = {};
  act(() => root.render(<Sonda libro={libro2} pub={pubVieja} guardado={false} />)); // se eligió la lista
  act(() => root.render(<Sonda libro={libro2} pub={pubAntesDelAutosave} guardado={false} />)); // relectura antes del autosave
  act(() => root.render(<Sonda libro={libro2} pub={pubAntesDelAutosave} guardado />)); // autosave, aún sin relectura
  act(() => root.render(<Sonda libro={libro2} pub={pubNueva} guardado />)); // llegó la revisión tras guardar
  act(() => root.render(<Sonda libro={libro2} pub={null} />));
  expect(leido).toEqual([true, false, false, false, true, true]);
  act(() => root.unmount());
});

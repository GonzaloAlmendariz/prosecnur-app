// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { useAlternaAlCambiar } from "./useAlternaAlCambiar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function Sonda({ valor }: { valor: string | null }) {
  const fase = useAlternaAlCambiar(valor);
  return <div data-cambio={fase ?? undefined} />;
}

const fase = () => host.firstElementChild?.getAttribute("data-cambio") ?? null;
const pintar = (valor: string | null) => act(() => root.render(<Sonda valor={valor} />));

describe("useAlternaAlCambiar", () => {
  test("no hay fase en el primer render", () => {
    pintar("uno");
    expect(fase()).toBeNull();
  });

  test("alterna a, b, a con cada cambio de valor", () => {
    pintar("uno");
    pintar("dos");
    expect(fase()).toBe("a");
    pintar("tres");
    expect(fase()).toBe("b");
    pintar("cuatro");
    expect(fase()).toBe("a");
  });

  test("un render con el mismo valor conserva la fase", () => {
    pintar("uno");
    pintar("dos");
    pintar("dos");
    expect(fase()).toBe("a");
  });

  test("pasar a null también cuenta como cambio", () => {
    pintar("uno");
    pintar(null);
    expect(fase()).toBe("a");
  });
});

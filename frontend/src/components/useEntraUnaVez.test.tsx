// @vitest-environment happy-dom
// QA del 19/11: los avisos de Aplicar entraban dos veces (al recibir la respuesta y al rehacerse el panel cuando
// terminaba el trabajo) sin haber cambiado. Mata: un aviso que repite su entrada al volver a montarse.
import { act, StrictMode, type JSX } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SinRecodificarAviso } from "../features/codificacion/SinRecodificarAviso";
import type { CodifSinRecodificar } from "../api/codificacion";
import { olvidarEntradasVistas, useEntraUnaVez } from "./useEntraUnaVez";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

function Aviso({ texto }: { texto: string }) {
  const entra = useEntraUnaVez(`prueba:${texto}`, "sube");
  return <p data-entra={entra}>{texto}</p>;
}

const montar = (nodo: JSX.Element) => act(() => root.render(nodo));
const desmontar = () => act(() => root.render(<></>));
const entra = () => host.querySelector("p, [data-testid='codificacion-sin-recodificar']")?.closest("[data-entra]")?.getAttribute("data-entra") ?? null;

beforeEach(() => {
  olvidarEntradasVistas();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("useEntraUnaVez", () => {
  it("entra la primera vez y no repite al volver a montarse con lo mismo", () => {
    montar(<Aviso texto="a" />);
    expect(entra()).toBe("sube");
    desmontar();
    montar(<Aviso texto="a" />);
    expect(entra()).toBeNull();
  });

  it("si cambia lo que dice, entra otra vez", () => {
    montar(<Aviso texto="a" />);
    desmontar();
    montar(<Aviso texto="b" />);
    expect(entra()).toBe("sube");
  });

  it("el doble montaje de StrictMode no le quita la entrada", () => {
    montar(
      <StrictMode>
        <Aviso texto="a" />
      </StrictMode>,
    );
    expect(entra()).toBe("sube");
  });

  it("el aviso de lo que se entrega sin recodificar no repite su entrada al rehacerse el panel", () => {
    const variables = [{ parent: "p1", label: "Pregunta 1" }] as unknown as CodifSinRecodificar[];
    montar(<SinRecodificarAviso variables={variables} />);
    expect(host.querySelector("[data-entra]")?.getAttribute("data-entra")).toBe("sube");
    desmontar();
    montar(<SinRecodificarAviso variables={variables} />);
    expect(host.querySelector("[data-testid='codificacion-sin-recodificar']")).not.toBeNull();
    expect(host.querySelector("[data-entra]")).toBeNull();
  });
});

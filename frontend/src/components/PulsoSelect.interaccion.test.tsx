// @vitest-environment happy-dom
/**
 * H5: el disparador quedaba en blanco tras elegir cuando el valor inicial era
 * `undefined`. Radix (`Select.Value`) decide si copia el ItemText al
 * disparador según tenga hijos o no; PulsoSelect le pasaba `undefined` al
 * principio y el rótulo después, y al pasar de uno a otro el disparador no
 * mostraba ninguno.
 */
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PulsoSelect } from "./PulsoSelect";

const OPCIONES = [
  { value: "general", label: "General (26)" },
  { value: "proteccion", label: "Protección (12)" },
];

function Controlado({ inicial }: { inicial: string | undefined }) {
  const [valor, setValor] = useState<string | undefined>(inicial);
  return (
    <>
      <PulsoSelect value={valor} onValueChange={setValor} options={OPCIONES} ariaLabel="Sección" placeholder="Elegir sección" />
      <button type="button" data-elegir onClick={() => setValor("proteccion")}>elegir</button>
    </>
  );
}

describe("PulsoSelect controlado", () => {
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

  const disparador = () => contenedor.querySelector('[role="combobox"]')!;
  // Elegir de verdad por el menú: abrir con teclado y confirmar la opción.
  // El defecto solo aparece así, porque Radix copia el ItemText al disparador
  // mientras el menú está montado.
  const elegir = () => {
    act(() => {
      disparador().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    const opcion = [...document.querySelectorAll('[role="option"]')].find((o) => o.textContent?.includes("Protección"));
    expect(opcion, "el menú no se abrió").toBeTruthy();
    act(() => {
      (opcion as HTMLElement).focus();
      opcion!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
  };

  it("sin valor inicial muestra el placeholder y, al elegir, el rótulo", () => {
    act(() => raiz.render(<Controlado inicial={undefined} />));
    expect(disparador().textContent).toContain("Elegir sección");
    elegir();
    expect(disparador().textContent).toContain("Protección (12)");
  });

  it("con valor inicial sigue mostrando el elegido y cambia al elegir otro", () => {
    act(() => raiz.render(<Controlado inicial="general" />));
    expect(disparador().textContent).toContain("General (26)");
    elegir();
    expect(disparador().textContent).toContain("Protección (12)");
  });
});

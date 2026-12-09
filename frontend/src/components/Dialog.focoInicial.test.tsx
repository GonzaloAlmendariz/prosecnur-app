// @vitest-environment happy-dom
/**
 * Foco inicial del overlay del kit (B2 de las mejoras finas, 9 dic 2026). Antes caía en la X de la cabecera y su
 * ayuda "Cerrar" tapaba el contenido al abrir. Ahora va al primer campo del cuerpo o, sin campo, al marco.
 */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Dialog, focoInicialDeOverlay } from "./Dialog";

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
  document.body.innerHTML = "";
});

async function abrir(nodo: ReactNode) {
  await act(async () => {
    root.render(nodo);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function overlay(): HTMLElement {
  const el = document.querySelector<HTMLElement>(".pulso-overlay");
  if (!el) throw new Error("no hay overlay");
  return el;
}

describe("foco inicial del overlay", () => {
  test("con un campo en el cuerpo, el foco va al campo y no a la X", async () => {
    await abrir(
      <Dialog open onOpenChange={() => undefined} title="Nuevo filtro" module={null}>
        <button type="button">Ayuda</button>
        <input aria-label="Nombre" />
      </Dialog>,
    );
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Nombre");
  });

  test("sin campos, el foco va al marco del diálogo, nunca a un botón", async () => {
    await abrir(
      <Dialog
        open
        onOpenChange={() => undefined}
        title="Borrar la campaña"
        module={null}
        footer={<button type="button">Borrar</button>}
      >
        <p>Se borran los envíos programados.</p>
      </Dialog>,
    );
    expect(document.activeElement).toBe(overlay());
  });

  test("lo que el contenido pide con data-autofocus manda", async () => {
    await abrir(
      <Dialog open onOpenChange={() => undefined} title="Caso" module={null}>
        <input aria-label="Primero" />
        <button type="button" data-autofocus="">
          Pedido
        </button>
      </Dialog>,
    );
    expect(document.activeElement?.textContent).toBe("Pedido");
  });

  test("la regla pura ignora campos ocultos y deshabilitados", () => {
    const marco = document.createElement("div");
    marco.innerHTML =
      '<header><button>x</button></header><div class="pulso-dialog__body"><div hidden><input id="a"></div><input id="b" disabled><select id="c"></select></div>';
    document.body.appendChild(marco);
    expect(focoInicialDeOverlay(marco).id).toBe("c");
  });
});

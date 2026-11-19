// @vitest-environment happy-dom
// El inspector del editor de material: el cuerpo funde al cambiar el bloque elegido y NO cuando se edita su
// contenido ni en el primer render; el panel no se remonta (conserva foco y scroll de sus campos).
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";

import { normalizeMaterialPreview } from "../../../api/materialPreview";
import { InspectorDeBloque } from "./InspectorDeBloque";
import { zonasPorBloque } from "./modeloEditor";
import { PREVIEW_FRENTE_JSON, TEMPLATE_FICHA_CAMPO } from "./preview.fixture";

const FRENTE = normalizeMaterialPreview(PREVIEW_FRENTE_JSON);
const FICHA = TEMPLATE_FICHA_CAMPO.pages[0];
const zonas = zonasPorBloque(FRENTE, "ficha");
const noop = () => undefined;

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

function pintar(blockId: string | null, edicion?: Record<string, unknown>) {
  const base = FICHA.blocks.find((b) => b.block_id === blockId) ?? null;
  const block = base && edicion ? { ...base, ...edicion } : base;
  act(() => {
    root.render(
      <InspectorDeBloque
        pageId="ficha"
        block={block}
        zona={blockId ? zonas.get(blockId) ?? null : null}
        notas={{ noDibujado: null, avisos: [], problemas: [] }}
        puedeSubir={false}
        puedeBajar={false}
        onCambiar={noop}
        onMover={noop}
        onQuitar={noop}
        panelProps={{ "data-pulso-panel": "bloque" }}
      />,
    );
  });
}

const cuerpo = () => host.querySelector(".rec-ed-cuerpo");

describe("InspectorDeBloque, cambio de selección", () => {
  test("el primer render no anima y el panel entra de lado", () => {
    pintar("titulo");
    expect(cuerpo()?.getAttribute("data-cambio")).toBeNull();
    expect(host.querySelector("aside")?.getAttribute("data-entra")).toBe("lado");
  });

  test("elegir otro bloque alterna la fase sin remontar el panel", () => {
    pintar("titulo");
    const panel = host.querySelector("aside");
    pintar("qr");
    const primera = cuerpo()?.getAttribute("data-cambio");
    expect(primera).toMatch(/^[ab]$/);
    pintar("titulo");
    expect(cuerpo()?.getAttribute("data-cambio")).not.toBe(primera);
    expect(host.querySelector("aside")).toBe(panel);
  });

  test("editar el contenido del mismo bloque no dispara el fundido", () => {
    pintar("titulo");
    pintar("titulo", { text: "Otro texto" });
    pintar("titulo", { text: "Otro texto más largo" });
    expect(cuerpo()?.getAttribute("data-cambio")).toBeNull();
  });
});

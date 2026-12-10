// @vitest-environment happy-dom
// A10 (X4 H1): "Emparejar" abierto desde el lateral de la ventana angosta quedaba debajo del Sideover y no recibía
// clics, porque PairingDialog y RelationDialog montaban su propio Radix con z-index 101/1001. Con el Dialog del kit se
// apilan sobre el lateral como el selector de pareja, y la pestaña ya no cierra el lateral para abrirlos.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act, type JSX } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.mock("../../../api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../api/client")>()),
  apiCodifColumnas: async () => ({ columnas: ["p10_otro", "p11"] }),
}));

import { Sideover } from "../../../components/Sideover";
import { PairingDialog } from "../PairingDialog";
import { RelationDialog } from "../RelationDialog";
import { pregunta } from "./unidadesDePrueba";

let host: HTMLDivElement;
let root: Root;
let avisos: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  avisos = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  avisos.mockRestore();
});

const cerrada = pregunta("p10", "select_one", {
  parent_label: "Sector de la empresa",
  candidatos_texto: [{ col: "p10_otro", parent_detectado: "p10", confianza: 1 }],
});
const texto = pregunta("p10_otro", "text", { parent_label: "Otro sector, especifique", col_efectiva: "p10_otro" });

function conLateral(dialogo: JSX.Element) {
  return (
    <>
      <Sideover open onOpenChange={() => undefined} title="Detalle de la pregunta">
        <p>Inspector</p>
      </Sideover>
      {dialogo}
    </>
  );
}

const overlays = () => Array.from(document.body.querySelectorAll<HTMLElement>('[role="dialog"]'));

describe.each([
  ["PairingDialog", () => <PairingDialog pregunta={cerrada} onConfirm={() => undefined} onCancel={() => undefined} />, "Emparejar pregunta"],
  ["RelationDialog", () => <RelationDialog source={cerrada} target={texto} onConfirm={() => undefined} onCancel={() => undefined} />, "Emparejar preguntas"],
])("%s es el Dialog del kit", (_nombre, montar, titulo) => {
  test("se monta como overlay del kit, sin capa ni marco propios", async () => {
    await act(async () => { root.render(montar()); });
    const [dialogo] = overlays();
    expect(dialogo.classList.contains("pulso-overlay")).toBe(true);
    expect(dialogo.querySelector("h2")?.textContent).toBe(titulo);
    expect(document.body.querySelector(".pulso-cv2-dialog, .pulso-cv2-overlay, .pulso-preg-velo")).toBeNull();
    expect(dialogo.style.zIndex).toBe("");
    // Nombrado y descrito para el lector de pantalla.
    const descrito = dialogo.getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(descrito)?.textContent?.trim().length ?? 0).toBeGreaterThan(5);
  });

  test("abierto con el lateral, queda encima: es la última capa del kit y la única con foco", async () => {
    await act(async () => { root.render(conLateral(montar())); });
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    const capas = overlays();
    expect(capas.map((c) => c.querySelector("h2")?.textContent)).toEqual(["Detalle de la pregunta", titulo]);
    expect(capas.every((c) => c.classList.contains("pulso-overlay"))).toBe(true);
    // El foco inicial va a la elección, no a la X ni al lateral.
    expect(capas[1].contains(document.activeElement)).toBe(true);
    expect(document.activeElement?.getAttribute("type")).toBe("radio");
  });
});

describe("la pestaña no cierra el lateral para abrir Emparejar", () => {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const landing = fs.readFileSync(path.join(aqui, "..", "PreguntasLanding.tsx"), "utf8");

  test("sin el efecto que cerraba el detalle al abrir un diálogo propio", () => {
    expect(landing).not.toMatch(/dialogoPropio/);
    expect(landing).not.toMatch(/if \(mesa\.emparejando \|\| mesa\.relacion\)/);
  });
});

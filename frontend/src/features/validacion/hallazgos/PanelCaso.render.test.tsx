// @vitest-environment happy-dom
// V-05 de la segunda pasada: el panel del caso abre con el título estable, lleva
// a la vista la pregunta del hallazgo abierto en la mesa y la resalta, y los
// chips llevan a la pregunta de cada hallazgo del caso.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const apiCaso = vi.fn();
vi.mock("../../../api/validacionAuditoria", async (original) => ({ ...(await original<object>()), apiCaso: (...a: unknown[]) => apiCaso(...a) }));

import { CONTEXTO, casoDePrueba } from "./caso.fixture";
import { PanelCaso } from "./PanelCaso";

let host: HTMLDivElement;
let root: Root;
const llevados: string[] = [];

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  apiCaso.mockReset();
  llevados.length = 0;
  Element.prototype.scrollIntoView = function scrollIntoView(this: Element) {
    llevados.push(this.getAttribute("data-variable") ?? "?");
  };
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function pintar(conocido: typeof CONTEXTO | null) {
  return root.render(
    <PanelCaso
      abierto
      idCaso="principal::idx::1"
      idHallazgo="R-sup"
      conocido={conocido}
      casos={["principal::idx::1"]}
      pendientes={new Map([["R-sup", true], ["R-edad", false]])}
      decisiones={[]}
      baseNombre="base"
      onIr={() => undefined}
      onCerrar={() => undefined}
      onVerEnRespuestas={() => undefined}
    />,
  );
}

describe("panel del caso", () => {
  test("con lo que la tabla ya sabe, el título es 'Encuesta 1' desde el primer frame", async () => {
    let resolver: (v: unknown) => void = () => undefined;
    apiCaso.mockReturnValueOnce(new Promise((r) => { resolver = r; }));
    await act(async () => pintar(CONTEXTO));
    expect(document.body.textContent).toContain("Encuesta 1");
    expect(document.body.textContent).not.toContain("Caso Fila 1");
    await act(async () => resolver(casoDePrueba()));
    expect(document.body.textContent).toContain("Encuesta 1");
  });

  test("sin contexto, esqueleto con nombre accesible y nunca 'Caso Fila 1' mientras lee", async () => {
    let resolver: (v: unknown) => void = () => undefined;
    apiCaso.mockReturnValueOnce(new Promise((r) => { resolver = r; }));
    await act(async () => pintar(null));
    expect(document.body.textContent).not.toContain("Caso Fila 1");
    expect(document.body.querySelector(".pulso-hz-caso-titulo-cargando")?.textContent).toBe("Leyendo el caso");
    await act(async () => resolver(casoDePrueba()));
    expect(document.body.querySelector(".pulso-hz-caso-titulo-cargando")).toBeNull();
    expect(document.body.textContent).toContain("Encuesta 1");
  });

  test("abre en la pregunta del hallazgo de la mesa: la resalta y la lleva a la vista", async () => {
    apiCaso.mockResolvedValueOnce(casoDePrueba());
    await act(async () => pintar(CONTEXTO));
    const actuales = [...document.body.querySelectorAll(".pulso-hz-respuestas > [data-actual]")].map((n) => n.getAttribute("data-variable"));
    expect(actuales).toEqual(["supervisor"]);
    expect(llevados).toEqual(["supervisor"]);
  });

  test("los chips nombran los hallazgos del caso y llevan a la pregunta de cada uno", async () => {
    apiCaso.mockResolvedValueOnce(casoDePrueba());
    await act(async () => pintar(CONTEXTO));
    const chips = [...document.body.querySelectorAll<HTMLButtonElement>(".pulso-hz-chip-hallazgo button")];
    expect(chips.map((c) => [c.textContent, c.getAttribute("aria-pressed")])).toEqual([
      ["Edad fuera de rango Decidido", "false"],
      ['Respuesta obligatoria en "Supervisor de mesa" Por decidir', "true"],
    ]);
    await act(async () => chips[0].click());
    const actuales = [...document.body.querySelectorAll(".pulso-hz-respuestas > [data-actual]")].map((n) => n.getAttribute("data-variable"));
    expect(actuales).toEqual(["edad"]);
    expect(llevados).toEqual(["supervisor", "edad"]);
  });

  test("pulsar el chip ya activo vuelve a llevar a su pregunta (X5, H11)", async () => {
    apiCaso.mockResolvedValueOnce(casoDePrueba());
    await act(async () => pintar(CONTEXTO));
    const activo = () => document.body.querySelector<HTMLButtonElement>('.pulso-hz-chip-hallazgo button[aria-pressed="true"]');
    expect(activo()?.textContent).toContain("Supervisor de mesa");
    await act(async () => activo()?.click());
    await act(async () => activo()?.click());
    expect(llevados).toEqual(["supervisor", "supervisor", "supervisor"]);
    expect(activo()?.textContent).toContain("Supervisor de mesa");
  });
});

// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";

import type { CalcMuestraAulasState, CalcMuestraWorkspace } from "../../../../../api/client";
import { useBorradorMarcoStore } from "../borradorMarcoStore";
import { CursosHorarioMarcoTab } from "../CursosHorarioMarcoTab";

/**
 * Ronda 3 (decisión del lead, opción C): el borrador de la pestaña sobrevive al
 * cambio de pestaña (store del feature) y el navegador avisa al recargar o
 * cerrar solo si hay cambios sin confirmar.
 */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const workspace = { version: 2, frame_mode: "opinion_universitaria", aulas_config: {} } as unknown as CalcMuestraWorkspace;
const aulasState = {
  frame: {
    schema: "calc_muestra_aulas_frame_v1",
    frame_hash: "borrador-test",
    aula_frame: [{ classroom_id: "CH-1", faculty: "PSICOLOGÍA", eligible_n: 30, included: true }],
    audit: [{ metric: "classroom_included_n", value: 1 }],
    warnings: [],
  },
} as unknown as CalcMuestraAulasState;

let root: Root | null = null;
let host: HTMLDivElement | null = null;
function montar() {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(
      <CursosHorarioMarcoTab
        workspace={workspace}
        aulasState={aulasState}
        facultades={["PSICOLOGÍA", "DERECHO"]}
        onWorkspace={() => {}}
        onReconstruir={() => {}}
        puedeReconstruir
      />,
    );
  });
}
function desmontar() {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
}
// El grupo "Confirmar cambios / Descartar cambios" solo aparece con pendientes.
// (El texto del estado no sirve aquí: con este fixture manda "no verificable".)
const hayPendientes = () => host?.querySelector('[aria-label="Cambios pendientes"]') != null;
const salir = () => {
  const evento = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(evento);
  return evento.defaultPrevented;
};

afterEach(() => {
  desmontar();
  act(() => useBorradorMarcoStore.getState().guardar(null));
});

describe("borrador de Cursos-horario fuera de la pestaña", () => {
  it("sin cambios no se arma el aviso al salir", () => {
    montar();
    expect(hayPendientes()).toBe(false);
    expect(salir()).toBe(false);
  });

  it("cambiar de pestaña y volver conserva el borrador, y con cambios el aviso se arma", () => {
    montar();
    const sw = host!.querySelector<HTMLButtonElement>('button[aria-label="PSICOLOGÍA participa del estudio"]');
    expect(sw).not.toBeNull();
    act(() => sw!.click());
    expect(hayPendientes()).toBe(true);
    expect(salir()).toBe(true);

    desmontar(); // cambiar de pestaña desmonta la vista
    montar();
    expect(hayPendientes()).toBe(true);
    const otra = host!.querySelector('button[aria-label="PSICOLOGÍA participa del estudio"]');
    expect(otra?.getAttribute("aria-checked")).toBe("false");
  });

  it("descartar desarma el aviso", () => {
    montar();
    act(() => host!.querySelector<HTMLButtonElement>('button[aria-label="PSICOLOGÍA participa del estudio"]')!.click());
    expect(salir()).toBe(true);
    const descartar = [...host!.querySelectorAll("button")].find((b) => b.textContent === "Descartar cambios");
    act(() => descartar!.click());
    expect(salir()).toBe(false);
  });
});

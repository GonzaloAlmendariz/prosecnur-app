// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as acreditacion from "./acreditacion/sync/scopePrefetch";
import * as telefonico from "./telefonico/sync/scopePrefetch";

const pedir = vi.hoisted(() => vi.fn(() => new Promise(() => {})));
vi.mock("../../../../../api/client", () => ({ apiMonitoreoState: pedir }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  pedir.mockClear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each([["telefónico", telefonico], ["acreditación", acreditacion]] as const)(
  "%s: una lectura que termina después de salir del módulo no pide las siguientes",
  (_nombre, perfil) => {
    let plazos!: ReturnType<typeof telefonico.usePrefetchTimeouts>;
    const Perfil = () => {
      plazos = perfil.usePrefetchTimeouts();
      return null;
    };
    const refs = () => ({
      stateByScopeRef: { current: new Map() },
      warmedScopesRef: { current: new Set<string>() },
      inFlightScopeRef: { current: new Map() },
      scopeCacheEpochRef: { current: 0 },
    });
    const raiz = createRoot(document.createElement("div"));
    act(() => raiz.render(<Perfil />));
    perfil.schedulePrefetchScopes(refs(), plazos, ["phone_summary"], () => 10);
    vi.advanceTimersByTime(20);
    expect(pedir).toHaveBeenCalledTimes(1);

    act(() => raiz.unmount());
    perfil.schedulePrefetchScopes(refs(), plazos, ["phone_summary"], () => 10);
    vi.advanceTimersByTime(20);
    expect(pedir).toHaveBeenCalledTimes(1);
  },
);

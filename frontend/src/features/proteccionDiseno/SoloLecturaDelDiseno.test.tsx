// @vitest-environment happy-dom
// Protección del diseño (ADR 0162): la página protegida apaga sus campos y los devuelve al desbloquear; la guardia
// de apiFetch no deja salir una ruta de diseño; la regla de rutas es la misma que la del motor.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { apiFetch } from "../../api/core";
import { normalizarProteccionDiseno, PROTECCION_DISENO_VACIA, rutaDeDisenoBloqueada } from "../../api/proteccionDiseno";
import { useProteccionDisenoStore } from "./store";
import { SoloLecturaDelDiseno } from "./SoloLecturaDelDiseno";

const RUTAS = [
  { metodo: "POST", patron: "^/api/hojas-ruta/config$" },
  { metodo: "*", patron: "^/api/calc-muestra/componente$" },
  { metodo: "PUT", patron: "^/api/planner/perfiles$" },
];

function poner(bloqueada: boolean) {
  act(() => {
    useProteccionDisenoStore.setState({
      estado: { ...PROTECCION_DISENO_VACIA, activa: true, bloqueada, rutasBloqueadas: RUTAS },
      sesion: null,
    });
  });
}

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useProteccionDisenoStore.setState({ estado: PROTECCION_DISENO_VACIA, sesion: null });
  vi.restoreAllMocks();
});

describe("SoloLecturaDelDiseno", () => {
  test("bloqueado apaga campos, interruptores y casillas; deja libres botones, pestañas y búsquedas", () => {
    poner(true);
    act(() =>
      root.render(
        <SoloLecturaDelDiseno>
          <input aria-label="N" defaultValue="400" />
          <select aria-label="Confianza"><option>95</option></select>
          <button type="button" role="switch" aria-checked="false" aria-label="Con reemplazo" />
          <button type="button" role="tab" aria-selected="true">Muestra</button>
          <button type="button">Descargar</button>
          <input type="search" aria-label="Buscar distrito" />
          <div data-protegido-libre><input aria-label="Filtro de la tabla" /></div>
          <input aria-label="Ya apagado" disabled />
        </SoloLecturaDelDiseno>,
      ),
    );
    const q = (sel: string) => host.querySelector(sel) as HTMLInputElement;
    expect(host.querySelector('[data-diseno-protegido="true"]')).not.toBeNull();
    expect(q('[aria-label="N"]').disabled).toBe(true);
    expect(q('[aria-label="N"]').value).toBe("400");
    expect(q('[aria-label="Confianza"]').disabled).toBe(true);
    expect(q('[role="switch"]').disabled).toBe(true);
    expect(q('[role="tab"]').disabled).toBe(false);
    expect(q("button:not([role])").disabled).toBe(false);
    expect(q('[type="search"]').disabled).toBe(false);
    expect(q('[aria-label="Filtro de la tabla"]').disabled).toBe(false);

    // Al desbloquear vuelven los que apagó; el que ya venía apagado sigue apagado.
    poner(false);
    expect(q('[aria-label="N"]').disabled).toBe(false);
    expect(q('[role="switch"]').disabled).toBe(false);
    expect(q('[aria-label="Ya apagado"]').disabled).toBe(true);
    expect(host.querySelector("[data-diseno-protegido]")).toBeNull();
  });
});

describe("guardia de escrituras", () => {
  test("con el candado, una ruta de diseño no sale; una lectura y otra escritura sí", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }));
    poner(true);
    await expect(apiFetch("/api/hojas-ruta/config", { method: "POST" })).rejects.toMatchObject({ code: "E_DISENO_PROTEGIDO" });
    await expect(apiFetch("/api/calc-muestra/componente?x=1", { method: "DELETE" })).rejects.toMatchObject({ code: "E_DISENO_PROTEGIDO" });
    expect(fetch).not.toHaveBeenCalled();
    await apiFetch("/api/hojas-ruta/state");
    await apiFetch("/api/hojas-ruta/workspace", { method: "POST" });
    await apiFetch("/api/planner/estudio", { method: "PUT" });
    expect(fetch).toHaveBeenCalledTimes(3);
    poner(false);
    await apiFetch("/api/hojas-ruta/config", { method: "POST" });
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  test("la regla de rutas y el normalizador", () => {
    expect(rutaDeDisenoBloqueada(RUTAS, "post", "/api/hojas-ruta/config")).toBe(true);
    expect(rutaDeDisenoBloqueada(RUTAS, "GET", "/api/hojas-ruta/config")).toBe(false);
    expect(rutaDeDisenoBloqueada(RUTAS, "PUT", "api/planner/perfiles")).toBe(true);
    expect(rutaDeDisenoBloqueada(RUTAS, "PUT", "/api/planner/equipo")).toBe(false);
    const e = normalizarProteccionDiseno({ activa: true, bloqueada: true, desde: "2026-12-11T10:00:00Z", rutas_bloqueadas: [{ metodo: "post", patron: "^/x$" }, {}] });
    expect(e).toMatchObject({ activa: true, bloqueada: true, rutasBloqueadas: [{ metodo: "POST", patron: "^/x$" }] });
    // Sin `activa` no hay bloqueo aunque el motor mande `bloqueada`.
    expect(normalizarProteccionDiseno({ bloqueada: true }).bloqueada).toBe(false);
    expect(normalizarProteccionDiseno(null)).toEqual(PROTECCION_DISENO_VACIA);
  });
});

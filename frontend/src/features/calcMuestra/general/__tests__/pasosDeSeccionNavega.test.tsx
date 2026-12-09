// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PasosDeSeccion } from "../PasosDeSeccion";
import { pasosDeSeccion } from "../modeloPestanas";
import { pestanaDelPaso } from "../../universidad/ui/pasosAulas";

/**
 * Gonzalo, 09-12-2026, Barridos por grupo › Selección: "no importa la pestaña que selecciones no se cambia la
 * vista". La barra "1 Archivo, 2 Selección aleatoria, 3 Resumen, 4 Unidades" se lee como pestañas y no navegaba.
 */
const PESTANAS = [
  { id: "seleccion-marco", label: "Archivo del marco" },
  { id: "seleccion-sorteo", label: "Selección aleatoria" },
  { id: "seleccion-corrida", label: "Resumen" },
  { id: "seleccion-unidades", label: "Unidades" },
];

let host: HTMLDivElement | null = null;
afterEach(() => { host?.remove(); host = null; });

function montar(onElegir?: (id: string) => void) {
  host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(<PasosDeSeccion titulo="Selección de Estudiantes" pasos={pasosDeSeccion(PESTANAS, "seleccion-marco")} onElegir={onElegir} />));
  return host;
}

describe("la barra de pasos abre la pestaña de cada paso", () => {
  it("cada paso es un botón que elige su pestaña", () => {
    const elegir = vi.fn();
    const h = montar(elegir);
    const botones = [...h.querySelectorAll<HTMLButtonElement>("button.cmg-paso-boton")];
    expect(botones).toHaveLength(4);
    act(() => botones[3].click());
    expect(elegir).toHaveBeenCalledWith("seleccion-unidades");
    act(() => botones[1].click());
    expect(elegir).toHaveBeenLastCalledWith("seleccion-sorteo");
    expect(botones[0].getAttribute("aria-current")).toBe("step");
  });

  it("sin manejador queda como indicador, sin botones", () => {
    const h = montar();
    expect(h.querySelectorAll("button")).toHaveLength(0);
    expect(h.querySelector("li[aria-current=step]")).not.toBeNull();
  });

  it("en aulas un paso abre la primera de sus pestañas", () => {
    const tabs = [{ id: "objetivo", label: "Objetivo" }, { id: "metodo", label: "Método" }, { id: "laboratorio", label: "Laboratorio" }];
    expect(pestanaDelPaso("calculo", "metodo", tabs)).toBe("metodo");
    expect(pestanaDelPaso("calculo", "no-existe", tabs)).toBeNull();
  });
});

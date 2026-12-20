// @vitest-environment happy-dom
/** Buenas prácticas en Publicación, Paquete: la lista con su enlace al bloque, y la lista vacía dice qué se comprobó. */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { Practica } from "../modelo/buenasPracticasTablero";
import { COMPROBACIONES, SugerenciasDePracticas } from "./SugerenciasDePracticas";

function dibujar(practicas: Practica[], onVer?: (p: string, b: string) => void) {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  const raiz = createRoot(host);
  act(() => raiz.render(<SugerenciasDePracticas practicas={practicas} onVer={onVer} />));
  return { host, cerrar: () => { act(() => raiz.unmount()); host.remove(); } };
}

it("cada sugerencia dice su nivel al lector de pantalla y la de un bloque lleva a Diseño", () => {
  const onVer = vi.fn();
  const { host, cerrar } = dibujar([
    { regla: "hueco", nivel: "consejo", texto: "Un bloque deja un espacio en blanco debajo.", paginaId: null, bloqueId: null },
    { regla: "sin_valores", nivel: "aviso", texto: '"Medio" no escribe sus valores.', paginaId: "p1", bloqueId: "b7" },
  ]);
  const filas = [...host.querySelectorAll(".tablero-publicacion-practicas > li")];
  expect(filas.map((f) => f.getAttribute("data-nivel"))).toEqual(["consejo", "aviso"]);
  expect(filas[1].textContent).toContain("Aviso: ");
  expect(filas[0].querySelector("button")).toBeNull();
  cerrar();
  const otra = dibujar([{ regla: "sin_valores", nivel: "aviso", texto: "x", paginaId: "p1", bloqueId: "b7" }], onVer);
  act(() => (otra.host.querySelector("button") as HTMLButtonElement).click());
  expect(onVer).toHaveBeenCalledWith("p1", "b7");
  otra.cerrar();
});

it("sin sugerencias dice qué se comprobó", () => {
  const { host, cerrar } = dibujar([]);
  expect(host.querySelector(".tablero-publicacion-practicas-vacio")?.textContent).toBe(`Sin sugerencias. ${COMPROBACIONES}`);
  cerrar();
});

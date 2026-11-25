// @vitest-environment happy-dom
/**
 * Anclas que la lectura del dibujo (`escenas/lecturaDelDibujo.ts`) busca para emparejar marcas por código y no por
 * orden: la fila de la tabla dice el código de su opción (`data-ancla`) y cada capa de una barra apilada, la clave de su
 * tramo (`data-opcion`). Sin ellas, la cifra y el tramo viajarían al de la misma posición aunque fuera otra opción.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";
import { Tabla } from "./Tabla";
import { TramosApilados, type Tramo } from "./TramosApilados";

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
});

it("cada fila del cuerpo de la tabla lleva el código de su opción en data-ancla", () => {
  const r = resultadoDePrueba("frecuencia", 200, [
    ["3", "Mucho", 0.5, 100, "publicable"],
    ["1", "Nada", 0.3, 60, "publicable"],
    ["2", "Poco", 0.2, 40, "publicable"],
  ]);
  act(() => root.render(<Tabla bloque={bloqueDePrueba("tabla")} carga={{ estado: "listo", resultado: r }} contexto={contextoDePrueba()} resaltado={null} />));
  const anclas = [...host.querySelectorAll<HTMLElement>(".tb-tabla tbody tr")].map((tr) => tr.dataset.ancla);
  expect(anclas.length).toBe(3);
  expect(new Set(anclas)).toEqual(new Set(["3", "1", "2"]));
});

it("cada capa de la barra apilada lleva la clave de su tramo en data-opcion, también la repetida", () => {
  const tramo = (clave: string, proporcion: number): Tramo => ({ clave, proporcion, cifra: null, claro: false, estilo: {}, titulo: null });
  act(() => root.render(<TramosApilados grupoQa="t" tramos={[tramo("4", 0.5), tramo("2", 0.3), tramo("4", 0.2)]} />));
  expect([...host.querySelectorAll<HTMLElement>(".tb-tramo-capa")].map((c) => c.dataset.opcion)).toEqual(["4", "2", "4~2"]);
});

// @vitest-environment happy-dom
/**
 * K2 (revisión de contratos): una dona con más de 8 opciones reúne las menores en "Otras opciones". El arco conserva
 * su tamaño (geometría), pero el navegador no escribe un porcentaje que sea la suma de cifras publicadas: el rótulo
 * dice "Otras opciones (N)" y cada opción reunida sigue en la leyenda con su propia cifra.
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { formatoPorcentaje } from "../modelo/formato";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";
import { Dona } from "./Dona";

const VALORES = [0.21, 0.16, 0.13, 0.11, 0.1, 0.09, 0.07, 0.065, 0.035, 0.02];
const r = resultadoDePrueba(
  "frecuencia",
  1000,
  VALORES.map((v, i) => [String(i + 1), `Opción ${i + 1}`, v, Math.round(v * 1000), "publicable"] as [string, string, number, number, "publicable"]),
);

it("ningún texto del bloque es la suma de dos o más cifras publicadas", () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  const raiz = createRoot(host);
  act(() => raiz.render(<Dona bloque={bloqueDePrueba("dona", { variables: ["P1"] }, { titulo: "Medio" })} carga={{ estado: "listo", resultado: r }} contexto={contextoDePrueba()} resaltado={null} />));
  const textos = [...host.querySelectorAll("*")].filter((e) => e.children.length === 0).map((e) => (e.textContent ?? "").trim());
  // La dona reúne las tres menores (6.5, 3.5 y 2.0 %): su suma, 12.0 %, y la de las dos menores, 5.5 %, no son cifras
  // de ninguna opción, así que no pueden aparecer escritas.
  const sumas = new Set([formatoPorcentaje(0.12), formatoPorcentaje(0.055)]);
  expect(textos.filter((t) => sumas.has(t))).toEqual([]);
  expect(textos).toContain("Otras opciones (3)");
  // Cada reunida, con su propia cifra.
  for (const v of [0.065, 0.035, 0.02]) expect(textos).toContain(formatoPorcentaje(v));
  act(() => raiz.unmount());
  host.remove();
});

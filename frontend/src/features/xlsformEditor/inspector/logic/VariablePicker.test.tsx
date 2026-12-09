// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";
import { VariablePicker } from "./VariablePicker";
import type { LogicVariable } from "../../logic";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const variables: LogicVariable[] = [
  { name: "nombre_m", label: "Primer nombre", baseType: "text" },
  { name: "edad_m", label: "¿Cuántos años cumplidos tiene ${nombre_m}?", baseType: "integer" },
];

test("la pregunta elegida cita otra respuesta con su etiqueta, no con ${nombre}", () => {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(<VariablePicker variables={variables} selected="edad_m" onChange={() => {}} />));
  const texto = host.textContent ?? "";
  expect(texto).toContain("¿Cuántos años cumplidos tiene [Primer nombre]?");
  expect(texto).not.toContain("${nombre_m}");
  act(() => root.unmount());
});

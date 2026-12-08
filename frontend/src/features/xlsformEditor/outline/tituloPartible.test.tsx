// Mata: un código como título ("personas_por_habitacion") partido en "personas_por_habitacio / n" a 1024 px.
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { tituloPartible } from "./tituloPartible";

test("un código se parte después de cada guion bajo; un texto con espacios queda igual", () => {
  expect(renderToStaticMarkup(<strong>{tituloPartible("personas_por_habitacion")}</strong>)).toBe("<strong>personas_<wbr/>por_<wbr/>habitacion</strong>");
  expect(tituloPartible("¿Cuántas personas viven aquí?")).toBe("¿Cuántas personas viven aquí?");
  expect(tituloPartible("edad")).toBe("edad");
});

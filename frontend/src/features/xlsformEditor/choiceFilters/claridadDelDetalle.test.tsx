// Lectura del detalle de un filtro. Mata: el título de un aviso partido en un renglón por cada trozo ("Con", la
// respuesta en negrita y el resto), las respuestas de la pregunta anterior cortadas a lo ancho, y el "elige una
// respuesta" cuando la pregunta anterior pide escribir un número.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { ChoiceFiltersView } from "./ChoiceFiltersView";

const wb: XlsformEditorWorkbook = {
  survey: {
    columns: ["type", "name", "label", "choice_filter"],
    rows: [
      ["select_one dep", "dep", "Departamento", ""],
      ["select_one prov", "prov", "Provincia", "dep = ${dep}"],
      ["integer", "edad", "Edad", ""],
      ["select_one programa", "programa", "Programa", "edad_min <= ${edad}"],
    ],
  },
  choices: {
    columns: ["list_name", "name", "label", "dep", "edad_min"],
    rows: [
      ["dep", "lima", "Lima", "", ""], ["dep", "piura", "Piura", "", ""],
      ["prov", "lima_p", "Lima provincia", "lima", ""],
      ["programa", "jovenes", "Jóvenes", "", "18"], ["programa", "adultos", "Adultos", "", "30"],
    ],
  },
  settings: { columns: [], rows: [] },
};
const pintar = (seleccionada: string) => renderToStaticMarkup(
  <MemoryRouter>
    <ChoiceFiltersView open structure={parseBuilderStructure(wb.survey)} choicesColumns={wb.choices.columns} choicesRows={wb.choices.rows}
      seleccionada={seleccionada} onSeleccionar={() => {}} workbook={wb} onWorkbookChange={() => {}} />
  </MemoryRouter>,
);

test("el título de un aviso va entero en un solo elemento", () => {
  const html = pintar("prov");
  expect(html).toMatch(/<span class="xcf-diag__titulo">Con <b>Piura<\/b> la lista queda vacía<\/span>/);
});

test("con una pregunta anterior numérica, la vista previa pide escribir un valor", () => {
  const html = pintar("programa");
  expect(html).toMatch(/Escribe un valor en (&quot;|")Si responde(&quot;|") para ver las opciones\./);
  expect(html).not.toContain("Elige una respuesta");
});

test("las respuestas de la pregunta anterior bajan de línea en vez de salirse de la caja", () => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const css = fs.readFileSync(path.join(dir, "../styles/xf-filtros-zona.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const regla = (sel: string) => css.match(new RegExp(`(?:^|\\})\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^{}]*)\\}`))?.[1] ?? "";
  expect(regla(".xfz-resp")).toMatch(/white-space:\s*normal/);
  expect(regla(".xfz-resp__t")).toMatch(/overflow-wrap:\s*anywhere/);
});

test("el buscador de la lista queda arriba mientras la lista se desplaza", () => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const css = fs.readFileSync(path.join(dir, "../styles/xf-filtros-zona.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const regla = (sel: string) => css.match(new RegExp(`(?:^|\\})\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^{}]*)\\}`))?.[1] ?? "";
  expect(regla(".xcf-lista__cabeza")).toMatch(/position:\s*sticky/);
  expect(regla(".xcf-lista__cabeza")).toMatch(/top:\s*0/);
});

test("en una columna angosta la nota baja bajo el nombre de la opción y el nombre no se parte letra por letra", () => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const css = fs.readFileSync(path.join(dir, "../styles/xf-filtros-zona.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  expect(css).toMatch(/\.xfz-ve\s*\{\s*container:\s*xfz-ve\s*\/\s*inline-size;?\s*\}/);
  const bloque = css.match(/@container xfz-ve \(max-width: 480px\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
  expect(bloque).toMatch(/\.xfz-ops\.is-cascada \.xfz-op__nota\s*\{\s*grid-column:\s*2;\s*grid-row:\s*2;\s*\}/);
  // Solo la cascada cambia: los demás controles conservan su grilla.
  for (const sel of bloque.match(/[^{}]+(?=\{)/g) ?? []) expect(sel).toContain("is-cascada");
});

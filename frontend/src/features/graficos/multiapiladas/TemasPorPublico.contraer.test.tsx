import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { VarWithSource } from "../useVariables";
import { TemasPorPublico, type TemaPublicos } from "./TemasPorPublico";

vi.mock("../VariablePicker", () => ({ default: () => <span data-picker="" /> }));

const publicos = ["docentes", "estudiantes", "egresados"];
const variables = ["docentes", "estudiantes"].map((source) => ({ source, name: "p1", label: "Tutoría", tipo: "select_one", seccion: "" }) as unknown as VarWithSource);
const tema = (n: number, vars = ["docentes$p1", "estudiantes$p1"]): TemaPublicos => ({ key: `t${n}`, title: `Tema ${n}`, vars });
const pintar = (temas: TemaPublicos[], publicosOpcionales = false) => renderToStaticMarkup(
  <TemasPorPublico temas={temas} publicos={publicos} variables={variables} publicosOpcionales={publicosOpcionales} onChange={() => undefined} nuevoTema={(n) => tema(n, [])} />);
const abiertos = (html: string) => (html.match(/aria-expanded="true"/g) ?? []).length;

describe("temas contraídos", () => {
  it("un solo tema no se contrae; con dos queda abierto el primero; desde tres, ninguno", () => {
    expect(pintar([tema(1)])).not.toContain("aria-expanded");
    expect(abiertos(pintar([tema(1), tema(2)]))).toBe(1);
    expect(abiertos(pintar([tema(1), tema(2), tema(3)]))).toBe(0);
  });
  it("un tema sin preguntas queda abierto", () => {
    expect(abiertos(pintar([tema(1), tema(2), tema(3, [])]))).toBe(1);
  });
});

describe("públicos que no participan", () => {
  it("en la multiapilada se ofrecen al pie del tema; en los demás gráficos llevan su línea", () => {
    expect((pintar([tema(1)], true).match(/data-picker/g) ?? []).length).toBe(2);
    expect(pintar([tema(1)], true)).toContain("Egresados");
    expect((pintar([tema(1)]).match(/data-picker/g) ?? []).length).toBe(3);
  });
});

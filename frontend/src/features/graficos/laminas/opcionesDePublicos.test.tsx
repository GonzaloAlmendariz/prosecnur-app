import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Slide } from "../../../api/graficos";

const escala = [{ name: "1", label: "Correo" }, { name: "2", label: "Redes" }];
const variables = [
  { name: "medio", source: "docentes", choices: escala }, { name: "medio", source: "egresados", choices: escala },
  { name: "sede", source: "egresados", choices: [{ name: "1", label: "Lima" }] },
];
vi.mock("../useVariables", async (original) => ({ ...(await original<object>()), useVariables: () => ({ variables, sources: [{}, {}] }) }));
const { admiteListaUnica, ListaUnicaLamina, OrdenPublicosCapitulo } = await import("./OpcionesDePublicos");

const dos = (a: string, b: string, extra: object = {}, args: object = {}) => ({
  id: "s", tipo: "p_slide_2_graficos",
  payload: { izquierda: { graficador: "p_barras_agrupadas", args: { var: a, ...args } }, derecha: { graficador: "p_barras_agrupadas", args: { var: b } }, ...extra },
}) as unknown as Slide;

describe("Una sola lista de respuestas", () => {
  it("se ofrece con las mismas respuestas en los dos gráficos", () => {
    expect(admiteListaUnica(dos("docentes$medio", "egresados$medio"), variables as never)).toBe(true);
    expect(admiteListaUnica(dos("docentes$medio", "egresados$sede"), variables as never)).toBe(false);
    expect(admiteListaUnica(dos("docentes$medio", "egresados$medio", {}, { cruces: ["sexo"] }), variables as never)).toBe(false);
  });
  it("se ofrece si la misma pregunta difiere en alguna opción, no en otra pregunta ni con listas muy distintas", () => {
    const con = (name: string, source: string, ...r: string[]) => ({ name, source, choices: r.map((label) => ({ name: label, label })) });
    const v = [con("m", "a", "Radio", "Redes", "Web", "Afiches"), con("m", "b", "Radio", "Redes", "Web", "Reuniones"), con("n", "b", "Radio", "Redes", "Web", "Reuniones"), con("m", "c", "Radio", "Redes", "Cine", "Diario")];
    expect(admiteListaUnica(dos("a$m", "b$m"), v as never)).toBe(true);
    expect(admiteListaUnica(dos("a$m", "b$n"), v as never)).toBe(false);
    expect(admiteListaUnica(dos("a$m", "c$m"), v as never)).toBe(false);
  });
  it("va encendida salvo que la lámina la apague", () => {
    expect(renderToStaticMarkup(<ListaUnicaLamina slide={dos("docentes$medio", "egresados$medio")} />)).toContain('aria-checked="true"');
    expect(renderToStaticMarkup(<ListaUnicaLamina slide={dos("docentes$medio", "egresados$medio", { meta: { lista_unica: false } })} />)).toContain('aria-checked="false"');
  });
});

describe("Orden de los públicos", () => {
  const sep = (meta: object) => ({ id: "s", tipo: "p_slide_seccion", payload: { titulo: "A", meta } }) as unknown as Slide;
  it("es del capítulo, no del subcapítulo ni de una lámina", () => {
    expect(renderToStaticMarkup(<OrdenPublicosCapitulo slide={sep({})} />)).toContain("Orden de los públicos");
    expect(renderToStaticMarkup(<OrdenPublicosCapitulo slide={sep({ nivel: "subcapitulo" })} />)).toBe("");
    expect(renderToStaticMarkup(<OrdenPublicosCapitulo slide={dos("a", "b")} />)).toBe("");
  });
});

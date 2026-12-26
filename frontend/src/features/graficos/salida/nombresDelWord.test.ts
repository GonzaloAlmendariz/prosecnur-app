import { describe, expect, it } from "vitest";
import type { Slide } from "../../../api/graficos";
import { capitulosRepetidos, conTituloDeFigura, figurasSinTitulo } from "./nombresDelWord";

const lamina = (id: string, tipo: string, payload: object) => ({ id, tipo, payload }) as unknown as Slide;
const uno = (id: string, graficador: string, args: object, extra: object = {}) => lamina(id, "p_slide_1_grafico", { titulo: "", grafico: { graficador, args }, ...extra });
const seccion = (id: string, titulo: string, meta?: object) => lamina(id, "p_slide_seccion", { titulo, meta });
const variables = [{ name: "sexo", label: "Sexo", tipo: "select_one", seccion: "", source: "default" }];

describe("nombres que el Word necesita", () => {
  const panorama = uno("a", "p_panorama", { vars: ["default$*"] }, { meta: { nombre: "Panorama de públicos" } });

  it("lista la figura que sale sin título, con el nombre de su lámina como propuesta", () => {
    expect(figurasSinTitulo([seccion("s", "Uno"), panorama], variables)).toEqual([{ slideId: "a", posicion: 2, slot: null, propuesta: "Panorama de públicos" }]);
  });

  it("no lista lo que ya tiene nombre ni una cobertura que es una sola cifra", () => {
    const conPregunta = uno("b", "p_barras_apiladas", { var: "sexo" });
    const conTitulo = uno("c", "p_panorama", { vars: ["default$*"] }, { titulo: "Satisfacción por público" });
    const cifra = uno("d", "p_cobertura", { bases: ["default"] }, { meta: { nombre: "Cobertura y participación" } });
    expect(figurasSinTitulo([conPregunta, conTitulo, cifra], variables)).toEqual([]);
    expect(figurasSinTitulo([uno("e", "p_cobertura", { bases: ["default"], universos: { default: "900" } }, { meta: { nombre: "Cobertura" } })], variables)).toHaveLength(1);
  });

  it("el título escrito quita la figura de la lista y va en la lámina o en su gráfico", () => {
    const [f] = figurasSinTitulo([panorama], variables);
    const [s] = conTituloDeFigura([panorama], f, " Panorama ");
    expect(s.payload).toMatchObject({ titulo: "Panorama" });
    expect(figurasSinTitulo([s], variables)).toEqual([]);
    const dos = lamina("d", "p_slide_2_graficos", { titulo: "Perfil", izquierda: { graficador: "p_barras_apiladas", args: { var: "sexo" } }, derecha: { graficador: "p_barras_multiapiladas", args: { vars: ["a", "b"] } } });
    const [g] = figurasSinTitulo([dos], variables);
    expect(g.slot).toBe("derecha");
    expect(conTituloDeFigura([dos], g, "Batería")[0].payload).toMatchObject({ titulo: "Perfil", derecha: { args: { titulo: "Batería", vars: ["a", "b"] } } });
  });

  it("señala los capítulos que se llaman igual, también el que el Word abre solo", () => {
    expect(capitulosRepetidos([panorama, seccion("s1", "Perfil"), seccion("s2", "Resultados")]).map((c) => c.slideId)).toEqual(["s2"]);
    expect(capitulosRepetidos([seccion("s1", "1. Servicio"), seccion("s2", "2. SERVICIO"), seccion("s3", "Servicio", { nivel: "subcapitulo" })]).map((c) => c.slideId)).toEqual(["s1", "s2"]);
    expect(capitulosRepetidos([seccion("s1", "Perfil"), panorama, seccion("s2", "Resultados")])).toEqual([]);
  });
});

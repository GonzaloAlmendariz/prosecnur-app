import { describe, expect, it } from "vitest";
import type { Slide } from "../../../api/graficos";
import { normalizeBasesEscritas } from "../../../api/graficosBasesEscritas";
import { basesVigentes, conBaseConfirmada, conBasesCorregidas, laminasConBaseEscrita } from "./basesEscritas";

const lamina = (id: string, base?: string): Slide => ({ id, tipo: "p_slide_1_grafico", payload: { titulo: id, base } } as unknown as Slide);
const slides = [lamina("a", "Base: 420 encuestas"), lamina("b"), lamina("c", "Base: total de hogares"), lamina("d", "Base: 420 hogares del distrito")];
const revisadas = [
  { slideId: "a", escrita: "Base: 420 encuestas", casos: [348], propuesta: "", porGrafico: false },
  { slideId: "d", escrita: "Base: 420 hogares del distrito", casos: [348], propuesta: "Base: 348 hogares del distrito", porGrafico: false },
];

describe("bases escritas que no coinciden con el gráfico", () => {
  it("sólo compara las que llevan una cifra", () => {
    expect(laminasConBaseEscrita(slides).map((s) => s.id)).toEqual(["a", "d"]);
  });

  it("corregir liga la base genérica a los datos y conserva las palabras propias", () => {
    const r = conBasesCorregidas(slides, revisadas);
    expect(r.map((s) => (s.payload as { base?: string }).base)).toEqual(["", undefined, "Base: total de hogares", "Base: 348 hogares del distrito"]);
    expect(basesVigentes(r, revisadas)).toEqual([]);
  });

  it("con dos gráficos de distinta base, el pie nombra la de cada uno", () => {
    const r = conBasesCorregidas(slides, [{ ...revisadas[0], casos: [181, 420], porGrafico: true }]);
    expect(r[0].payload).toMatchObject({ base: "", meta: { base_por_grafico: true } });
  });

  it("no pisa un texto que cambió después de la revisión", () => {
    const editadas = [lamina("a", "Base: 348 personas"), ...slides.slice(1)];
    expect(conBasesCorregidas(editadas, [revisadas[0]])).toBe(editadas);
  });

  it("una base confirmada no se vuelve a avisar y conserva su texto", () => {
    const r = conBaseConfirmada(slides, revisadas[0]);
    expect((r[0].payload as { base?: string }).base).toBe("Base: 420 encuestas");
    expect(basesVigentes(r, revisadas).map((x) => x.slideId)).toEqual(["d"]);
  });

  it("el normalizador acepta una sola cifra suelta y descarta lo que no identifica lámina", () => {
    expect(normalizeBasesEscritas({ laminas: [{ slide_id: "a", escrita: "Base: 1", casos: 3, propuesta: null }, { escrita: "x", casos: [1] }] }))
      .toEqual([{ slideId: "a", escrita: "Base: 1", casos: [3], propuesta: null, porGrafico: false }]);
    expect(normalizeBasesEscritas(null)).toEqual([]);
  });
});

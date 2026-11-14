// X2 H8 (QA de la oleada 2): tras vaciar el plan, `foco=<id>` seguía en la dirección nombrando una lámina que ya no
// existe. Se borra en la transición de "tenía láminas" a "no tiene"; un enlace que llega antes que el plan no se toca.
import { describe, expect, it } from "vitest";
import { focoHuerfanoTrasVaciar } from "./LaminasWorkbench";

describe("foco tras vaciar el plan", () => {
  it("vaciar con una lámina en foco borra el foco", () => {
    expect(focoHuerfanoTrasVaciar({ antes: 52, ahora: 0, foco: "s-wbd1oegv" })).toBe(true);
    expect(focoHuerfanoTrasVaciar({ antes: 1, ahora: 0, foco: "s-a:g2" })).toBe(true);
  });

  it("un enlace con foco antes de que cargue el plan se conserva", () => {
    expect(focoHuerfanoTrasVaciar({ antes: 0, ahora: 0, foco: "s-wbd1oegv" })).toBe(false);
    expect(focoHuerfanoTrasVaciar({ antes: 0, ahora: 52, foco: "s-wbd1oegv" })).toBe(false);
  });

  it("sin foco o con láminas no hay nada que borrar", () => {
    expect(focoHuerfanoTrasVaciar({ antes: 52, ahora: 0, foco: null })).toBe(false);
    expect(focoHuerfanoTrasVaciar({ antes: 52, ahora: 51, foco: "s-a" })).toBe(false);
  });
});

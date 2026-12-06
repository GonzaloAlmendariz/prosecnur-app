// Rutas con filtro de una repetición (decisiones del lead al integrar, 2026-12-03): la raíz de la instancia sale de
// settings name ("data" por defecto) y dentro del filtro solo van sin ${} las preguntas de esa repetición.
import { describe, expect, it } from "vitest";
import { aXlsform, deXlsform } from "./index";
import { ctxC } from "./pruebas/contexto";
import type { Nodo } from "../tipos";

const menores = (b: Nodo): Nodo => ({ k: "cuentaDonde", rep: "miembros", c: { k: "cmp", a: { k: "preg", id: "edad_m" }, op: "<", b } });

describe("rutas con filtro de una repetición", () => {
  it("usa data como raíz cuando el formulario no declara otra", () => {
    expect(aXlsform(menores({ k: "num", v: 18 }), ctxC()).texto).toBe("count(/data/miembros[edad_m < 18])");
  });

  it("usa la raíz del formulario y la vuelve a leer", () => {
    const ctx = { ...ctxC(), raiz: "encuesta_hogares" };
    const n = menores({ k: "num", v: 18 });
    const texto = aXlsform(n, ctx).texto;
    expect(texto).toBe("count(/encuesta_hogares/miembros[edad_m < 18])");
    expect(deXlsform(texto, ctx)).toEqual(n);
  });

  it("una pregunta de fuera de la repetición conserva sus llaves dentro del filtro", () => {
    const n = menores({ k: "preg", id: "n_miembros" });
    const texto = aXlsform(n, ctxC()).texto;
    expect(texto).toBe("count(/data/miembros[edad_m < ${n_miembros}])");
    expect(deXlsform(texto, ctxC())).toEqual(n);
  });

  it("incluye las secciones que contienen la repetición y la vuelve a leer", () => {
    const ctx = { ...ctxC(), rutasRepeticion: { miembros: "Part1/miembros" } };
    const n = menores({ k: "num", v: 18 });
    const texto = aXlsform(n, ctx).texto;
    expect(texto).toBe("count(/data/Part1/miembros[edad_m < 18])");
    expect(deXlsform(texto, ctx)).toEqual(n);
    const donde: Nodo = { k: "donde", pr: "edad_m", c: { k: "cmp", a: { k: "preg", id: "edad_m" }, op: ">=", b: { k: "num", v: 18 } } };
    const t2 = aXlsform(donde, ctx).texto;
    expect(t2).toBe("/data/Part1/miembros[edad_m >= 18]/edad_m");
    expect(deXlsform(t2, ctx)).toEqual(donde);
  });
});

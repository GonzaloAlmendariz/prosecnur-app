import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const estado = { valor: { fase: "lista", datos: { categorias: [
  { codigo: "1", etiqueta: "Sí", n: 80, pct: 80, residual: false },
  { codigo: "2", etiqueta: "No", n: 15, pct: 15, residual: false },
  { codigo: "99", etiqueta: "No sabe", n: 5, pct: 5, residual: true },
] } } as unknown };
vi.mock("./useCategoriasGrafico", () => ({ useCategoriasGrafico: () => ({ ...(estado.valor as object), reintentar: () => undefined }) }));
// El render en servidor lee el estado inicial del store: los cortos del estudio se dan por el hook.
const cortos: { mapa: Record<string, string> | undefined } = { mapa: undefined };
vi.mock("./useRotulosCortos", () => ({ useRotulosCortos: () => cortos.mapa }));
const { SelectorCategorias } = await import("./SelectorCategorias");

const pintar = (variable: string, valor: unknown, modo: "excluir" | "elegir" = "excluir", extra: { variasPreguntas?: boolean } = {}) => renderToStaticMarkup(createElement(SelectorCategorias, {
  id: "x", etiqueta: createElement("label", null, "Excluir respuestas"), variable, scope: "active", graficador: "p_pie", valor, modo,
  onCambio: () => undefined, nota: null, textoRespaldo: createElement("input", { "data-respaldo": "si" }), ...extra,
}));

// Gonzalo: no pedir códigos separados por comas; mostrar las categorías de la pregunta.
describe("selector de categorías", () => {
  it("con la pregunta elegida muestra sus categorías en lista, con el interruptor apagado en las excluidas", () => {
    const html = pintar("b$p1", ["99"]);
    expect(html).toContain("No sabe");
    expect(html).toMatch(/aria-checked="false"[^>]*title="Código 99/);
    expect(html).toContain("Una excluida");
    expect(html).not.toContain("data-respaldo");
  });
  it("U14: con el rótulo corto del estudio la ficha lo muestra y deja el completo en el title; guarda el código", () => {
    cortos.mapa = { "No sabe": "NS" };
    const html = pintar("b$p1", ["99"]);
    cortos.mapa = undefined;
    expect(html).toMatch(/title="No sabe\. Código 99, 5 casos"[^>]*>.*?<span class="pulso-lr-rotulo">NS</);
    expect(html).toContain(">Sí<");
  });
  it("sin un conteo que sea el del gráfico (varias preguntas, ordenamiento) la lista va sin cifra ni barra", () => {
    const lista = estado.valor as { fase: string; datos: object };
    expect(pintar("b$p1", [])).toContain("pulso-lr-cifra");
    for (const html of [pintar("b$p1", [], "excluir", { variasPreguntas: true }), (estado.valor = { ...lista, datos: { ...lista.datos, tipo: "rank" } }, pintar("b$p1", []))]) {
      expect(html).toContain(">Sí<");
      expect(html).not.toMatch(/pulso-lr-(cifra|pista)|casos/);
    }
    estado.valor = lista;
  });
  it("sin pregunta lo dice según el modo; sin lista cae al texto de respaldo", () => {
    expect(pintar("", [])).toContain("Sin pregunta: no hay categorías que excluir.");
    expect(pintar("", [], "elegir")).toContain("Sin pregunta: no hay categorías que elegir.");
    estado.valor = { fase: "sin_lista" };
    expect(pintar("b$p1", [])).toContain("data-respaldo");
  });
  it("oleada I2, ítem 1: el respaldo de códigos sólo aparece sin lista; con error se dice y se ofrece reintentar", () => {
    estado.valor = { fase: "error", mensaje: "El servidor no respondió" };
    const html = pintar("b$p1", []);
    expect(html).not.toContain("data-respaldo");
    expect(html).toContain("No se pudieron leer las categorías: El servidor no respondió");
    expect(html).toContain("Reintentar");
  });
});

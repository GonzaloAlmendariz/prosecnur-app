// P17 del loop (19/11): con el teclado se anunciaba "E1_age está sobre E1_age" y "no está sobre ninguna pregunta" a cada
// flecha. Mata: anunciar la propia fila o repetir el mismo destino.
import type { Active, Over } from "@dnd-kit/core";
import { describe, expect, it } from "vitest";
import { anunciosDeArrastre } from "./arrastre";

const active = { id: "E1_age" } as Active;
const over = (id: string) => ({ id }) as Over;

describe("anuncios del arrastre de Preguntas", () => {
  it("solo se anuncia cuando cambia el destino real", () => {
    anunciosDeArrastre.onDragStart({ active });
    expect(anunciosDeArrastre.onDragOver({ active, over: over("E1_age") })).toBeUndefined();
    expect(anunciosDeArrastre.onDragOver({ active, over: null })).toBeUndefined();
    expect(anunciosDeArrastre.onDragOver({ active, over: over("ump") })).toBe("E1_age está sobre ump.");
    expect(anunciosDeArrastre.onDragOver({ active, over: over("ump") })).toBeUndefined();
    expect(anunciosDeArrastre.onDragOver({ active, over: null })).toBe("E1_age ya no está sobre ninguna pregunta.");
    expect(anunciosDeArrastre.onDragOver({ active, over: over("E1_age") })).toBeUndefined();
  });
  it("cada arrastre empieza sin destino anunciado", () => {
    anunciosDeArrastre.onDragStart({ active });
    anunciosDeArrastre.onDragOver({ active, over: over("ump") });
    anunciosDeArrastre.onDragStart({ active });
    expect(anunciosDeArrastre.onDragOver({ active, over: over("ump") })).toBe("E1_age está sobre ump.");
  });
});

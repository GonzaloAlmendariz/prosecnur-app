import { describe, expect, it } from "vitest";
import { limiteGuardado } from "./pistaDelTirador";
import type { Bloque } from "../../modelo/tipos";

const seccion = {
  id: "s1",
  tipo: "texto",
  posicion: { columna: 0, fila: 0, ancho: 12, alto: 1 },
  consulta: null,
  aspecto: { estilo: "seccion", texto: "Perfil" },
} as unknown as Bloque;

describe("título de sección de una fila", () => {
  it("no pide más espacio", () => {
    expect(limiteGuardado(seccion, { estado: "listo" } as never)).toBeNull();
  });
  it("un texto común de una fila sí lo pide", () => {
    const texto = { ...seccion, aspecto: { texto: "Nota" } } as unknown as Bloque;
    expect(limiteGuardado(texto, { estado: "listo" } as never)?.texto).toBe("El texto necesita más espacio.");
  });
});

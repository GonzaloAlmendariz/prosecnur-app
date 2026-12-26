import { afterEach, describe, expect, it, vi } from "vitest";
import { cargarCategorias } from "./useCategoriasGrafico";

const pedido = vi.hoisted(() => vi.fn());
vi.mock("../../../api/graficos", () => ({ apiGraficosCategorias: pedido }));
vi.mock("../../../api/core", () => ({ getSession: () => "s", ApiError: class ApiError extends Error {} }));

afterEach(() => pedido.mockReset());

describe("categorías de una pregunta", () => {
  it("dos pedidos a la vez de la misma pregunta hacen una sola lectura", async () => {
    pedido.mockResolvedValue({ categorias: [{ codigo: "1" }] });
    const [a, b] = await Promise.all([cargarCategorias("b$x", "active", "p_pie"), cargarCategorias("b$x", "active", "p_pie")]);
    expect(pedido).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
  });
  it("una lectura fallida no se recuerda: la siguiente vuelve a pedir", async () => {
    pedido.mockRejectedValueOnce(new Error("sin conexión")).mockResolvedValueOnce({ categorias: [] });
    await expect(cargarCategorias("b$y", "active")).rejects.toThrow("sin conexión");
    await cargarCategorias("b$y", "active");
    expect(pedido).toHaveBeenCalledTimes(2);
  });
});

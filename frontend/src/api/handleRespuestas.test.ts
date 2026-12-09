import { describe, expect, test, vi } from "vitest";

import { ApiError, handle, mensajeSinCuerpoLegible } from "./core";
import { causaDelError, CAUSA_SIN_MOTOR } from "../components/errorPresentation";
import { MENSAJE_SIN_MOTOR } from "./motorDisponible";

vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });

const html = "<!doctype html><html><head><title>502 Bad Gateway</title></head><body><h1>Bad Gateway</h1></body></html>";

describe("handle ante respuestas que no son el JSON del motor", () => {
  test("un error con cuerpo HTML no muestra la página: dice la causa", async () => {
    const error = await handle(new Response(html, { status: 502 })).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("HTTP_502");
    expect((error as Error).message).not.toMatch(/<|html|Bad Gateway/i);
    expect((error as Error).message).toMatch(/motor de la app no pudo responder/);
  });

  test("un error con volcado largo de varias líneas tampoco se muestra", () => {
    const volcado = "Error in readRDS(path): error reading from connection\nCalls: <Anonymous> -> readRDS\nExecution halted";
    expect(mensajeSinCuerpoLegible(500, volcado)).not.toMatch(/readRDS/);
  });

  test("un texto corto de una línea pasa tal cual", async () => {
    const error = await handle(new Response("Sesión no encontrada", { status: 400 })).catch((e: unknown) => e);
    expect((error as Error).message).toBe("Sesión no encontrada · HTTP_400");
  });

  test("404 y 413 sin cuerpo dicen qué pasó", () => {
    expect(mensajeSinCuerpoLegible(404, "")).toMatch(/no tiene/);
    expect(mensajeSinCuerpoLegible(413, "")).toMatch(/demasiado grande/);
    expect(mensajeSinCuerpoLegible(418, "")).toBe("El motor rechazó el pedido (HTTP 418).");
  });

  test("el error JSON del motor se conserva", async () => {
    const cuerpo = JSON.stringify({ error: { code: "E_BAD_FILE", message: "El archivo no se pudo leer." } });
    const error = await handle(new Response(cuerpo, { status: 400 })).catch((e: unknown) => e);
    expect((error as ApiError).code).toBe("E_BAD_FILE");
    expect((error as Error).message).toBe("El archivo no se pudo leer. · E_BAD_FILE");
  });

  test("un 200 que no es JSON no revienta con el SyntaxError del navegador", async () => {
    const error = await handle(new Response(html, { status: 200 })).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("E_RESPUESTA_ILEGIBLE");
    expect((error as Error).message).not.toMatch(/Unexpected token|JSON/);
  });

  test("un 200 vacío devuelve null en lugar de fallar", async () => {
    await expect(handle(new Response("", { status: 200 }))).resolves.toBeNull();
  });

  test("un 200 con JSON se lee igual que antes", async () => {
    await expect(handle(new Response('{"ok":true}', { status: 200 }))).resolves.toEqual({ ok: true });
  });
});

describe("la causa en llano reconoce el mensaje nuevo", () => {
  test("SinRespuestaDelMotor y el mensaje del navegador dan la misma causa", () => {
    expect(causaDelError(MENSAJE_SIN_MOTOR)).toBe(CAUSA_SIN_MOTOR);
    expect(causaDelError("Failed to fetch")).toBe(CAUSA_SIN_MOTOR);
  });
});

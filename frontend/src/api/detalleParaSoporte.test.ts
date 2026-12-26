import { expect, it } from "vitest";
import { handle } from "./core";
import { detalleParaSoporte, sinReferencia } from "./detalleParaSoporte";

const responder = (error: Record<string, unknown>) =>
  new Response(JSON.stringify({ error }), { status: 400 });

it("un error interno guarda su detalle por referencia, sin los parámetros del pedido", async () => {
  const res = responder({
    code: "E_MISSING_FILE_ID",
    message: "La app no pudo completar esta acción (ref. 7F3A21C4). Reintenta y, si se repite, envía el detalle a soporte.",
    tecnico: "Falta 'file_id' en el body.",
  });
  Object.defineProperty(res, "url", { value: "http://127.0.0.1:8787/api/carga/data?nombre=Ana" });
  const error = await handle(res).catch((e: Error) => e) as Error;
  const detalle = detalleParaSoporte(error.message);
  expect(detalle).toContain("Referencia: 7F3A21C4\nCódigo: E_MISSING_FILE_ID (HTTP 400)\nPedido: /api/carga/data\nDetalle: Falta 'file_id' en el body.");
  expect(detalle).not.toContain("Ana");
  expect(sinReferencia(error.message)).toMatch(/^La app no pudo completar esta acción\. Reintenta/);
});

it("un error que la persona corrige no lleva detalle", async () => {
  const error = await handle(responder({ code: "E_X", message: "Elige una encuesta." })).catch((e: Error) => e) as Error;
  expect(detalleParaSoporte(error.message)).toBeNull();
});

// @vitest-environment happy-dom
import { afterEach, describe, expect, test, vi } from "vitest";
import { apiFetch } from "./core";
import { lecturaCompartida, lecturasEnCamino } from "./lecturaCompartida";

afterEach(() => vi.unstubAllGlobals());

describe("lecturaCompartida", () => {
  test("dos lecturas iguales a la vez hacen un solo pedido", async () => {
    let llamadas = 0;
    let soltar: (v: unknown) => void = () => {};
    const leer = () => { llamadas += 1; return new Promise((r) => { soltar = r; }); };
    const a = lecturaCompartida("x", leer);
    const b = lecturaCompartida("x", leer);
    expect(llamadas).toBe(1);
    soltar({ ok: 1 });
    await expect(a).resolves.toEqual({ ok: 1 });
    await expect(b).resolves.toEqual({ ok: 1 });
    expect(lecturasEnCamino()).toBe(0);
  });

  test("al llegar se olvida: la lectura siguiente vuelve a pedir", async () => {
    let llamadas = 0;
    const leer = async () => { llamadas += 1; return llamadas; };
    await lecturaCompartida("y", leer);
    await lecturaCompartida("y", leer);
    expect(llamadas).toBe(2);
  });

  test("una lectura que empieza después de una escritura no se une a la de antes", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
    let llamadas = 0;
    const leer = () => { llamadas += 1; return new Promise(() => {}); };
    void lecturaCompartida("z", leer);
    await apiFetch("/api/recopiladores/campaigns/telefonica/config", { method: "PUT" });
    void lecturaCompartida("z", leer);
    expect(llamadas).toBe(2);
  });

  test("un fallo llega a todos los que esperaban y no queda guardado", async () => {
    let llamadas = 0;
    const leer = () => { llamadas += 1; return Promise.reject(new Error("caído")); };
    const a = lecturaCompartida("w", leer);
    const b = lecturaCompartida("w", leer);
    await expect(a).rejects.toThrow("caído");
    await expect(b).rejects.toThrow("caído");
    await expect(lecturaCompartida("w", leer)).rejects.toThrow("caído");
    expect(llamadas).toBe(2);
  });
});

// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { estadoDeLaCola, lecturaDeLaApp, moduloDeLaRuta, vaciarCola } from "./colaDeLecturas";
import { apiFetch, SESSION_KEY } from "./core";

type Pendiente = { url: string; responder: () => void };
let pedidos: Pendiente[] = [];
const ir = (ruta: string) => window.history.pushState({}, "", ruta);
const urls = () => pedidos.map((x) => x.url);
const paso = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => {
  vi.useFakeTimers();
  vaciarCola();
  pedidos = [];
  localStorage.clear();
  ir("/");
  vi.stubGlobal("fetch", vi.fn((url: string) => new Promise<Response>((resolve) => {
    pedidos.push({ url: String(url), responder: () => resolve(new Response(JSON.stringify({ url }), { status: 200 })) });
  })));
});
afterEach(() => {
  vaciarCola();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("cola de lecturas", () => {
  it("manda dos lecturas a la vez y las demás al terminar esas", async () => {
    for (const n of [1, 2, 3]) void apiFetch(`/api/carga/${n}`);
    await paso();
    expect(urls()).toEqual(["/api/carga/1", "/api/carga/2"]);
    pedidos[0].responder();
    await paso();
    expect(urls()).toEqual(["/api/carga/1", "/api/carga/2", "/api/carga/3"]);
  });

  it("un módulo recién abierto espera un instante antes de la tercera", async () => {
    void apiFetch("/api/carga/0");
    pedidos[0].responder();
    await paso();
    ir("/analitica");
    for (const n of [1, 2, 3]) void apiFetch(`/api/analitica/${n}`);
    pedidos[1].responder();
    await paso(200);
    expect(urls()).not.toContain("/api/analitica/3");
    await paso(60);
    expect(urls()).toContain("/api/analitica/3");
  });

  it("al salir, lo que no empezó deja de estar delante del módulo nuevo", async () => {
    ir("/carga");
    const viejas = [1, 2, 3, 4].map((n) => apiFetch(`/api/carga/${n}`));
    await paso(300);
    ir("/analitica");
    void apiFetch("/api/analitica/estado");
    pedidos[0].responder();
    pedidos[1].responder();
    await paso(300);
    expect(urls().slice(2)).toEqual(["/api/analitica/estado"]);
    // Con el motor libre se piden, así que quien esperaba la respuesta no queda colgado.
    pedidos[2].responder();
    await paso(700);
    pedidos[3].responder();
    await paso(700);
    pedidos[4].responder();
    await Promise.all(viejas);
    expect(estadoDeLaCola()).toEqual({ enElMotor: 0, enFila: 0 });
  });

  it("volver al módulo pide la lectura retirada sin esperar al motor libre", async () => {
    ir("/carga");
    for (const n of [1, 2, 3]) void apiFetch(`/api/carga/${n}`);
    ir("/analitica");
    pedidos[0].responder();
    pedidos[1].responder();
    await paso(100);
    expect(pedidos).toHaveLength(2);
    ir("/carga");
    void apiFetch("/api/carga/3");
    await paso(260);
    expect(urls().slice(2)).toEqual(["/api/carga/3"]);
  });

  it("una escritura nunca espera en la fila", async () => {
    for (const n of [1, 2, 3, 4]) void apiFetch(`/api/carga/${n}`);
    void apiFetch("/api/carga/config", { method: "PUT", body: "{}" });
    await paso();
    expect(urls()).toContain("/api/carga/config");
  });

  it("una lectura igual en camino se comparte y cada lector lee su cuerpo", async () => {
    const a = apiFetch("/api/carga/estado");
    const b = apiFetch("/api/carga/estado");
    await paso();
    expect(pedidos).toHaveLength(1);
    pedidos[0].responder();
    const [x, y] = await Promise.all([a, b]);
    expect(await x.json()).toEqual(await y.json());
  });

  it("tras una escritura no se une a la lectura anterior", async () => {
    void apiFetch("/api/carga/estado");
    void apiFetch("/api/carga/config", { method: "PUT", body: "{}" });
    void apiFetch("/api/carga/estado");
    await paso();
    expect(urls().filter((u) => u === "/api/carga/estado")).toHaveLength(2);
  });

  it("una lectura abortada antes de empezar no llega al motor", async () => {
    void apiFetch("/api/carga/1");
    void apiFetch("/api/carga/2");
    const control = new AbortController();
    const tercera = apiFetch("/api/carga/3", { signal: control.signal });
    const rechazo = expect(tercera).rejects.toMatchObject({ name: "AbortError" });
    control.abort();
    await rechazo;
    pedidos[0].responder();
    await paso(1000);
    expect(urls()).not.toContain("/api/carga/3");
  });

  it("al abrir otro proyecto se descarta lo que esperaba del anterior", async () => {
    localStorage.setItem(SESSION_KEY, "a");
    void apiFetch("/api/carga/1");
    void apiFetch("/api/carga/2");
    const rechazo = expect(apiFetch("/api/carga/3")).rejects.toMatchObject({ name: "AbortError" });
    localStorage.setItem(SESSION_KEY, "b");
    pedidos[0].responder();
    await rechazo;
    expect(pedidos).toHaveLength(2);
  });

  it("el estado de la app y las descargas no esperan", () => {
    expect(lecturaDeLaApp("/api/system/health")).toBe(true);
    expect(lecturaDeLaApp("/api/jobs/12")).toBe(true);
    expect(lecturaDeLaApp("/api/analitica/frecuencias/download?x=1")).toBe(true);
    expect(lecturaDeLaApp("/api/analitica/config")).toBe(false);
    expect(moduloDeLaRuta("/analitica")).toBe("analitica");
    expect(moduloDeLaRuta("/monitoreo/avance/zonas")).toBe("monitoreo");
  });
});

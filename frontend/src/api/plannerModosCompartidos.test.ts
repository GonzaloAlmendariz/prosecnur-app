// Las vistas que preguntan juntas por los modos del estudio comparten una lectura; otra sesión o declarar en la
// Ficha vuelven a pedirla.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const espia = vi.hoisted(() => ({ sid: "s1", llamadas: 0 }));
vi.mock("./core", () => ({
  getSession: () => espia.sid,
  headers: () => ({}),
  apiFetch: async () => { espia.llamadas += 1; return new Response("{}"); },
  handle: async (r: Response) => r.json(),
}));

const { apiPlannerModos, olvidarPlannerModos, VIGENCIA_DE_MODOS_MS } = await import("./planner");

beforeEach(() => {
  espia.sid = "s1";
  espia.llamadas = 0;
  olvidarPlannerModos();
});
afterEach(() => vi.useRealTimers());

describe("lectura compartida de los modos", () => {
  it("varias preguntas a la vez hacen una sola lectura", async () => {
    await Promise.all([apiPlannerModos(), apiPlannerModos(), apiPlannerModos()]);
    await apiPlannerModos();
    expect(espia.llamadas).toBe(1);
  });

  it("otra sesión, una lectura fresca o el fin de la vigencia vuelven al motor", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    await apiPlannerModos();
    espia.sid = "s2";
    await apiPlannerModos();
    expect(espia.llamadas).toBe(2);
    await apiPlannerModos({ fresco: true });
    expect(espia.llamadas).toBe(3);
    vi.setSystemTime(Date.now() + VIGENCIA_DE_MODOS_MS + 1);
    await apiPlannerModos();
    expect(espia.llamadas).toBe(4);
  });
});

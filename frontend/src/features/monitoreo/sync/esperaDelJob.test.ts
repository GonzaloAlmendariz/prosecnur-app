import { afterEach, describe, expect, it, vi } from "vitest";
import { intentosDeEspera, intervaloDeEspera, TOPE_DE_ESPERA_MS } from "./esperaDelJob";

vi.mock("../../../api/jobs", () => ({ apiJobStatus: vi.fn() }));
import { apiJobStatus } from "../../../api/jobs";
import { esperarJobDeSync } from "./esperarJobDeSync";

describe("espera del job de sincronización", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.mocked(apiJobStatus).mockReset();
  });

  it("el ritmo suma unos 20 minutos, no 90 segundos", () => {
    let total = 0;
    for (let i = 0; i < intentosDeEspera(); i += 1) total += intervaloDeEspera(i);
    expect(total).toBeGreaterThanOrEqual(TOPE_DE_ESPERA_MS);
    expect(total).toBeLessThan(TOPE_DE_ESPERA_MS + 5000);
    expect(intervaloDeEspera(0)).toBe(350);
    expect(intervaloDeEspera(89)).toBe(1000);
    expect(intervaloDeEspera(90)).toBe(3000);
  });

  it("un job que tarda tres minutos termina bien en vez de declararse fallido a los 90 s", async () => {
    vi.useFakeTimers();
    const inicio = Date.now();
    vi.mocked(apiJobStatus).mockImplementation(async () => (
      Date.now() - inicio < 180_000 ? { status: "running", progress: {} } : { status: "done", progress: {} }
    ) as never);
    const promesa = esperarJobDeSync("job-1");
    await vi.advanceTimersByTimeAsync(200_000);
    await expect(promesa).resolves.toMatchObject({ status: "done" });
  });
});

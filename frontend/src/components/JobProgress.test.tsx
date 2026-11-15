import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { JobProgress as Progreso, JobSnapshot } from "../api/jobs";

const estado = vi.hoisted(() => ({ snapshot: null as JobSnapshot<unknown> | null }));

vi.mock("../hooks/useJob", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../hooks/useJob")>()),
  useJob: () => ({ snapshot: estado.snapshot, error: "", cancel: async () => undefined, retrying: false, pollFailure: null }),
}));

import { JobProgress } from "./JobProgress";

function corriendo(progress: Partial<Progreso> | null): JobSnapshot<unknown> {
  return { status: "running", progress } as unknown as JobSnapshot<unknown>;
}

const texto = (html: string) => html.replace(/<[^>]+>/g, "|").split("|").map((t) => t.trim()).filter(Boolean);

beforeEach(() => {
  estado.snapshot = null;
});

describe("JobProgress: una sola señal (A10)", () => {
  test('sin porcentaje ni mensaje propio: el rótulo y la barra; ni "Trabajando..." ni puntos sueltos', () => {
    estado.snapshot = corriendo({ phase: "running", message: "Trabajando..." });
    const html = renderToStaticMarkup(<JobProgress label="Generando el Word" jobId="j1" />);
    expect(texto(html)).toEqual(["Generando el Word", "Cancelar"]);
    expect(html).not.toContain("job-progress-phase");
    expect(html).not.toContain("job-progress-foot");
  });

  test("sin mensaje, la etapa se dice una vez", () => {
    estado.snapshot = corriendo({ phase: "render" });
    const vistos = texto(renderToStaticMarkup(<JobProgress label="Exportar" jobId="j1" />));
    expect(vistos.filter((t) => t === "Renderizando")).toHaveLength(1);
    expect(vistos).not.toContain("…");
  });

  test("con mensaje propio, la etapa no se repite en una insignia", () => {
    estado.snapshot = corriendo({ phase: "kobo_fetch", message: "120 respuestas recibidas", percent: 40, current: 2, total: 5 });
    const html = renderToStaticMarkup(<JobProgress label="Actualizar" jobId="j1" />);
    const vistos = texto(html);
    expect(vistos).toContain("120 respuestas recibidas");
    expect(vistos).not.toContain("Leyendo respuestas");
    expect(vistos).toContain("40%");
    expect(html).toContain("2/5");
  });

  test("antes del primer sondeo tampoco hay texto genérico", () => {
    const vistos = texto(renderToStaticMarkup(<JobProgress label="Preparando las páginas" jobId="j1" />));
    expect(vistos).toEqual(["Preparando las páginas", "Cancelar"]);
  });
});

import { beforeEach, describe, expect, test, vi } from "vitest";

const avisar = vi.fn();
vi.mock("../../../components/avisoConDeshacer", () => ({ avisarConDeshacer: (...a: unknown[]) => avisar(...a) }));

import type { MonitoreoState } from "../../../api/monitoreo";
import { avisarDecisionDeCaso } from "./avisarDecisionDeCaso";

const con = (previa?: Record<string, unknown>) =>
  ({ config: { monitoreo_profile: { reconciliation_decisions: { manual_case_reconciliations: previa ? { r1: previa } : {} } } } }) as unknown as MonitoreoState;

beforeEach(() => avisar.mockReset());

describe("deshacer la decisión de un caso", () => {
  test("sin decisión previa la retira; con una exclusión previa la repone con su nota", async () => {
    const guardar = vi.fn().mockResolvedValue(true);
    avisarDecisionDeCaso({ response_id: "r1", action: "include_with_caveat", candidate_id: "p" }, con(), guardar);
    expect(avisar.mock.calls[0][0]).toBe("Caso incluido con salvedad");
    await avisar.mock.calls[0][1]();
    expect(guardar).toHaveBeenLastCalledWith({ response_id: "r1", action: "undo" });
    avisarDecisionDeCaso({ response_id: "r1", action: "undo" }, con({ action: "keep_excluded", note: "Repetida" }), guardar);
    await avisar.mock.calls[1][1]();
    expect(guardar).toHaveBeenLastCalledWith({ response_id: "r1", action: "keep_excluded", note: "Repetida" });
  });

  test("no ofrece deshacer lo que no puede reponer y dice cuando no se guardó", async () => {
    avisarDecisionDeCaso({ response_id: "r1", action: "undo" }, con({ action: "include_with_caveat" }), vi.fn());
    avisarDecisionDeCaso({ response_id: "r1", action: "undo" }, con(), vi.fn());
    expect(avisar).not.toHaveBeenCalled();
    avisarDecisionDeCaso({ response_id: "r1", action: "keep_excluded" }, con(), vi.fn().mockResolvedValue(false));
    await expect(avisar.mock.calls[0][1]()).rejects.toThrow("sigue como estaba");
  });
});

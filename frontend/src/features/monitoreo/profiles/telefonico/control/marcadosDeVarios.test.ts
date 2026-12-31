import { beforeEach, describe, expect, test, vi } from "vitest";

const api = vi.hoisted(() => ({
  apiSupervisionDesmarcar: vi.fn(),
  apiSupervisionDesmarcarVarios: vi.fn(),
  apiSupervisionMarcados: vi.fn(),
  apiSupervisionMarcar: vi.fn(),
  apiSupervisionMarcarVarios: vi.fn(),
}));
const avisar = vi.hoisted(() => vi.fn());
vi.mock("../../../../../api/monitoreoTelefonico", () => api);
vi.mock("../../../../../components/avisoConDeshacer", () => ({ avisarConDeshacer: avisar }));

import { useToasterStore } from "../../../../../components/toasterStore";
import { useMarcadosDeSupervisionStore } from "./marcadosDeSupervision";

const marcado = (codigo: string, nota = "") => ({ codigo, nota, marcadoEn: "t" });
const store = () => useMarcadosDeSupervisionStore.getState();

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  avisar.mockReset();
  useToasterStore.getState().limpiar();
  useMarcadosDeSupervisionStore.setState({ marcados: [marcado("A", "Voz distinta")], supervisados: [], enCurso: [] });
});

describe("supervisión de varios casos", () => {
  test("un solo aviso, y deshacer quita solo los que no estaban marcados", async () => {
    api.apiSupervisionMarcarVarios.mockResolvedValue({ marcados: [marcado("A", "Voz distinta"), marcado("B"), marcado("C")], omitidos: [] });
    api.apiSupervisionDesmarcarVarios.mockResolvedValue([marcado("A", "Voz distinta")]);
    await store().marcarVarios(["A", "B", "C"]);
    expect(avisar).toHaveBeenCalledOnce();
    expect(avisar.mock.calls[0][0]).toBe("2 casos en supervisión");
    await avisar.mock.calls[0][1]();
    expect(api.apiSupervisionDesmarcarVarios).toHaveBeenCalledWith(["B", "C"]);
    expect(store().marcados.map((m) => m.codigo)).toEqual(["A"]);
  });

  test("los que el motor no marcó se dicen con su motivo", async () => {
    api.apiSupervisionMarcarVarios.mockResolvedValue({ marcados: [marcado("A")], omitidos: [{ codigo: "Z", motivo: "El caso Z ya se supervisó." }] });
    await store().marcarVarios(["Z"]);
    expect(avisar).not.toHaveBeenCalled();
    expect(useToasterStore.getState().toasts[0]).toMatchObject({ tono: "error", mensaje: "1 caso sin marcar", detalle: "El caso Z ya se supervisó." });
  });

  test("al deshacer un retiro vuelven con su nota", async () => {
    api.apiSupervisionDesmarcarVarios.mockResolvedValue([]);
    api.apiSupervisionMarcarVarios.mockResolvedValue({ marcados: [marcado("A")], omitidos: [] });
    api.apiSupervisionMarcar.mockResolvedValue([marcado("A", "Voz distinta")]);
    await store().quitarVarios(["A", "B"]);
    expect(api.apiSupervisionDesmarcarVarios).toHaveBeenCalledWith(["A"]);
    await avisar.mock.calls[0][1]();
    expect(api.apiSupervisionMarcar).toHaveBeenCalledWith({ codigo: "A", nota: "Voz distinta" });
    expect(store().marcados[0].nota).toBe("Voz distinta");
  });
});

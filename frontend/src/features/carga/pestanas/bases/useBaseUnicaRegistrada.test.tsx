// @vitest-environment happy-dom
// C-01: la lectura del registro de la base única publica su estado. "Leyendo" y
// "falló" no se confunden con "no hay registro", y la página espera la lectura.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type { EstudioPayload } from "../../../../api/estudio";

const { apiEstudioGet } = vi.hoisted(() => ({ apiEstudioGet: vi.fn<() => Promise<EstudioPayload>>() }));
vi.mock("../../../../api/estudio", () => ({ apiEstudioGet }));

import { useBaseUnicaRegistrada, type BaseUnicaRegistrada } from "./useBaseUnicaRegistrada";

let host: HTMLDivElement;
let root: Root;
let ultimo: BaseUnicaRegistrada | null = null;

function Sonda({ activo }: { activo: boolean }) {
  ultimo = useBaseUnicaRegistrada(activo, "firma");
  return null;
}

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  apiEstudioGet.mockReset();
  ultimo = null;
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("useBaseUnicaRegistrada", () => {
  test("con la respuesta pendiente está leyendo desde el primer render", () => {
    apiEstudioGet.mockReturnValue(new Promise<EstudioPayload>(() => undefined));
    act(() => root.render(<Sonda activo />));
    expect(ultimo?.lectura).toBe("leyendo");
    expect(ultimo?.base).toBeNull();
  });

  test("al llegar el estudio publica la base y la lectura lista", async () => {
    apiEstudioGet.mockResolvedValue({ bases: { default: { nombre: "default", n_filas: 1000 } } } as unknown as EstudioPayload);
    await act(async () => root.render(<Sonda activo />));
    expect(ultimo?.lectura).toBe("lista");
    expect(ultimo?.base?.n_filas).toBe(1000);
  });

  test("si la lectura falla publica el error y no una base vacía sin más", async () => {
    apiEstudioGet.mockRejectedValue(new Error("La sesión expiró."));
    await act(async () => root.render(<Sonda activo />));
    expect(ultimo).toMatchObject({ lectura: "error", error: "La sesión expiró.", base: null });
    apiEstudioGet.mockResolvedValue({ bases: { default: { nombre: "default", n_filas: 5 } } } as unknown as EstudioPayload);
    await act(async () => ultimo?.reintentar());
    expect(ultimo?.lectura).toBe("lista");
  });

  test("inactiva no lee", () => {
    act(() => root.render(<Sonda activo={false} />));
    expect(ultimo?.lectura).toBe("inactiva");
    expect(apiEstudioGet).not.toHaveBeenCalled();
  });
});

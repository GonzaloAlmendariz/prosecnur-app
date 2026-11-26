// @vitest-environment happy-dom
// Revisión del formulario de Kobo en Contactos (ADR 0150 §4): espera a que el
// campo deje de cambiar, consulta una vez, y dice "listo", "falta" o el error.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const revisar = vi.fn();
vi.mock("../../../../api/mailContactos", () => ({
  apiMailContactosRevisarFormularioKobo: (...args: unknown[]) => revisar(...args),
}));

import { ESPERA_REVISION_MS, useRevisionDelFormularioKobo, type RevisionDelFormulario } from "./useRevisionDelFormularioKobo";

let host: HTMLDivElement;
let root: Root;
let visto: RevisionDelFormulario | null = null;

function Sonda(props: { activo: boolean; formulario: string; variable: string }) {
  visto = useRevisionDelFormularioKobo(props.activo, props.formulario, "pulsoeu", props.variable);
  return null;
}
const pintar = (props: { activo: boolean; formulario: string; variable: string }) => act(() => root.render(<Sonda {...props} />));
const pasar = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  revisar.mockReset();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  visto = null;
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe("revisión del formulario de Kobo", () => {
  it("sin formulario elegido o sin Kobo no consulta", async () => {
    pintar({ activo: true, formulario: "", variable: "t" });
    pintar({ activo: false, formulario: "aBBf", variable: "t" });
    await pasar(ESPERA_REVISION_MS * 2);
    expect(revisar).not.toHaveBeenCalled();
    expect(visto).toBeNull();
  });

  it("escribir el campo consulta una sola vez, al terminar, y dice si el formulario sirve", async () => {
    revisar.mockResolvedValue({ listo: true, mensaje: "El formulario tiene el campo \"id\"." });
    pintar({ activo: true, formulario: "aBBf", variable: "i" });
    expect(visto).toEqual({ estado: "revisando" });
    await pasar(ESPERA_REVISION_MS / 2);
    pintar({ activo: true, formulario: "aBBf", variable: "id" });
    await pasar(ESPERA_REVISION_MS);
    expect(revisar).toHaveBeenCalledTimes(1);
    expect(revisar.mock.calls[0].slice(0, 3)).toEqual(["aBBf", "pulsoeu", "id"]);
    expect(visto).toEqual({ estado: "listo", mensaje: "El formulario tiene el campo \"id\"." });
  });

  it("un formulario que no sirve trae la causa, y un fallo de Kobo se dice como tal", async () => {
    revisar.mockResolvedValueOnce({ listo: false, mensaje: "El formulario pide usuario y contraseña de Kobo." });
    pintar({ activo: true, formulario: "aBBf", variable: "t" });
    await pasar(ESPERA_REVISION_MS);
    expect(visto).toEqual({ estado: "falta", mensaje: "El formulario pide usuario y contraseña de Kobo." });

    revisar.mockRejectedValueOnce(new Error("Kobo no respondió."));
    pintar({ activo: true, formulario: "aOtro", variable: "t" });
    await pasar(ESPERA_REVISION_MS);
    expect(visto).toEqual({ estado: "error", mensaje: "No se pudo revisar el formulario: Kobo no respondió." });
  });
});

// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { avisarConDeshacer } from "./avisoConDeshacer";
import { useToasterStore } from "./toasterStore";

const avisos = () => useToasterStore.getState().toasts;
const atajo = (destino: EventTarget = document.body) => {
  const evento = new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true, cancelable: true });
  destino.dispatchEvent(evento);
  return evento;
};
const pasar = () => new Promise((r) => setTimeout(r, 0));

afterEach(() => {
  window.dispatchEvent(new Event("pulso:session-changed"));
  useToasterStore.getState().limpiar();
  document.body.innerHTML = "";
  window.history.replaceState(null, "", "/");
});

describe("avisarConDeshacer", () => {
  it("el botón deshace una sola vez y lo dice", async () => {
    const revertir = vi.fn(async () => undefined);
    avisarConDeshacer("Entrevista 1042 anulada", revertir);
    const accion = avisos()[0].accion;
    accion?.onSelect();
    accion?.onSelect();
    await pasar();
    expect(revertir).toHaveBeenCalledOnce();
    expect(avisos().map((a) => a.mensaje)).toEqual(["Cambio deshecho"]);
  });

  it("con dos cambios deja un solo aviso y el atajo los deshace del último al primero", async () => {
    const orden: string[] = [];
    avisarConDeshacer("A", async () => { orden.push("A"); });
    avisarConDeshacer("B", async () => { orden.push("B"); });
    expect(avisos().map((a) => a.mensaje)).toEqual(["B"]);
    expect(atajo().defaultPrevented).toBe(true);
    atajo();
    await pasar();
    expect(orden).toEqual(["B", "A"]);
    expect(atajo().defaultPrevented).toBe(false);
  });

  it("el atajo no actúa al escribir, con un diálogo abierto, en otro módulo ni en otro proyecto", () => {
    const revertir = vi.fn(async () => undefined);
    window.history.replaceState(null, "", "/monitoreo/control");
    avisarConDeshacer("A", revertir);
    const campo = document.body.appendChild(document.createElement("input"));
    atajo(campo);
    const dialogo = document.body.appendChild(document.createElement("div"));
    dialogo.setAttribute("role", "dialog");
    dialogo.setAttribute("data-state", "open");
    atajo();
    dialogo.remove();
    window.history.replaceState(null, "", "/validacion");
    atajo();
    window.history.replaceState(null, "", "/monitoreo/avance");
    window.dispatchEvent(new Event("pulso:session-changed"));
    atajo();
    expect(revertir).not.toHaveBeenCalled();
  });

  it("el atajo actúa desde una casilla, que no recibe texto", () => {
    const revertir = vi.fn(async () => undefined);
    avisarConDeshacer("A", revertir);
    const casilla = document.body.appendChild(document.createElement("input"));
    casilla.type = "checkbox";
    atajo(casilla);
    expect(revertir).toHaveBeenCalledOnce();
  });

  it("si la vuelta tarda, dice que está en curso hasta que termina", async () => {
    vi.useFakeTimers();
    let soltar = () => {};
    avisarConDeshacer("A", () => new Promise<void>((r) => { soltar = r; }));
    avisos()[0].accion?.onSelect();
    await vi.advanceTimersByTimeAsync(700);
    expect(avisos().map((a) => a.mensaje)).toEqual(["Deshaciendo el cambio"]);
    soltar();
    await vi.advanceTimersByTimeAsync(0);
    expect(avisos().map((a) => a.mensaje)).toEqual(["Cambio deshecho"]);
    vi.useRealTimers();
  });

  it("si no se puede deshacer, dice la causa", async () => {
    avisarConDeshacer("A", async () => { throw new Error("El caso ya salió en una ronda."); });
    avisos()[0].accion?.onSelect();
    await pasar();
    expect(avisos()[0]).toMatchObject({ tono: "error", detalle: "El caso ya salió en una ronda." });
  });
});

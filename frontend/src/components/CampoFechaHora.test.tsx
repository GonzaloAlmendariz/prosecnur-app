// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { CampoFechaHora, leerHora, partirFechaHora, sumarMinutos, unirFechaHora } from "./CampoFechaHora";

describe("fecha y hora del campo", () => {
  test("parte y une el valor del datetime-local; sin día no hay valor", () => {
    expect(partirFechaHora("2026-12-10T21:30")).toEqual({ fecha: "2026-12-10", hora: "21:30" });
    expect(partirFechaHora("2026-12-10 08:05:00")).toEqual({ fecha: "2026-12-10", hora: "08:05" });
    expect(partirFechaHora("2026-12-10")).toEqual({ fecha: "2026-12-10", hora: "" });
    expect(partirFechaHora("")).toEqual({ fecha: "", hora: "" });
    expect(unirFechaHora("2026-12-10", "21:30")).toBe("2026-12-10T21:30");
    expect(unirFechaHora("2026-12-10", "")).toBe("2026-12-10T09:00");
    expect(unirFechaHora("", "21:30")).toBe("");
  });

  test("la hora se escribe en 24 h de varias formas; lo que no es hora se rechaza", () => {
    expect(leerHora("21:30")).toBe("21:30");
    expect(leerHora("21.30")).toBe("21:30");
    expect(leerHora("2130")).toBe("21:30");
    expect(leerHora("930")).toBe("09:30");
    expect(leerHora("9:5")).toBe("09:05");
    expect(leerHora("9")).toBe("09:00");
    expect(leerHora("24:00")).toBeNull();
    expect(leerHora("9:60")).toBeNull();
    expect(leerHora("9 pm")).toBeNull();
    expect(leerHora("")).toBeNull();
  });

  test("las flechas suben y bajan sin salirse del día", () => {
    expect(sumarMinutos("09:00", 5)).toBe("09:05");
    expect(sumarMinutos("00:03", -5)).toBe("00:00");
    expect(sumarMinutos("23:58", 60)).toBe("23:59");
  });
});

describe("CampoFechaHora", () => {
  let contenedor: HTMLDivElement;
  let raiz: Root;
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    contenedor = document.createElement("div");
    document.body.appendChild(contenedor);
    raiz = createRoot(contenedor);
  });
  afterEach(() => {
    act(() => raiz.unmount());
    contenedor.remove();
    document.body.innerHTML = "";
  });

  const hora = () => contenedor.querySelector<HTMLInputElement>('input[aria-label="Corte, hora"]')!;
  const escribir = (input: HTMLInputElement, valor: string) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    act(() => {
      setter?.call(input, valor);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  };

  test("sin día la hora está deshabilitada; al elegir el día va con la hora por defecto y se confirma", () => {
    const onChange = vi.fn();
    const onConfirmar = vi.fn();
    act(() => raiz.render(<CampoFechaHora value="" onChange={onChange} onConfirmar={onConfirmar} aria-label="Corte" />));
    expect(hora().disabled).toBe(true);
    const dia = contenedor.querySelector<HTMLButtonElement>('button[aria-label^="Corte, día:"]')!;
    act(() => dia.click());
    const hoy = document.querySelector<HTMLButtonElement>("[data-iso]")!;
    const iso = hoy.dataset.iso!;
    act(() => hoy.click());
    expect(onChange).toHaveBeenCalledWith(`${iso}T09:00`);
    expect(onConfirmar).toHaveBeenCalledWith(`${iso}T09:00`);
  });

  test("la hora escrita se normaliza al salir; una que no es hora vuelve a la anterior", () => {
    const onChange = vi.fn();
    const onConfirmar = vi.fn();
    act(() => raiz.render(<CampoFechaHora value="2026-12-10T08:00" onChange={onChange} onConfirmar={onConfirmar} aria-label="Corte" />));
    expect(hora().value).toBe("08:00");
    escribir(hora(), "2130");
    act(() => { hora().dispatchEvent(new FocusEvent("focusout", { bubbles: true })); });
    expect(onChange).toHaveBeenLastCalledWith("2026-12-10T21:30");
    expect(onConfirmar).toHaveBeenLastCalledWith("2026-12-10T21:30");
    onChange.mockClear();
    escribir(hora(), "9 pm");
    act(() => { hora().dispatchEvent(new FocusEvent("focusout", { bubbles: true })); });
    expect(onChange).not.toHaveBeenCalled();
    expect(hora().value).toBe("08:00");
  });

  test("flecha arriba suma 5 minutos y Mayús una hora; Intro confirma", () => {
    const onChange = vi.fn();
    const onConfirmar = vi.fn();
    act(() => raiz.render(<CampoFechaHora value="2026-12-10T08:00" onChange={onChange} onConfirmar={onConfirmar} aria-label="Corte" />));
    act(() => { hora().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); });
    expect(onChange).toHaveBeenLastCalledWith("2026-12-10T08:05");
    act(() => { hora().dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", shiftKey: true, bubbles: true })); });
    expect(onChange).toHaveBeenLastCalledWith("2026-12-10T07:05");
    expect(onConfirmar).not.toHaveBeenCalled();
    act(() => { hora().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
    expect(onConfirmar).toHaveBeenCalledWith("2026-12-10T07:05");
  });
});

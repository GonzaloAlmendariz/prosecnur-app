// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { CampoFecha, escribirFechaIso, leerFechaIso, semanasDelMes, textoDeFecha } from "./CampoFecha";

describe("fechas del campo", () => {
  test("lee y escribe la fecha ISO del input nativo, y rechaza fechas que no existen", () => {
    expect(leerFechaIso("2026-12-10")).toEqual({ anio: 2026, mes: 12, dia: 10 });
    expect(leerFechaIso("2026-02-30")).toBeNull();
    expect(leerFechaIso("")).toBeNull();
    expect(escribirFechaIso({ anio: 2026, mes: 3, dia: 5 })).toBe("2026-03-05");
  });

  test("se lee igual en cualquier equipo: día, número, mes y año", () => {
    expect(textoDeFecha("2026-12-10")).toBe("jue 10 dic 2026");
    expect(textoDeFecha("2026-09-07")).toBe("lun 7 set 2026");
    expect(textoDeFecha("")).toBe("");
  });

  test("el mes se dibuja en seis semanas de lunes a domingo", () => {
    const semanas = semanasDelMes(2026, 12);
    expect(semanas).toHaveLength(6);
    expect(semanas[0][0]).toEqual({ iso: "2026-11-30", dia: 30, delMes: false });
    expect(semanas[0][1]).toEqual({ iso: "2026-12-01", dia: 1, delMes: true });
  });
});

describe("CampoFecha", () => {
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

  test("abre el calendario, elige un día y devuelve la fecha ISO", () => {
    const onChange = vi.fn();
    act(() => raiz.render(<CampoFecha value="2026-12-10" onChange={onChange} aria-label="Inicio" />));
    const disparador = contenedor.querySelector("button")!;
    expect(disparador.textContent).toContain("jue 10 dic 2026");
    act(() => disparador.click());
    const dia = document.querySelector<HTMLButtonElement>('[data-iso="2026-12-15"]')!;
    expect(document.querySelector('[data-iso="2026-12-10"]')?.getAttribute("aria-selected")).toBe("true");
    act(() => dia.click());
    expect(onChange).toHaveBeenCalledWith("2026-12-15");
  });

  test("un día fuera de min y max no se puede elegir", () => {
    const onChange = vi.fn();
    act(() => raiz.render(<CampoFecha value="2026-12-10" onChange={onChange} min="2026-12-05" max="2026-12-20" />));
    act(() => contenedor.querySelector("button")!.click());
    const fuera = document.querySelector<HTMLButtonElement>('[data-iso="2026-12-02"]')!;
    expect(fuera.getAttribute("aria-disabled")).toBe("true");
    act(() => fuera.click());
    expect(onChange).not.toHaveBeenCalled();
  });

  test("sin fecha muestra el marcador y \"Quitar fecha\" vacía el valor", () => {
    const onChange = vi.fn();
    act(() => raiz.render(<CampoFecha value="" onChange={onChange} />));
    expect(contenedor.querySelector("button")!.textContent).toContain("Elegir fecha");
    act(() => raiz.render(<CampoFecha value="2026-12-10" onChange={onChange} quitable />));
    act(() => contenedor.querySelector("button")!.click());
    const quitar = [...document.querySelectorAll("button")].find((b) => b.textContent === "Quitar fecha")!;
    act(() => quitar.click());
    expect(onChange).toHaveBeenCalledWith("");
  });
});

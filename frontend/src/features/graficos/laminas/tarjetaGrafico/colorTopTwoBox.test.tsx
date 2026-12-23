// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePlanStore } from "../../store";
import { conEspejoEnOverrides } from "../mandosPorOverrides";
import { ColorTopTwoBox, colorTopTwoBoxPropio } from "./ColorTopTwoBox";

describe("colorTopTwoBoxPropio", () => {
  it("lee el color del gráfico, con o sin almohadilla, y descarta lo que no es un color", () => {
    expect(colorTopTwoBoxPropio({ overrides: { color_barra_extra: "#ca5651" } })).toBe("#CA5651");
    expect(colorTopTwoBoxPropio({ color_barra_extra: "4F7FAF" })).toBe("#4F7FAF");
    for (const v of [null, "", "verde", 3, "#12"]) expect(colorTopTwoBoxPropio({ overrides: { color_barra_extra: v } })).toBeNull();
  });
  it("al elegirlo queda donde lo lee el motor, y al volver al del informe se vacía en los dos lugares", () => {
    const con = conEspejoEnOverrides({ overrides: { decimales: 1 } }, { color_barra_extra: "#CA5651" });
    expect(con).toEqual({ color_barra_extra: "#CA5651", overrides: { decimales: 1, color_barra_extra: "#CA5651" } });
    expect(colorTopTwoBoxPropio({ ...con, ...conEspejoEnOverrides(con, { color_barra_extra: null }) })).toBeNull();
  });
});

describe("ColorTopTwoBox", () => {
  let raiz: Root;
  let caja: HTMLElement;
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    usePlanStore.setState({ estiloCliente: { formato_informe: { color_top_two_box: "#081F5C" } } });
    caja = document.body.appendChild(document.createElement("div"));
    raiz = createRoot(caja);
  });
  afterEach(() => { act(() => raiz.unmount()); document.body.innerHTML = ""; });

  const pintar = (args: Record<string, unknown>) => {
    const onCambio = vi.fn();
    act(() => raiz.render(<ColorTopTwoBox args={args} onCambio={onCambio} />));
    return onCambio;
  };
  const campo = () => caja.querySelector<HTMLButtonElement>(".pulso-f6-fi-colorcampo")!;
  const boton = (nombre: string) => document.querySelector<HTMLButtonElement>(`button[aria-label="Color del Top Two Box: ${nombre}"]`);
  const pulsar = (b: HTMLButtonElement) => act(() => { b.click(); });

  it("sin color propio muestra el del informe y ofrece elegir otro", () => {
    const onCambio = pintar({});
    expect(caja.textContent).toContain("Color del Top Two Box");
    expect(campo().textContent).toContain("Azul");
    expect(campo().textContent).toContain("Del informe");
    pulsar(campo());
    expect(boton("volver al del informe")).toBeNull();
    pulsar(boton("Coral")!);
    expect(onCambio).toHaveBeenCalledWith({ color_barra_extra: "#CA5651" });
  });

  it("con color propio se puede volver al del informe", () => {
    const onCambio = pintar({ overrides: { color_barra_extra: "#CA5651" } });
    expect(campo().textContent).toBe("Coral");
    pulsar(campo());
    pulsar(boton("volver al del informe")!);
    expect(onCambio).toHaveBeenCalledWith({ color_barra_extra: null });
  });
});

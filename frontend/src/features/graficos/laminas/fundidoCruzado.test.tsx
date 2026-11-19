// @vitest-environment happy-dom
// G9 de la oleada de movimiento (2026-11-19). Mata: un repintado del visor o de una miniatura que cambia en seco o deja un
// cuadro vacío, una capa anterior que se queda viva tras el fundido (memoria), y un cambio de lámina que funde cuando
// debía reemplazar en seco.
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cambiarImagen, capasIniciales, fundidoTerminado, imagenCargada, imagenFallida } from "./fundidoCruzado";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ImagenConFundido } from "./ImagenConFundido";
import { ContenidoMiniatura } from "./miniaturas/ContenidoMiniatura";
import { construirEstructura } from "./modeloEstructura";

describe("modelo del fundido cruzado", () => {
  it("misma lámina: la nueva espera su carga sobre la anterior, entra y la anterior se libera al terminar", () => {
    let c = capasIniciales("a.png", "l1");
    c = cambiarImagen(c, "b.png", "l1");
    expect(c).toMatchObject({ actual: "b.png", anterior: "a.png", fase: "espera", fundir: true });
    c = imagenCargada(c, "b.png", false);
    expect(c).toMatchObject({ fase: "entra", anterior: "a.png" });
    c = fundidoTerminado(c);
    expect(c.anterior).toBeNull();
  });

  it("otra lámina, o movimiento reducido: espera la carga y reemplaza en seco", () => {
    const otra = imagenCargada(cambiarImagen(capasIniciales("a.png", "l1"), "c.png", "l2"), "c.png", false);
    expect(otra).toMatchObject({ fase: "seco", anterior: null });
    const reducido = imagenCargada(cambiarImagen(capasIniciales("a.png", "l1"), "b.png", "l1"), "b.png", true);
    expect(reducido).toMatchObject({ fase: "seco", anterior: null });
  });

  it("otra lámina cuyo rótulo llega antes que su imagen (el visor conserva la anterior mientras carga): sigue en seco", () => {
    let c = cambiarImagen(capasIniciales("a.png", "l3"), "a.png", "l4");
    c = cambiarImagen(c, "d.png", "l4");
    expect(c).toMatchObject({ actual: "d.png", anterior: "a.png", fase: "espera", fundir: false });
    expect(imagenCargada(c, "d.png", false)).toMatchObject({ fase: "seco", anterior: null });
  });

  it("si cambia otra vez antes de cargar, debajo queda la que se veía, no la que nunca apareció", () => {
    let c = cambiarImagen(capasIniciales("a.png", "l1"), "b.png", "l1");
    c = cambiarImagen(c, "c.png", "l1");
    expect(c).toMatchObject({ actual: "c.png", anterior: "a.png", fase: "espera" });
    // Una carga atrasada de la que ya no es la actual no cambia nada.
    expect(imagenCargada(c, "b.png", false)).toBe(c);
  });

  it("si la nueva no carga, la anterior se libera", () => {
    const c = imagenFallida(cambiarImagen(capasIniciales("a.png", "l1"), "b.png", "l1"), "b.png");
    expect(c.anterior).toBeNull();
  });
});

describe("ImagenConFundido", () => {
  let host: HTMLDivElement;
  let root: Root;
  let estilo: HTMLStyleElement;
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    // happy-dom no lee `animation` abreviado: el nombre en longhand basta para saber que hay un fundido que esperar.
    estilo = document.createElement("style");
    estilo.textContent = `img[data-capa="entra"] { animation-name: pulso-mov-aparece; }`;
    document.head.appendChild(estilo);
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); estilo.remove(); vi.restoreAllMocks(); });

  const pintar = (src: string, clave = "l1") => act(() => root.render(createElement(ImagenConFundido, { src, clave, alt: "Lámina 1" })));
  const imgs = () => [...host.querySelectorAll("img")];
  const evento = (el: Element, tipo: string) => act(() => { el.dispatchEvent(new Event(tipo, { bubbles: true })); });

  it("al repintar, la anterior sigue a la vista debajo hasta que la nueva carga y termina de entrar", () => {
    pintar("a.png");
    expect(imgs()).toHaveLength(1);
    const primera = imgs()[0]!;
    pintar("b.png");
    const [nueva, anterior] = imgs();
    expect(imgs()).toHaveLength(2);
    // La anterior es el mismo nodo de antes (no se recarga) y queda detrás, sin nombre accesible.
    expect(anterior).toBe(primera);
    expect(anterior!.getAttribute("data-capa")).toBe("anterior");
    expect(anterior!.getAttribute("aria-hidden")).toBe("true");
    expect(nueva!.getAttribute("src")).toBe("b.png");
    expect(nueva!.getAttribute("data-capa")).toBe("espera");
    expect(nueva!.getAttribute("alt")).toBe("Lámina 1");
    evento(nueva!, "load");
    expect(nueva!.getAttribute("data-capa")).toBe("entra");
    expect(imgs()).toHaveLength(2);
    evento(nueva!, "animationend");
    expect(imgs()).toEqual([nueva]);
  });

  it("al cambiar de lámina no funde: en cuanto carga, la anterior se retira", () => {
    pintar("a.png", "l1");
    pintar("c.png", "l2");
    expect(imgs()).toHaveLength(2);
    evento(imgs()[0]!, "load");
    expect(imgs()).toHaveLength(1);
    expect(imgs()[0]!.getAttribute("data-capa")).toBe("seco");
  });
});

describe("dónde se usa", () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); });

  it("la miniatura que termina de generarse de nuevo conserva la anterior debajo mientras carga la nueva", () => {
    const lamina = construirEstructura([{ id: "l1", tipo: "p_slide_1_grafico", payload: { titulo: "Edad" } }]).laminas[0]!;
    const pintar = (src: string) => act(() => root.render(createElement(ContenidoMiniatura, { vista: "imagen", src, slide: undefined, lamina })));
    pintar("a.png");
    expect(host.querySelectorAll("img")).toHaveLength(1);
    pintar("b.png");
    expect([...host.querySelectorAll("img")].map((i) => i.getAttribute("data-capa"))).toEqual(["espera", "anterior"]);
  });

  it("el visor dibuja la lámina con ImagenConFundido, con la lámina y su parte como clave", () => {
    const visor = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "VisorLamina.tsx"), "utf8");
    expect(visor).toMatch(/<ImagenConFundido\s+src=\{src\}\s+clave=\{`\$\{lamina\.id\}:\$\{parteActiva\}`\}/);
    expect(visor).not.toMatch(/<img\s/);
  });
});

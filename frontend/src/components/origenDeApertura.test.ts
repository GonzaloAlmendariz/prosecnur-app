// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import {
  instalarOrigenDeApertura,
  olvidarOrigen,
  origenEnLaCaja,
  origenReciente,
  seguirOrigenDeApertura,
} from "./origenDeApertura";

function caja(el: Element, left: number, top: number, width: number, height: number) {
  el.getBoundingClientRect = () =>
    ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
}

beforeAll(() => {
  instalarOrigenDeApertura(document);
  instalarOrigenDeApertura(document); // idempotente: una sola escucha
});

afterEach(() => {
  olvidarOrigen();
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("origen de apertura", () => {
  test("sin interacción no hay origen", () => {
    expect(origenReciente()).toBeNull();
  });

  test("un puntero sobre un botón deja su centro como origen reciente", () => {
    const boton = document.createElement("button");
    document.body.appendChild(boton);
    caja(boton, 100, 40, 80, 30);
    boton.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(origenReciente()).toEqual({ x: 140, y: 55 });
  });

  test("toma el elemento accionable más cercano al objetivo, no el objetivo", () => {
    const enlace = document.createElement("a");
    enlace.href = "#";
    const icono = document.createElement("span");
    enlace.appendChild(icono);
    document.body.appendChild(enlace);
    caja(enlace, 10, 500, 20, 20);
    caja(icono, 900, 900, 4, 4);
    icono.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(origenReciente()).toEqual({ x: 20, y: 510 });
  });

  test("un puntero fuera de todo accionable no deja origen", () => {
    const parrafo = document.createElement("p");
    document.body.appendChild(parrafo);
    parrafo.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(origenReciente()).toBeNull();
  });

  test("Enter y Espacio cuentan; otra tecla no", () => {
    const menu = document.createElement("div");
    menu.setAttribute("role", "menuitem");
    document.body.appendChild(menu);
    caja(menu, 0, 0, 10, 10);
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    expect(origenReciente()).toBeNull();
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    expect(origenReciente()).toEqual({ x: 5, y: 5 });
    olvidarOrigen();
    menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(origenReciente()).toEqual({ x: 5, y: 5 });
  });

  test("caduca pasada la ventana", () => {
    const boton = document.createElement("button");
    document.body.appendChild(boton);
    caja(boton, 0, 0, 10, 10);
    boton.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    const t = performance.now();
    expect(origenReciente(700, t + 600)).not.toBeNull();
    expect(origenReciente(700, t + 701)).toBeNull();
    expect(origenReciente(100, t + 150)).toBeNull();
  });
});

describe("origenEnLaCaja", () => {
  const dialogo = { left: 360, top: 300, width: 720, height: 400 };

  test("dentro de la caja: posición relativa sin tocar", () => {
    expect(origenEnLaCaja({ x: 400, y: 320 }, dialogo)).toEqual({ x: 40, y: 20 });
  });

  test("lejos de la caja: como mucho 40 % del ancho o del alto por fuera", () => {
    expect(origenEnLaCaja({ x: 1430, y: 10 }, dialogo)).toEqual({ x: 1008, y: -160 });
    expect(origenEnLaCaja({ x: 0, y: 990 }, dialogo)).toEqual({ x: -288, y: 560 });
  });
});

describe("seguirOrigenDeApertura", () => {
  test("si la caja cambia de tamaño, el origen se rehace hacia el mismo disparador", () => {
    const observado: { alCambiar: (() => void) | null } = { alCambiar: null };
    const original = window.ResizeObserver;
    window.ResizeObserver = class {
      constructor(cb: () => void) { observado.alCambiar = cb; }
      observe() {}
      unobserve() {}
      disconnect() { observado.alCambiar = null; }
    } as unknown as typeof ResizeObserver;
    try {
      const boton = document.createElement("button");
      const dialogo = document.createElement("div");
      document.body.append(boton, dialogo);
      caja(boton, 400, 700, 100, 40); // centro (450, 720)
      let alto = 500;
      dialogo.getBoundingClientRect = () => {
        const top = (1000 - alto) / 2;
        return { left: 230, top, width: 980, height: alto, right: 1210, bottom: top + alto, x: 230, y: top, toJSON: () => ({}) } as DOMRect;
      };
      Object.defineProperty(dialogo, "offsetWidth", { configurable: true, get: () => 980 });
      Object.defineProperty(dialogo, "offsetHeight", { configurable: true, get: () => alto });
      boton.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      const dejar = seguirOrigenDeApertura(dialogo);
      expect(dialogo.style.getPropertyValue("--pulso-origen-y")).toBe("470px"); // 720 − 250
      alto = 440; // se encoge: la caja centrada baja 30 px
      olvidarOrigen(); // el origen ya caducó; el seguimiento usa el punto guardado
      observado.alCambiar?.();
      expect(dialogo.style.getPropertyValue("--pulso-origen-y")).toBe("440px"); // 720 − 280
      expect(dialogo.style.getPropertyValue("--pulso-origen-x")).toBe("220px");
      dejar();
      expect(observado.alCambiar).toBeNull();
    } finally {
      window.ResizeObserver = original;
    }
  });
});

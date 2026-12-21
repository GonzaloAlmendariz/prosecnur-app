// @vitest-environment happy-dom
/**
 * El menú de esfera como componente: roles y nombres accesibles, el foco en la primera herramienta, las flechas en el orden
 * de la lista, del 1 al 9, el segundo nivel en el mismo sitio con la esfera como "Volver al menú", Esc un paso atrás, una
 * apagada que dice su causa y no hace nada, un toque fuera que cierra, las casillas que no cierran, el grupo del resto que
 * se une a "Más" y la apertura directa en un segundo nivel. Sin movimiento (happy-dom no anima).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CERRAR_LAS_HERRAMIENTAS, MenuDeEsfera, restoParaMas, VOLVER_AL_MENU } from "./MenuDeEsfera";
import { colocarOAgrupar, medidas, type Obstaculo } from "./posicionDeLaEsfera";
import type { AccionDeEsfera, AperturaDeEsfera, MotivoDeCierre } from "./tiposDeLaEsfera";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const NOMBRES = ["Comparar por", "Ver como", "Dos gráficos", "Frente al total", "Filtro", "Resaltar el mayor", "Ordenar", "Diferencias", "Guardar como escena", "Quitar la comparación", "Volver al total", "Copiar imagen"];
const APERTURA: AperturaDeEsfera = { x: 500, y: 300, caja: { x: 0, y: 0, w: 1000, h: 640 }, obstaculos: [], titulo: "Herramientas del gráfico" };

function pintar(acciones: AccionDeEsfera[]) {
  const cerrar = vi.fn<(m: MotivoDeCierre) => void>();
  act(() => root.render(<MenuDeEsfera apertura={APERTURA} acciones={acciones} movimientoReducido alCerrar={cerrar} />));
  return { cerrar };
}
const items = () => [...host.querySelectorAll<HTMLButtonElement>(".tb-esf-menu .tb-esf-item")];
const tecla = (key: string) => act(() => void document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));

describe("menú de esfera", () => {
  it("un menú con su nombre, sus herramientas con el suyo, y el foco en la primera", () => {
    const hacer = vi.fn();
    pintar([
      { id: "a", rotulo: "Comparar por", icono: "comparar", sub: () => [] },
      { id: "b", rotulo: "Frente al total", icono: "total", hacer },
      { id: "c", rotulo: "Volver al total", icono: "volver", causa: "No hay comparación, filtro ni resaltado que quitar." },
    ]);
    const menu = host.querySelector('[role="menu"]');
    expect(menu?.getAttribute("aria-label")).toBe("Herramientas del gráfico");
    expect(items().map((b) => [b.getAttribute("role"), b.getAttribute("aria-label")])).toEqual([
      ["menuitem", "Comparar por"],
      ["menuitem", "Frente al total"],
      ["menuitem", "Volver al total. No hay comparación, filtro ni resaltado que quitar."],
    ]);
    expect(items()[0].getAttribute("aria-haspopup")).toBe("menu");
    expect(items()[2].getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(items()[0]);
    expect(host.querySelector(".tb-esf-centro")?.getAttribute("aria-label")).toBe(CERRAR_LAS_HERRAMIENTAS);
    // Cada herramienta enseña el número que la elige.
    expect(items().map((b) => b.querySelector(".tb-esf-atajo")?.textContent)).toEqual(["1", "2", "3"]);
  });

  it("las flechas recorren en el orden de la lista y dan la vuelta; Inicio y Fin", () => {
    pintar(["Uno", "Dos", "Tres"].map((r, i) => ({ id: String(i), rotulo: r, icono: "punto" as const, hacer: () => undefined })));
    tecla("ArrowRight");
    expect(document.activeElement).toBe(items()[1]);
    tecla("ArrowDown");
    tecla("ArrowDown");
    expect(document.activeElement).toBe(items()[0]);
    tecla("ArrowLeft");
    expect(document.activeElement).toBe(items()[2]);
    tecla("Home");
    expect(document.activeElement).toBe(items()[0]);
    tecla("End");
    expect(document.activeElement).toBe(items()[2]);
  });

  it("una apagada dice su causa y no hace nada; una que se puede, hace lo suyo y cierra por elección", () => {
    const hacer = vi.fn();
    const { cerrar } = pintar([
      { id: "x", rotulo: "Forma", icono: "forma", causa: "Sin comparación no hay otra forma." },
      { id: "t", rotulo: "Frente al total", icono: "total", hacer },
    ]);
    act(() => items()[0].click());
    expect(host.querySelector(".tb-esf-causa")?.textContent).toBe("Sin comparación no hay otra forma.");
    expect(cerrar).not.toHaveBeenCalled();
    act(() => items()[1].click());
    expect(hacer).toHaveBeenCalledOnce();
    expect(cerrar).toHaveBeenCalledWith("eleccion");
  });

  it("segundo nivel en el mismo sitio: la esfera es Volver al menú; Esc vuelve un paso y después cierra", () => {
    const elegir = vi.fn();
    const { cerrar } = pintar([
      { id: "comparar", rotulo: "Comparar por", icono: "comparar", sub: () => [{ id: "sexo", rotulo: "Sexo", hacer: elegir }, { id: "zona", rotulo: "Zona", hacer: () => undefined }] },
      { id: "total", rotulo: "Frente al total", icono: "total", hacer: () => undefined },
    ]);
    act(() => items()[0].click());
    expect(items().map((b) => b.getAttribute("aria-label"))).toEqual(["Sexo", "Zona"]);
    expect(host.querySelector('[role="menu"]')?.getAttribute("aria-label")).toBe("Comparar por");
    expect(host.querySelector(".tb-esf-centro")?.getAttribute("aria-label")).toBe(VOLVER_AL_MENU);
    // En la lista, una lista de preguntas va sin iconos: sin círculo, con el nivel por título.
    expect(host.querySelector(".tb-esf")?.classList.contains("is-sin-iconos")).toBe(true);
    expect(host.querySelector(".tb-esf-titulo")?.textContent).toBe("Comparar por");
    tecla("Escape");
    expect(items().map((b) => b.getAttribute("aria-label"))).toEqual(["Comparar por", "Frente al total"]);
    expect(document.activeElement).toBe(items()[0]);
    expect(cerrar).not.toHaveBeenCalled();
    // Del 1 al 9: el 1 abre otra vez Comparar por; el 1 del segundo nivel elige Sexo.
    tecla("1");
    tecla("1");
    expect(elegir).toHaveBeenCalledOnce();
    expect(cerrar).toHaveBeenCalledWith("eleccion");
  });

  it("Esc en el primer nivel cierra; un toque fuera también", () => {
    const { cerrar } = pintar([{ id: "a", rotulo: "Frente al total", icono: "total", hacer: () => undefined }]);
    tecla("Escape");
    expect(cerrar).toHaveBeenCalledWith("esc");
    act(() => root.unmount());
    root = createRoot(host);
    const otro = pintar([{ id: "a", rotulo: "Frente al total", icono: "total", hacer: () => undefined }]);
    // Un toque real: el clic que le sigue no llega a nadie.
    const alClic = vi.fn();
    document.body.addEventListener("click", alClic);
    act(() => void document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
    act(() => void document.body.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    document.body.removeEventListener("click", alClic);
    expect(otro.cerrar).toHaveBeenCalledWith("fuera");
    expect(alClic).not.toHaveBeenCalled();
  });

  it("un toque fuera no deja temporizadores vivos al desmontar el menú", () => {
    vi.useFakeTimers();
    try {
      pintar([{ id: "a", rotulo: "Frente al total", icono: "total", hacer: () => undefined }]);
      const antes = vi.getTimerCount();
      act(() => void document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
      expect(vi.getTimerCount()).toBeGreaterThan(antes);
      act(() => root.unmount());
      root = createRoot(host);
      expect(vi.getTimerCount()).toBe(antes);
    } finally {
      vi.useRealTimers();
    }
  });

  it("si no caben sin tapar un control, las últimas pasan a Más, que abre el resto en el mismo sitio", () => {
    const muchas = Array.from({ length: 12 }, (_x, i) => ({ id: `h${i}`, rotulo: NOMBRES[i], icono: "punto" as const, hacer: () => undefined }));
    // La sala de 1280x720 del prototipo, con sus controles, textos y datos; el primer punto donde no caben las doce.
    const w = 976;
    const caja = { x: -20, y: -10, w: w + 40, h: 549 + 60 };
    const k = w / 1280;
    const u = (x: number, y: number, a: number, b: number, tipo: Obstaculo["tipo"]): Obstaculo => ({ x: x * k, y: y * k, w: a * k, h: b * k, tipo });
    const obst = [u(72, 20, 700, 32, "control"), u(72, 52, 500, 56, "control"), u(72, 112, 560, 36, "control"), u(1080, 23, 128, 26, "control"), u(72, 652, 1136, 68, "control")];
    const puntos = [0.02, 0.5, 0.98].flatMap((fy) => [0.01, 0.5, 0.99].map((fx) => ({ x: (72 + 1136 * fx) * k, y: (168 + 464 * fy) * k })));
    const ancho = (t: string, letra: number) => t.length * letra * 0.56;
    const p = puntos.find((q) => (colocarOAgrupar({ centro: q, items: muchas, caja, obstaculos: obst, ancho, ...medidas(caja.w) })?.visibles ?? 12) < 12);
    expect(p).toBeDefined();
    if (!p) return;
    // Donde no entran alrededor, van todas en una lista junto a la esfera, en un lugar limpio.
    act(() => root.render(<MenuDeEsfera apertura={{ ...APERTURA, ...p, caja, obstaculos: obst }} acciones={muchas} movimientoReducido alCerrar={vi.fn()} />));
    expect(host.querySelector(".tb-esf")?.classList.contains("is-lista")).toBe(true);
    expect(items().map((b) => b.dataset.esf)).toEqual(muchas.map((a) => a.id));
    // Con la lista abierta avisa dónde quedó su panel (para correr la leyenda que tapa) y, al cerrarse, que ya no está.
    const alPanel = vi.fn();
    act(() => root.render(<MenuDeEsfera key="con-panel" apertura={{ ...APERTURA, ...p, caja, obstaculos: obst }} acciones={muchas} movimientoReducido alCerrar={vi.fn()} alPanel={alPanel} />));
    const panel = host.querySelector<HTMLElement>(".tb-esf-panel");
    expect(alPanel).toHaveBeenLastCalledWith(expect.objectContaining({ w: parseFloat(panel?.style.width ?? "0"), h: parseFloat(panel?.style.height ?? "0") }));
    act(() => root.render(<div />));
    expect(alPanel).toHaveBeenLastCalledWith(null);
    // En una sala baja no caben ni en lista: las últimas pasan a "Más", que abre el resto en el mismo sitio.
    const baja = { x: 0, y: 0, w: 1000, h: 260 };
    const tapan: Obstaculo[] = [{ x: 0, y: 0, w: 1000, h: 30, tipo: "control" }];
    act(() => root.render(<MenuDeEsfera key="baja" apertura={{ ...APERTURA, x: 500, y: 150, caja: baja, obstaculos: tapan }} acciones={muchas} movimientoReducido alCerrar={vi.fn()} />));
    const vistas = items().map((b) => b.dataset.esf);
    expect(vistas.length).toBeLessThan(12);
    expect(vistas[vistas.length - 1]).toBe("mas");
    act(() => items()[items().length - 1].click());
    // "Más" sigue desde la primera que no se veía, en el mismo sitio.
    const resto = items().map((b) => b.dataset.esf);
    expect(resto[0]).toBe(muchas[vistas.length - 1].id);
    expect(resto.filter((x) => x !== "mas")).toEqual(muchas.slice(vistas.length - 1, vistas.length - 1 + resto.filter((x) => x !== "mas").length).map((a) => a.id));
    // Busca el lugar de doce herramientas hasta nueve veces, pinta dos menús y abre "Más": en una máquina libre tarda menos de 100 ms,
    // pero en el runner del CI, con la suite entera en paralelo, pasó de los 5 s por defecto (2026-12-03).
  }, 30_000);

  it("al abrir, el foco va a la primera que se puede: una apagada no dice su causa encima de las demás", () => {
    pintar([
      { id: "a", rotulo: "Distrito", icono: "grafico", causa: "Para comparar quita un filtro" },
      { id: "b", rotulo: "Nivel educativo", icono: "grafico", hacer: () => undefined },
    ]);
    expect(document.activeElement?.getAttribute("data-esf")).toBe("b");
    expect(host.querySelector(".tb-esf-causa")).toBeNull();
  });

  it("en la lista, un nombre largo va en dos líneas y el botón lo dice entero", () => {
    const larga = "¿Cuál describe mejor su situación laboral actual y la de su hogar en este momento?";
    pintar([{ id: "a", rotulo: larga, icono: "grafico", hacer: () => undefined }, { id: "b", rotulo: "Distrito", icono: "grafico", hacer: () => undefined }]);
    const b = items()[0];
    expect(b.getAttribute("aria-label")).toBe(larga);
    expect(b.querySelectorAll(".tb-esf-nom > span")).toHaveLength(2);
    expect(items()[1].querySelectorAll(".tb-esf-nom > span")).toHaveLength(1);
  });

  it("lo que una herramienta tiene puesto se lee debajo de su nombre", () => {
    pintar([
      { id: "filtro", rotulo: "Filtro", icono: "filtro", nombre: "Filtro, ahora Sexo: Mujer", detalle: "Sexo: Mujer", sub: () => [] },
      { id: "forma", rotulo: "Forma", icono: "forma", causa: "Sin comparación no hay otra forma." },
    ]);
    expect(items()[0].querySelector(".tb-esf-detalle")?.textContent).toBe("Sexo: Mujer");
    expect(items()[1].querySelector(".tb-esf-detalle")).toBeNull();
  });

  it("en un segundo nivel no se ven las prescindibles que no se pueden; si ninguna queda, todas con su causa", () => {
    pintar([
      { id: "mas", rotulo: "Más", icono: "mas", sub: () => [{ id: "guardar", rotulo: "Guardar como escena", icono: "guardar", hacer: () => undefined }, { id: "dif", rotulo: "Diferencias", icono: "diferencias", causa: "No hay.", prescindible: true }, { id: "filtro", rotulo: "Sexo: Mujer", icono: "filtro", causa: "Viene del guion." }] },
      { id: "nada", rotulo: "Nada", icono: "mas", sub: () => [{ id: "x", rotulo: "Volver al total", icono: "volver", causa: "No hay nada que quitar.", prescindible: true }] },
    ]);
    act(() => items()[0].click());
    expect(items().map((b) => b.getAttribute("data-esf"))).toEqual(["guardar", "filtro"]);
    tecla("Escape");
    act(() => items()[1].click());
    expect(items().map((b) => b.getAttribute("data-esf"))).toEqual(["x"]);
  });

  it("una casilla se marca sin cerrar la esfera; al cambiar la versión, el nivel abierto se vuelve a leer en su sitio", () => {
    const vistos = new Set(["a", "b"]);
    const cerrar = vi.fn<(m: MotivoDeCierre) => void>();
    const acciones: AccionDeEsfera[] = [
      {
        id: "grupos",
        rotulo: "Grupos",
        icono: "grupos",
        sub: () => ["a", "b", "c"].map((g) => ({ id: g, rotulo: `Grupo ${g}`, casilla: true, marcada: vistos.has(g), hacer: () => void (vistos.has(g) ? vistos.delete(g) : vistos.add(g)) })),
      },
    ];
    const pintarCon = (version: string) => act(() => root.render(<MenuDeEsfera apertura={APERTURA} acciones={acciones} movimientoReducido alCerrar={cerrar} version={version} />));
    pintarCon("1");
    act(() => items()[0].click());
    expect(items().map((b) => [b.getAttribute("role"), b.getAttribute("aria-checked")])).toEqual([
      ["menuitemcheckbox", "true"],
      ["menuitemcheckbox", "true"],
      ["menuitemcheckbox", "false"],
    ]);
    const tercera = items()[2];
    act(() => tercera.click());
    expect(cerrar).not.toHaveBeenCalled();
    expect(vistos.has("c")).toBe(true);
    // Quien monta avisa que la elección cambió: la misma herramienta, en su sitio, ahora marcada.
    pintarCon("2");
    expect(items().map((b) => b.getAttribute("aria-checked"))).toEqual(["true", "true", "true"]);
    expect(items()[2]).toBe(tercera);
    expect(host.querySelector('[role="menu"]')?.getAttribute("aria-label")).toBe("Grupos");
  });

  it("se puede abrir de entrada en el segundo nivel de una herramienta; Esc vuelve al primero", () => {
    const acciones: AccionDeEsfera[] = [
      { id: "filtro", rotulo: "Filtro", icono: "filtro", hacer: () => undefined },
      { id: "comparar", rotulo: "Comparar", icono: "comparar", sub: () => [{ id: "sexo", rotulo: "Sexo", hacer: () => undefined }] },
    ];
    act(() => root.render(<MenuDeEsfera apertura={{ ...APERTURA, nivel: "comparar" }} acciones={acciones} movimientoReducido alCerrar={vi.fn()} />));
    expect(items().map((b) => b.getAttribute("aria-label"))).toEqual(["Sexo"]);
    tecla("Escape");
    expect(items().map((b) => b.getAttribute("aria-label"))).toEqual(["Filtro", "Comparar"]);
    expect(document.activeElement).toBe(items()[1]);
    // Una herramienta apagada no se abre de entrada: se ve el primer nivel.
    act(() => root.unmount());
    root = createRoot(host);
    act(() => root.render(<MenuDeEsfera apertura={{ ...APERTURA, nivel: "comparar" }} acciones={[{ ...acciones[1], causa: "No se compara." }]} movimientoReducido alCerrar={vi.fn()} />));
    expect(items().map((b) => b.dataset.esf)).toEqual(["comparar"]);
  });

  it("el grupo del resto se une a Más en vez de quedar un Más dentro de otro", () => {
    const hoja = (id: string): AccionDeEsfera => ({ id, rotulo: id, hacer: () => undefined });
    const resto: AccionDeEsfera = { id: "otras", rotulo: "Más", icono: "mas", resto: true, sub: () => [hoja("resaltar"), hoja("escena")] };
    expect(restoParaMas([hoja("dos"), resto]).map((a) => a.id)).toEqual(["dos", "resaltar", "escena"]);
    // Un grupo cualquiera no se abre: solo el del resto.
    const grupo: AccionDeEsfera = { id: "forma", rotulo: "Forma", sub: () => [hoja("tabla")] };
    expect(restoParaMas([grupo]).map((a) => a.id)).toEqual(["forma"]);
  });
});

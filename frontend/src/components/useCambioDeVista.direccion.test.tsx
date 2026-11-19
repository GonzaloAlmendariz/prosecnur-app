// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { PageFrame } from "./PageFrame";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let ir: (to: string) => void = () => undefined;

function Navegador() {
  const navigate = useNavigate();
  ir = (to) => navigate(to);
  return null;
}

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  document.documentElement.removeAttribute("data-cambio-vista-eje");
  document.documentElement.removeAttribute("data-cambio-vista-dir");
  act(() => root.unmount());
  host.remove();
});

const marca = () => {
  const cuerpo = host.querySelector(".pulso-page-frame-body");
  const raiz = document.documentElement;
  return {
    fase: cuerpo?.getAttribute("data-cambio-vista") ?? null,
    eje: raiz.getAttribute("data-cambio-vista-eje"),
    dir: raiz.getAttribute("data-cambio-vista-dir"),
  };
};

function montar(inicial: string) {
  act(() => root.render(
    <MemoryRouter initialEntries={[inicial]}>
      <Navegador />
      <PageFrame title="Monitoreo"><p>contenido</p></PageFrame>
    </MemoryRouter>,
  ));
}

describe("el cuerpo entra desde el lado hacia el que se navegó (18 nov 2026)", () => {
  test("sección adelante y atrás, pestaña adelante y atrás; panel y foco no cuentan", () => {
    const base = "/monitoreo?modo=territorial";
    montar(`${base}&seccion=insumos`);
    expect(marca().fase).toBeNull();
    // El cuerpo no lleva atributos de dirección: el marcado de un cambio de vista solo suma data-cambio-vista.
    expect(host.querySelector(".pulso-page-frame-body")?.getAttributeNames().filter((n) => n.startsWith("data-cambio-vista"))).toEqual([]);

    act(() => ir(`${base}&seccion=control&pestana=bandeja`));
    expect(host.querySelector(".pulso-page-frame-body")?.getAttributeNames().filter((n) => n.startsWith("data-cambio-vista"))).toEqual(["data-cambio-vista"]);
    const primera = marca();
    expect(primera).toMatchObject({ eje: "seccion", dir: "adelante" });

    act(() => ir(`${base}&seccion=control&pestana=equipo`));
    expect(marca()).toMatchObject({ eje: "pestana", dir: "adelante" });
    expect(marca().fase).not.toBe(primera.fase);

    act(() => ir(`${base}&seccion=control&pestana=senales`));
    expect(marca()).toMatchObject({ eje: "pestana", dir: "atras" });

    const antesDelPanel = marca();
    act(() => ir(`${base}&seccion=control&pestana=senales&panel=filtros&foco=u-12`));
    expect(marca()).toEqual(antesDelPanel);

    act(() => ir(`${base}&seccion=insumos`));
    expect(marca()).toMatchObject({ eje: "seccion", dir: "atras" });
  });

  test("sin dirección conocida, el atributo de dirección se retira y queda el gesto de siempre", () => {
    const base = "/monitoreo?modo=territorial";
    montar(`${base}&seccion=insumos`);
    act(() => ir(`${base}&seccion=avance`));
    expect(marca().dir).toBe("adelante");
    act(() => ir(`${base}&seccion=fuentes`));
    expect(marca()).toMatchObject({ eje: "seccion", dir: null });
    expect(marca().fase === "a" || marca().fase === "b").toBe(true);
  });
});

function PaginaConClave({ extra }: { extra: string }) {
  // Como las páginas reales: la clave de scroll repite sección y pestaña (y aquí, algo más que no es la vista).
  const q = new URLSearchParams(useLocation().search);
  return (
    <PageFrame title="Monitoreo" resetScrollKey={`${q.get("seccion")}/${q.get("pestana")}/${extra}`}>
      <p>contenido</p>
    </PageFrame>
  );
}

describe("el cuerpo no se anima dos veces", () => {
  test("si la clave de scroll cambia por la vista, la entrada es solo la de la hoja; si cambia por otra cosa, queda la de siempre", () => {
    const original = HTMLElement.prototype.animate;
    const animados: Element[] = [];
    HTMLElement.prototype.animate = vi.fn(function (this: HTMLElement) {
      animados.push(this);
      return { cancel: () => undefined } as unknown as Animation;
    });
    try {
      const base = "/monitoreo?modo=territorial";
      const render = (extra: string) => (
        <MemoryRouter initialEntries={[`${base}&seccion=control&pestana=bandeja`]}>
          <Navegador />
          <PaginaConClave extra={extra} />
        </MemoryRouter>
      );
      act(() => root.render(render("x")));
      const cuerpo = () => host.querySelector(".pulso-page-frame-body");
      act(() => ir(`${base}&seccion=control&pestana=equipo`));
      expect(document.documentElement.getAttribute("data-cambio-vista-dir")).toBe("adelante");
      expect(animados.filter((el) => el === cuerpo())).toHaveLength(0);
      // La clave cambia sin que cambie la vista: el cuerpo conserva su entrada de script.
      act(() => root.render(render("y")));
      expect(animados.filter((el) => el === cuerpo())).toHaveLength(1);
    } finally {
      HTMLElement.prototype.animate = original;
    }
  });
});

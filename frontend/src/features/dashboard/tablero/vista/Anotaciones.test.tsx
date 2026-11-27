// @vitest-environment happy-dom
/** Anotaciones ancladas al dato, énfasis y construcción por partes de una lámina (E7, segunda oleada). */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { resultadoDePrueba } from "../bloques/pruebaDeBloques";
import type { CargaDeBloque } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE } from "../modelo/formato";
import { pasoNuevo } from "../modelo/operacionesDeRecorridos";
import type { Anotacion, Paso, Recorrido, Resultado } from "../modelo/tipos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { Lamina, partesDeLaLamina, type ModoDeLamina } from "./Lamina";

const t = tableroDePrueba();
const pct = (s: string) => s.replace(/ %/g, `${ESPACIO_PORCENTAJE}%`);

const confianza = (nada: number): Resultado =>
  resultadoDePrueba("frecuencia", 1283, [
    ["1", "Nada", nada, 128, "publicable"],
    ["2", "Poco", 0.2, 257, "publicable"],
    ["3", "Algo", 0.3, 385, "publicable"],
  ]);

const anot = (id: string, tipo: Anotacion["tipo"], ancla: string, nota = "", extra: Partial<Anotacion> = {}): Anotacion => ({
  id,
  tipo,
  ancla,
  ancla_fin: null,
  lado: null,
  nota,
  dx: 0,
  dy: 0,
  ...extra,
});

const recorrido = (paso: Paso): Recorrido => ({
  id: "r1",
  nombre: "Resumen",
  estilo: "editorial",
  patron: { logo: "ninguno", estudio: false, fecha: false, numero: false, margen: "normal" },
  publicar: true, graficos: [],
  pasos: [paso],
});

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

const pintar = (paso: Paso, r: Resultado, modo: ModoDeLamina = "presentar", hasta?: number) => {
  const cargas: Record<string, CargaDeBloque> = { a: { estado: "listo", resultado: r } };
  act(() =>
    root.render(
      <Lamina tablero={t} recorrido={recorrido(paso)} paso={paso} indice={0} cargas={cargas} estudio={{ casos: 1283, ambito: null, periodo: null }} modo={modo} movimientoReducido hasta={hasta} />,
    ),
  );
};
const lam = () => host.querySelector<HTMLElement>(".tb-lam")!;
const rotulos = () => [...host.querySelectorAll<HTMLElement>(".tb-lam-anot")];

describe("anotaciones ancladas al dato", () => {
  const paso = pasoNuevo("s1", "grafico", {
    foco: "b_confianza",
    pagina: "p_panorama",
    anotaciones: [anot("a1", "llamada", "1", "Lo más bajo"), anot("a2", "referencia", "3")],
  });

  it("el texto de una llamada es el dato que el bloque publica, con el comentario aparte", () => {
    pintar(paso, confianza(0.1));
    const llamada = rotulos().find((x) => x.dataset.tipo === "llamada")!;
    expect(llamada.querySelector(".tb-lam-anot-dato")?.textContent).toBe(pct("Nada: 10.0 %"));
    expect(llamada.querySelector(".tb-lam-anot-nota")?.textContent).toBe("Lo más bajo");
  });

  it("cambia con el filtro del paso: con otra cifra publicada, otro texto (W2)", () => {
    pintar(paso, confianza(0.1));
    pintar(paso, confianza(0.12));
    const llamada = rotulos().find((x) => x.dataset.tipo === "llamada")!;
    expect(llamada.querySelector(".tb-lam-anot-dato")?.textContent).toBe(pct("Nada: 12.0 %"));
  });

  it("las filas del bloque llevan su código: la anotación se ancla por código, nunca por rótulo", () => {
    pintar(paso, confianza(0.1));
    expect([...host.querySelectorAll<HTMLElement>(".tb-lam-slot [data-ancla]")].map((e) => e.dataset.ancla)).toEqual(["1", "2", "3"]);
  });

  it("al presentar no se dibujan una anotación huérfana, un corchete sin texto ni un comentario de relleno (W5, X3)", () => {
    const conVacias = { ...paso, anotaciones: [anot("a1", "llamada", "1"), anot("a3", "corchete", "1", "", { ancla_fin: "2" }), anot("a4", "llamada", "77", "Huérfana")] };
    pintar(conVacias, confianza(0.1));
    expect(rotulos().map((x) => x.dataset.tipo)).toEqual(["llamada"]);
    expect(host.textContent).not.toContain("Comentario");
    expect(host.textContent).not.toContain("Huérfana");
    expect(host.querySelector(".tb-lam-anot-nota")).toBeNull();
  });

  it("en el editor una llamada se mueve con el teclado y el resto no recibe foco", () => {
    pintar(paso, confianza(0.1), "escenario");
    expect(rotulos().filter((x) => x.tabIndex === 0)).toHaveLength(0);
  });
});

describe("énfasis", () => {
  const paso = pasoNuevo("s2", "grafico", { foco: "b_confianza", pagina: "p_panorama", enfasis: "2" });

  it("marca la opción destacada en el dibujo y deja la lámina con el énfasis activo", () => {
    pintar(paso, confianza(0.1));
    expect(lam().hasAttribute("data-enfasis-activo")).toBe(true);
    expect(host.querySelector(".tb-lam-slot")?.hasAttribute("data-con-enfasis")).toBe(true);
    expect([...host.querySelectorAll<HTMLElement>("[data-lam-enf]")].map((e) => e.dataset.ancla)).toEqual(["2"]);
  });

  it("al construir por partes, el énfasis entra en su propio paso", () => {
    pintar(paso, confianza(0.1), "presentar", 2);
    expect(lam().dataset.hasta).toBe("2");
    expect(lam().hasAttribute("data-enfasis-activo")).toBe(false);
    expect(partesDeLaLamina(lam())).toContain(4);
  });
});

describe("construcción por partes", () => {
  it("las partes de la lámina son las que tiene: titular, bloque, énfasis y anotaciones", () => {
    const paso = pasoNuevo("s3", "grafico", { foco: "b_confianza", pagina: "p_panorama", titular: "Confianza", enfasis: "1", anotaciones: [anot("a1", "llamada", "1")] });
    pintar(paso, confianza(0.1), "presentar", 2);
    expect(partesDeLaLamina(lam())).toEqual([1, 2, 4, 5]);
  });

  it("sin construcción la lámina se ve entera", () => {
    pintar(pasoNuevo("s4", "grafico", { foco: "b_confianza", pagina: "p_panorama" }), confianza(0.1));
    expect(lam().dataset.hasta).toBeUndefined();
  });
});

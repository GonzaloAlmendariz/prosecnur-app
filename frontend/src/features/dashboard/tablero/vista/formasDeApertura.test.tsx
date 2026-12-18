// @vitest-environment happy-dom
/** Formas de la portada, el separador y el cierre (`modelo/formasDeRecorrido.ts`, `maquetas/aperturas.tsx`). */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { CargaDeBloque } from "../modelo/contratoVista";
import { tableroParaR } from "../modelo/escenas";
import { FORMAS_DE_CLASE, NOMBRES_DE_FORMA, USO_DE_FORMA, atributoDeForma, formaDe, seccionesDelRecorrido } from "../modelo/formasDeRecorrido";
import { normalizarTablero } from "../modelo/normalizar";
import { creditosDeLaPortada, creditosHeredados, ELABORADO_POR_DE_PARTIDA } from "../modelo/creditosDeRecorrido";
import { cambiarCreditos, cambiarForma, pasoNuevo } from "../modelo/operacionesDeRecorridos";
import { ESTILOS_RECORRIDO, FORMA_DE_PARTIDA, FORMAS_RECORRIDO, type FormaRecorrido, type Paso, type Recorrido, type Tablero } from "../modelo/tipos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { Lamina } from "./Lamina";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const hoja = readFileSync(path.join(aqui, "aperturas.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

const t = tableroDePrueba();
const p = (id: string, maqueta: Paso["maqueta"], titular: string) => pasoNuevo(id, maqueta, { pagina: "p_panorama", titular, foco: maqueta === "grafico" ? "b_confianza" : undefined });
const pasos: Paso[] = [
  p("portada", "portada", "Encuesta de satisfacción"),
  p("sep1", "separador", "Perfil"),
  p("g1", "grafico", "La mitad confía"),
  p("sep2", "separador", "Atención"),
  p("g2", "grafico", "La espera preocupa"),
  p("sep3", "separador", ""),
  p("cierre", "cierre", ""),
];
const base: Recorrido = { id: "r1", nombre: "Resumen", estilo: "editorial", patron: { logo: "ninguno", estudio: true, fecha: false, numero: true, margen: "normal" }, publicar: true, graficos: [], pasos };
const CARGAS: Record<string, CargaDeBloque> = { ficha: { estado: "cargando" } };
const ESTUDIO = { casos: 1283, ambito: "6 distritos", periodo: "Marzo de 2026" };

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

const pintar = (forma: FormaRecorrido | undefined, id: string, estilo = base.estilo) => {
  const recorrido: Recorrido = { ...base, estilo, ...(forma ? { forma } : {}) };
  const paso = pasos.find((x) => x.id === id)!;
  act(() => root.render(<Lamina tablero={t} recorrido={recorrido} paso={paso} indice={pasos.indexOf(paso)} cargas={CARGAS} estudio={ESTUDIO} modo="presentar" movimientoReducido />));
  return host.querySelector<HTMLElement>(".tb-lam")!;
};

describe("formas del recorrido: modelo", () => {
  it("cada forma tiene nombre y uso, y vale para las tres clases de apertura", () => {
    for (const f of FORMAS_RECORRIDO) {
      expect(NOMBRES_DE_FORMA[f]).toBeTruthy();
      expect(USO_DE_FORMA[f]).toMatch(/\.$/);
      for (const clase of ["portada", "separador", "cierre"] as const) expect(FORMAS_DE_CLASE[clase]).toContain(f);
    }
    expect(formaDe(base)).toBe(FORMA_DE_PARTIDA);
    expect(atributoDeForma(FORMA_DE_PARTIDA)).toBeUndefined();
    expect(atributoDeForma("revista")).toBe("revista");
  });

  it("cambiarForma escribe la elegida, la guarda y quita la de partida", () => {
    const tt = { ...t, recorridos: [base] };
    const con = cambiarForma(tt, "r1", "indice");
    expect(con.recorridos[0].forma).toBe("indice");
    expect(cambiarForma(con, "r1", "indice")).toBe(con);
    expect(tableroParaR(con).recorridos[0].forma).toBe("indice");
    expect("forma" in cambiarForma(con, "r1", FORMA_DE_PARTIDA).recorridos[0]).toBe(false);
  });

  it("el normalizador lee la forma, omite la de partida y rechaza una que no existe", () => {
    const crudo = JSON.parse(JSON.stringify(t)) as { recorridos: Record<string, unknown>[] };
    crudo.recorridos[0].forma = "cifras";
    expect(normalizarTablero(crudo).recorridos[0].forma).toBe("cifras");
    crudo.recorridos[0].forma = "clasica";
    expect("forma" in normalizarTablero(crudo).recorridos[0]).toBe(false);
    crudo.recorridos[0].forma = "espiral";
    expect(() => normalizarTablero(crudo)).toThrow();
  });

  it("la lámina de texto tiene sus formas en la hoja y la de índice no la cambia", () => {
    expect(FORMAS_DE_CLASE.texto).not.toContain("indice");
    for (const f of FORMAS_DE_CLASE.texto.filter((x) => x !== FORMA_DE_PARTIDA)) expect(hoja).toContain(`[data-forma="${f}"]`);
    expect(hoja).not.toContain('[data-forma="indice"][data-maqueta="texto"]');
  });

  it("las secciones son los separadores, en orden", () => {
    expect(seccionesDelRecorrido(pasos)).toEqual([
      { id: "sep1", titular: "Perfil" },
      { id: "sep2", titular: "Atención" },
      { id: "sep3", titular: "" },
    ]);
  });

  it("la hoja tiene reglas para cada forma que no es la clásica y no escribe colores", () => {
    for (const f of FORMAS_RECORRIDO.filter((x) => x !== FORMA_DE_PARTIDA)) expect(hoja).toContain(`[data-forma-de="${f}"]`);
    expect(hoja).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe("formas del recorrido: láminas", () => {
  it("las tres clases se dibujan en cada forma y cada estilo, con su titular", () => {
    for (const forma of FORMAS_RECORRIDO) {
      for (const estilo of ESTILOS_RECORRIDO) {
        expect(pintar(forma, "portada", estilo).dataset.forma).toBe(atributoDeForma(forma));
        expect(host.querySelector(".tb-lam-titular.is-portada")?.textContent).toBe("Encuesta de satisfacción");
        pintar(forma, "sep2", estilo);
        expect(host.querySelector(".tb-lam-titular.is-sep")?.textContent).toBe("Atención");
        pintar(forma, "cierre", estilo);
        expect(host.querySelector(".tb-lam-titular.is-cierre")?.textContent).toBe("Ficha técnica");
        expect(host.querySelector('[data-clave="ficha"]')).not.toBeNull();
      }
    }
  });

  it("la portada y el cierre de una forma ponen todos los logos en su lugar, sin el de la esquina", () => {
    const conLogos = { ...t, identidad: { ...t.identidad, logos: [{ id: "l1", alt: "Pulso" }, { id: "l2", alt: "Cliente" }] } };
    const imagenes = { l1: "data:image/png;base64,AA==", l2: "data:image/png;base64,AA==" };
    const dibujar = (forma: FormaRecorrido, id: string, logo: Recorrido["patron"]["logo"] = "arriba") => {
      const recorrido: Recorrido = { ...base, forma, patron: { ...base.patron, logo } };
      const paso = pasos.find((x) => x.id === id)!;
      act(() => root.render(<Lamina tablero={conLogos} recorrido={recorrido} paso={paso} indice={pasos.indexOf(paso)} cargas={CARGAS} estudio={ESTUDIO} modo="presentar" imagenes={imagenes} movimientoReducido />));
    };
    for (const forma of FORMAS_RECORRIDO.filter((f) => f !== FORMA_DE_PARTIDA)) {
      for (const id of ["portada", "cierre"]) {
        dibujar(forma, id);
        expect([...host.querySelectorAll(".tb-lam-logos img")].map((i) => i.getAttribute("alt"))).toEqual(["Pulso", "Cliente"]);
        expect(host.querySelector(".tb-lam-logo")).toBeNull();
      }
      dibujar(forma, "sep1");
      expect(host.querySelector(".tb-lam-logo img")?.getAttribute("alt")).toBe("Pulso");
      dibujar(forma, "portada", "ninguno");
      expect(host.querySelector(".tb-lam-logos")).toBeNull();
    }
  });

  it("la portada institucional lleva la fecha al pie y el separador el rótulo sin lista", () => {
    pintar("institucional", "portada");
    expect(host.querySelector(".tb-lam-ap-fecha")?.textContent).toMatch(/^[A-Z][a-z]+, \d{4}$/);
    pintar("institucional", "sep2");
    expect(host.querySelector(".tb-lam-ceja")?.textContent).toBe("Sección 2 de 3");
    expect(host.querySelector(".tb-lam-ap-num")?.textContent).toBe("2");
    expect(host.querySelector(".tb-lam-sep-lista")).toBeNull();
  });

  it("sin forma, la lámina es la clásica y no lleva el atributo", () => {
    expect(pintar(undefined, "portada").dataset.forma).toBeUndefined();
    expect(host.querySelector(".tb-lam-portada")).not.toBeNull();
  });

  it("ninguna portada muestra los casos; todas dicen quién la elaboró y, si se declara, por encargo de quién", () => {
    for (const forma of FORMAS_RECORRIDO) {
      const recorrido: Recorrido = { ...base, forma, por_encargo_de: "la Facultad de Arte" };
      act(() => root.render(<Lamina tablero={t} recorrido={recorrido} paso={pasos[0]} indice={0} cargas={CARGAS} estudio={ESTUDIO} modo="presentar" movimientoReducido />));
      expect(host.textContent).not.toContain("1,283");
      expect(host.textContent).toContain("PULSO PUCP");
      expect(host.textContent).toContain("la Facultad de Arte");
    }
    const propio: Recorrido = { ...base, elaborado_por: "Equipo de análisis" };
    act(() => root.render(<Lamina tablero={t} recorrido={propio} paso={pasos[0]} indice={0} cargas={CARGAS} estudio={ESTUDIO} modo="presentar" movimientoReducido />));
    expect(host.textContent).toContain("Equipo de análisis");
    expect(host.textContent).not.toContain("Por encargo de");
  });

  it("los créditos se guardan y se normalizan: null hereda, \"\" oculta", () => {
    const tt = { ...t, recorridos: [base] };
    const con = cambiarCreditos(tt, "r1", { por_encargo_de: "  la Facultad  " });
    expect(con.recorridos[0].por_encargo_de).toBe("la Facultad");
    expect(tableroParaR(con).recorridos[0].por_encargo_de).toBe("la Facultad");
    const oculto = cambiarCreditos(con, "r1", { por_encargo_de: "" });
    expect(oculto.recorridos[0].por_encargo_de).toBe("");
    expect(tableroParaR(oculto).recorridos[0].por_encargo_de).toBe("");
    expect("por_encargo_de" in cambiarCreditos(con, "r1", { por_encargo_de: null }).recorridos[0]).toBe(false);
    const crudo = JSON.parse(JSON.stringify(t)) as { recorridos: Record<string, unknown>[] };
    crudo.recorridos[0].elaborado_por = "Pulso";
    crudo.recorridos[0].por_encargo_de = "";
    const n = normalizarTablero(crudo).recorridos[0];
    expect(n.elaborado_por).toBe("Pulso");
    expect(n.por_encargo_de).toBe("");
    delete crudo.recorridos[0].por_encargo_de;
    expect("por_encargo_de" in normalizarTablero(crudo).recorridos[0]).toBe(false);
  });

  it("los créditos heredan del recorrido, luego del tablero y luego de la casa y la Ficha", () => {
    const conIdentidad = { identidad: { ...t.identidad, elaborado_por: "Equipo del tablero", por_encargo_de: "" } } as Pick<Tablero, "identidad">;
    expect(creditosHeredados(undefined, "la Facultad")).toEqual({ elaborado_por: ELABORADO_POR_DE_PARTIDA, por_encargo_de: "la Facultad" });
    expect(creditosHeredados(conIdentidad, "la Facultad")).toEqual({ elaborado_por: "Equipo del tablero", por_encargo_de: "" });
    expect(creditosDeLaPortada({ por_encargo_de: "el Ministerio" }, conIdentidad, "la Facultad")).toEqual({
      elaborado_por: "Equipo del tablero",
      por_encargo_de: "el Ministerio",
    });
    expect(creditosDeLaPortada({ elaborado_por: "" }, conIdentidad).elaborado_por).toBe("");
  });

  it("un crédito oculto no se dibuja", () => {
    const oculto: Recorrido = { ...base, elaborado_por: "", por_encargo_de: "" };
    for (const forma of FORMAS_RECORRIDO) {
      act(() => root.render(<Lamina tablero={t} recorrido={{ ...oculto, forma }} paso={pasos[0]} indice={0} cargas={CARGAS} estudio={ESTUDIO} modo="presentar" movimientoReducido />));
      expect(host.textContent).not.toContain("Elaborado por");
      expect(host.textContent).not.toContain("Por encargo de");
    }
  });

  it("la portada de índice lista las secciones y el separador marca la suya", () => {
    pintar("indice", "portada");
    expect([...host.querySelectorAll(".tb-lam-indice li")].map((li) => li.textContent)).toEqual(["01Perfil", "02Atención", "03Sección 3"]);
    pintar("indice", "sep2");
    const actual = host.querySelector('.tb-lam-indice li[aria-current="step"]');
    expect(actual?.textContent).toBe("02Atención");
    expect(host.querySelectorAll('.tb-lam-indice li[aria-current]')).toHaveLength(1);
  });

  it("cifras: la portada pone quién la elaboró y la fecha en casillas y el separador el avance", () => {
    pintar("cifras", "portada");
    expect([...host.querySelectorAll(".tb-lam-casillas dt")].map((d) => d.textContent)).toEqual(["Elaborado por", "Fecha"]);
    pintar("cifras", "sep2");
    const estados = [...host.querySelectorAll<HTMLElement>(".tb-lam-avance li")].map((li) => li.dataset.estado ?? "");
    expect(estados).toEqual(["hecha", "actual", ""]);
    expect(host.querySelector(".tb-lam-avance")?.getAttribute("aria-label")).toBe("Sección 2 de 3");
  });

  it("bloque, revista y centrada llevan el número de la sección; la portada de bloque no dibuja casos", () => {
    for (const forma of ["bloque", "revista", "centrada"] as const) {
      pintar(forma, "sep1");
      expect(host.querySelector(".tb-lam-ap-num")?.textContent).toBe("01");
    }
    const recorrido: Recorrido = { ...base, forma: "bloque" };
    act(() => root.render(<Lamina tablero={t} recorrido={recorrido} paso={pasos[0]} indice={0} cargas={CARGAS} estudio={{ casos: null, ambito: null, periodo: null }} modo="presentar" movimientoReducido />));
    expect(host.querySelector(".tb-lam-ap-cifra")).toBeNull();
  });
});

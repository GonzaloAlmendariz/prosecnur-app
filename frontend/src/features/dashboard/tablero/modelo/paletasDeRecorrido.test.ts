import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { estiloConTema } from "../vista/temaDeSala";
import { NOMBRES_DE_ESTILO } from "./maquetas";
import { tableroParaR } from "./escenas";
import { normalizarTablero } from "./normalizar";
import { cambiarPaleta } from "./operacionesDeRecorridos";
import { COLORES_DE_PALETA, ESTILO_OSCURO, MUESTRA_DE_PALETA, NOMBRES_DE_PALETA, atributoDePaleta, paletaDe } from "./paletasDeRecorrido";
import { ESTILOS_RECORRIDO, PALETA_DE_PARTIDA, PALETAS_RECORRIDO } from "./tipos";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const leer = (r: string) => readFileSync(path.join(aqui, r), "utf8");
const tokens = leer("../../../../app/tokens-datos.css");
const hoja = leer("../vista/estilosDeLamina.css").replace(/\/\*[\s\S]*?\*\//g, "");

/** Contraste WCAG 2 entre dos `#rrggbb`. */
function contraste(a: string, b: string): number {
  const lum = (h: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

const BLANCO = "#ffffff";
const FONDO_DE_SALA = "#14171c";
const FONDO_DE_CONTRASTE = "#0b0d10";

describe("paletas del recorrido", () => {
  it("cada paleta tiene nombre, colores y muestra", () => {
    for (const p of PALETAS_RECORRIDO) {
      expect(NOMBRES_DE_PALETA[p]).toBeTruthy();
      expect(COLORES_DE_PALETA[p].principal).toMatch(/^#[0-9a-f]{6}$/);
      expect(MUESTRA_DE_PALETA[p]).toHaveLength(4);
    }
  });

  it("los tokens de la hoja son los colores del modelo", () => {
    for (const p of PALETAS_RECORRIDO.filter((x) => x !== PALETA_DE_PARTIDA)) {
      for (const parte of ["principal", "secundario", "claro"] as const) {
        expect(tokens, `${p} ${parte}`).toContain(`--pulso-lamina-${p}-${parte}: ${COLORES_DE_PALETA[p][parte]};`);
      }
      // Y la hoja de estilos los usa: una paleta sin regla no cambiaría nada.
      expect(hoja).toContain(`[data-paleta="${p}"]`);
    }
  });

  it("los colores se leen: principal 4.5 a 1 sobre blanco, secundario 3 a 1, claro 4.5 a 1 sobre los fondos oscuros", () => {
    for (const p of PALETAS_RECORRIDO) {
      const c = COLORES_DE_PALETA[p];
      expect(contraste(c.principal, BLANCO), `${p} principal`).toBeGreaterThanOrEqual(4.5);
      expect(contraste(c.secundario, BLANCO), `${p} secundario`).toBeGreaterThanOrEqual(3);
      expect(contraste(c.claro, FONDO_DE_SALA), `${p} claro`).toBeGreaterThanOrEqual(4.5);
      expect(contraste(c.claro, FONDO_DE_CONTRASTE), `${p} claro en contraste`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("la de partida no se escribe y no marca la lámina", () => {
    expect(paletaDe({})).toBe(PALETA_DE_PARTIDA);
    expect(atributoDePaleta(PALETA_DE_PARTIDA)).toBeUndefined();
    expect(atributoDePaleta("bosque")).toBe("bosque");
  });

  it("cambiarPaleta escribe la elegida y quita la de partida", () => {
    const t = tableroDePrueba();
    const id = t.recorridos[0].id;
    const con = cambiarPaleta(t, id, "bosque");
    expect(con.recorridos[0].paleta).toBe("bosque");
    expect(cambiarPaleta(con, id, "bosque")).toBe(con);
    const sin = cambiarPaleta(con, id, PALETA_DE_PARTIDA);
    expect("paleta" in sin.recorridos[0]).toBe(false);
  });

  it("el documento que se guarda lleva la paleta", () => {
    const t = tableroDePrueba();
    const id = t.recorridos[0].id;
    expect(tableroParaR(cambiarPaleta(t, id, "ocre")).recorridos[0].paleta).toBe("ocre");
    expect("paleta" in tableroParaR(t).recorridos[0]).toBe(false);
  });

  it("el normalizador lee la paleta, omite la de partida y rechaza una que no existe", () => {
    const t = tableroDePrueba();
    const crudo = JSON.parse(JSON.stringify(t)) as { recorridos: Record<string, unknown>[] };
    crudo.recorridos[0].paleta = "petroleo";
    expect(normalizarTablero(crudo).recorridos[0].paleta).toBe("petroleo");
    crudo.recorridos[0].paleta = "tablero";
    expect("paleta" in normalizarTablero(crudo).recorridos[0]).toBe(false);
    crudo.recorridos[0].paleta = "fucsia";
    expect(() => normalizarTablero(crudo)).toThrow();
  });
});

describe("estilos del recorrido", () => {
  it("cada estilo tiene nombre, y cada estilo nuevo su regla en la hoja", () => {
    for (const e of ESTILOS_RECORRIDO) expect(NOMBRES_DE_ESTILO[e]).toBeTruthy();
    for (const e of ["informe", "banda", "titular", "minimo", "contraste"]) expect(hoja).toContain(`[data-estilo="${e}"]`);
  });

  it("el tema de Presentar respeta los estilos oscuros", () => {
    expect([...ESTILO_OSCURO].sort()).toEqual(["contraste", "sala"]);
    expect(estiloConTema("contraste", "oscuro")).toBe("contraste");
    expect(estiloConTema("contraste", "claro")).toBe("editorial");
    expect(estiloConTema("informe", "oscuro")).toBe("sala");
    expect(estiloConTema("informe", "claro")).toBe("informe");
  });

  it("la hoja solo usa tokens y variables, sin colores sueltos", () => {
    expect(hoja).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});

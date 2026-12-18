/**
 * Formatos y paletas del tablero: el catálogo (`formatosDeTablero.ts`), sus tokens (`app/tokens-tablero-formatos.css`) y
 * su hoja (`lector/publicado/formatos.css`) no se separan, y cada tono de dato llega al contraste mínimo de un elemento
 * gráfico (WCAG 1.4.11) sobre la tarjeta de su tema: 3 a 1 en el claro, 4 a 1 en el oscuro (la casa llega a 3).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  atributosDeFormato,
  conFormato,
  conPaleta,
  FORMATOS_DE_TABLERO,
  formatoDelTema,
  PALETAS_DE_TABLERO,
  paletaDelTema,
} from "./formatosDeTablero";
import { IDS_DE_PALETA, PALETA_DEL_FORMATO } from "./atributosDeFormato";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const leer = (ruta: string) => readFileSync(path.join(aqui, ruta), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const tokensFormatos = leer("../../../../app/tokens-tablero-formatos.css");
const tokensDatos = leer("../../../../app/tokens-datos.css");
const hoja = leer("../lector/publicado/formatos.css");

/** Valores de un bloque de la hoja de tokens: `[data-tb-tema="modo"][data-tb-<capa>="id"] { --x: #hex; }`. */
function bloque(modo: "claro" | "oscuro", capa: "paleta" | "formato", id: string): Map<string, string> {
  const cuerpo = new RegExp(`\\[data-tb-tema="${modo}"\\]\\[data-tb-${capa}="${id}"\\]\\s*\\{([^}]*)\\}`).exec(tokensFormatos)?.[1];
  if (cuerpo === undefined) throw new Error(`falta el bloque ${modo} ${capa} ${id}`);
  return new Map([...cuerpo.matchAll(/(--[a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map((m) => [m[1], m[2].toLowerCase()]));
}

const datos = new Map([...tokensDatos.matchAll(/(--pulso-[a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)].map((m) => [m[1], m[2].toLowerCase()]));
const valor = (token: string): string => {
  const v = datos.get(token);
  if (!v) throw new Error(`${token} no tiene valor en tokens-datos.css`);
  return v;
};

function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contraste(a: string, b: string): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const CLAROS = FORMATOS_DE_TABLERO.filter((f) => f.id !== "pulso" && f.modo !== "oscuro").map((f) => bloque("claro", "formato", f.id));
const NOCHE = bloque("oscuro", "formato", "noche");
/** Tarjetas sobre las que se dibujan los datos: la de la casa y la de cada formato, por tema. */
const TARJETAS_CLARAS = ["#ffffff", ...CLAROS.map((b) => b.get("--pulso-tablero-superficie")!)];
const TARJETAS_OSCURAS = ["#1c2026", NOCHE.get("--pulso-tablero-superficie")!];

describe("catálogo, tokens y hoja van juntos", () => {
  it("cada formato y cada paleta de las hojas está en el catálogo, y al revés (salvo los de la casa)", () => {
    const enHoja = (attr: string) => new Set([...`${hoja}\n${tokensFormatos}`.matchAll(new RegExp(`data-tb-${attr}="([a-z]+)"`, "g"))].map((m) => m[1]));
    expect([...enHoja("formato")].sort()).toEqual(FORMATOS_DE_TABLERO.map((f) => f.id).filter((id) => id !== "pulso").sort());
    expect([...enHoja("paleta")].sort()).toEqual(PALETAS_DE_TABLERO.map((p) => p.id).filter((id) => id !== "pulso").sort());
  });

  it("cada token que nombran el catálogo y la hoja existe", () => {
    const declarados = new Set([...`${tokensFormatos}\n${tokensDatos}`.matchAll(/(--pulso-[a-z0-9-]+):/g)].map((m) => m[1]));
    const pedidos = new Set([
      ...FORMATOS_DE_TABLERO.flatMap((f) => f.muestra),
      ...PALETAS_DE_TABLERO.flatMap((p) => p.tokens),
      ...[...hoja.matchAll(/var\((--pulso-(?:fmt|tablero)-[a-z0-9-]+)/g)].map((m) => m[1]),
    ]);
    expect([...pedidos].filter((t) => !declarados.has(t))).toEqual([]);
  });

  it("la hoja no trae colores propios", () => {
    expect(hoja.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/g) ?? []).toEqual([]);
  });

  it("cada paleta trae sus seis tonos en los dos temas", () => {
    for (const p of PALETAS_DE_TABLERO.filter((x) => x.id !== "pulso"))
      for (const modo of ["claro", "oscuro"] as const) expect([...bloque(modo, "paleta", p.id).keys()], `${p.id} ${modo}`).toEqual(p.tokens);
  });
});

describe("contraste de los tonos de dato", () => {
  for (const p of PALETAS_DE_TABLERO.filter((x) => x.id !== "pulso")) {
    it(`${p.nombre}: 3 a 1 en el claro y 4 a 1 en el oscuro sobre cada tarjeta`, () => {
      const bajos: string[] = [];
      for (const [t, v] of bloque("claro", "paleta", p.id)) for (const f of TARJETAS_CLARAS) if (contraste(v, f) < 3) bajos.push(`${t} ${v} sobre ${f}`);
      for (const [t, v] of bloque("oscuro", "paleta", p.id)) for (const f of TARJETAS_OSCURAS) if (contraste(v, f) < 4) bajos.push(`${t} ${v} sobre ${f}`);
      expect(bajos).toEqual([]);
    });
  }

  it("en el oscuro, la cifra en tinta oscura se lee sobre el escalón más oscuro de la secuencia (3 a 1)", () => {
    // `tema.css` pone `--pulso-data-seq-5` a toda cifra sobre un tramo en el oscuro; el escalón más oscuro es el tono 1.
    const tinta = valor("--pulso-data-seq-5");
    const bajos = PALETAS_DE_TABLERO.filter((p) => p.id !== "pulso").filter((p) => contraste(bloque("oscuro", "paleta", p.id).get("--pulso-tablero-cat-1")!, tinta) < 3);
    expect(bajos.map((p) => p.id)).toEqual([]);
  });

  it("las tintas de cada formato se leen sobre su tarjeta y su banda (4.5 a 1)", () => {
    const bajos: string[] = [];
    for (const [i, b] of [...CLAROS, NOCHE].entries()) {
      const tarjeta = b.get("--pulso-tablero-superficie")!;
      for (const t of ["--pulso-tablero-texto", "--pulso-tablero-texto-suave", "--pulso-tablero-texto-tenue", "--pulso-fmt-titular"])
        if (b.has(t) && contraste(b.get(t)!, tarjeta) < 4.5) bajos.push(`${i} ${t}`);
      if (b.has("--pulso-fmt-banda") && contraste(b.get("--pulso-fmt-banda-tinta")!, b.get("--pulso-fmt-banda")!) < 4.5) bajos.push(`${i} banda`);
    }
    expect(bajos).toEqual([]);
    // El coral de las secciones del informe es texto grande en negrita: 3 a 1.
    const informe = bloque("claro", "formato", "informe");
    expect(contraste(informe.get("--pulso-fmt-seccion")!, informe.get("--pulso-tablero-superficie")!)).toBeGreaterThanOrEqual(3);
  });
});

describe("elegir formato y paleta", () => {
  it("la tabla liviana del visor dice lo mismo que el catálogo", () => {
    expect(Object.fromEntries(FORMATOS_DE_TABLERO.map((f) => [f.id, f.paleta ?? "pulso"]))).toEqual(PALETA_DEL_FORMATO);
    expect(PALETAS_DE_TABLERO.map((p) => p.id)).toEqual(IDS_DE_PALETA);
  });

  it("sin nada guardado vale la casa y no pone atributos", () => {
    expect(formatoDelTema({}).id).toBe("pulso");
    expect(paletaDelTema({}).id).toBe("pulso");
    expect(atributosDeFormato({})).toEqual({});
  });

  it("un id que no existe vale la casa", () => {
    expect(atributosDeFormato({ formato: "inventado", paleta: "otra" })).toEqual({});
  });

  it("el formato trae su paleta mientras el analista no elija otra", () => {
    const tema = conFormato({ modo: "claro" }, "informe");
    expect(tema).toEqual({ modo: "claro", formato: "informe" });
    expect(atributosDeFormato(tema)).toEqual({ "data-tb-formato": "informe", "data-tb-paleta": "acredita" });
    const conOtra = conPaleta(tema, "tierra");
    expect(atributosDeFormato(conOtra)).toEqual({ "data-tb-formato": "informe", "data-tb-paleta": "tierra" });
    // Volver a la del formato borra la elección.
    expect(conPaleta(conOtra, null)).toEqual(tema);
  });

  it("la paleta de la casa elegida a propósito sobre un formato con paleta se respeta", () => {
    expect(atributosDeFormato(conPaleta(conFormato({}, "informe"), "pulso"))).toEqual({ "data-tb-formato": "informe" });
  });

  it("Noche pone el tema oscuro; volver a la casa no escribe formato", () => {
    const noche = conFormato({ modo: "claro" }, "noche");
    expect(noche).toEqual({ modo: "oscuro", formato: "noche" });
    expect(conFormato(noche, "pulso")).toEqual({ modo: "oscuro" });
  });

  it("conserva las demás claves del tema", () => {
    expect(conFormato({ animacion_comparar: "fundido" }, "minimo")).toEqual({ animacion_comparar: "fundido", formato: "minimo" });
  });
});

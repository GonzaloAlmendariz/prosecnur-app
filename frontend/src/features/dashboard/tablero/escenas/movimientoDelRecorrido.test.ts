/**
 * El ritmo único del recorrido: la curva resuelta como la resuelve el navegador, los tokens de la hoja iguales a las
 * constantes, y las piezas del recorrido que se mueven con ellos (el vuelo, las barras de la escena, la cifra que cuenta,
 * el foco). Medido el 2026-11-25: a 90 y 180 ms el prototipo (560 ms) lleva 39 % y 72 % del recorrido.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { DURACION_DE_LA_CUENTA_MS, textoConCifra } from "./cifrasQueEsperan";
import { ENTRADA_DEL_TEXTO_MS, ESPERA_DEL_TEXTO_MS } from "./marcoQueCambia";
import { avanceDeLaCurva, CURVA_DEL_RECORRIDO, DESFASE_DEL_RECORRIDO_MS, DURACION_DEL_RECORRIDO_MS, valorEnElRecorrido } from "./movimientoDelRecorrido";
import { CURVA_DE_FOCO } from "./vueloDeFoco";
import { CURVA_DE_VUELO, DURACION_DE_VUELO_MS } from "./vuelo";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const sinComentarios = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const hoja = (ruta: string) => sinComentarios(readFileSync(path.join(aqui, ruta), "utf8"));

describe("la curva del recorrido", () => {
  it("se resuelve como cubic-bezier: el prototipo de 560 ms va en 39 % a 90 ms y en 72 % a 180 ms", () => {
    expect(avanceDeLaCurva(90 / 560)).toBeCloseTo(0.387, 2);
    expect(avanceDeLaCurva(180 / 560)).toBeCloseTo(0.717, 2);
    // La curva que se dejó (--motion-ease-out) iba en 59 % a los 90 ms: casi todo el recorrido al arrancar.
    expect(avanceDeLaCurva(90 / 560, [0.23, 1, 0.32, 1])).toBeGreaterThan(0.55);
  });

  it("con 520 ms queda a menos de 8 puntos del prototipo a 90 y a 180 ms", () => {
    expect(Math.abs(avanceDeLaCurva(90 / DURACION_DEL_RECORRIDO_MS) - avanceDeLaCurva(90 / 560))).toBeLessThan(0.08);
    expect(Math.abs(avanceDeLaCurva(180 / DURACION_DEL_RECORRIDO_MS) - avanceDeLaCurva(180 / 560))).toBeLessThan(0.08);
  });

  it("empieza en 0, termina en 1 y nunca retrocede ni se pasa", () => {
    let antes = 0;
    for (let i = 0; i <= 100; i += 1) {
      const v = avanceDeLaCurva(i / 100);
      expect(v).toBeGreaterThanOrEqual(antes - 1e-9);
      expect(v).toBeLessThanOrEqual(1);
      antes = v;
    }
    expect(avanceDeLaCurva(0)).toBe(0);
    expect(avanceDeLaCurva(1)).toBe(1);
  });

  it("la cifra que cuenta avanza con la misma curva y termina exacta", () => {
    expect(valorEnElRecorrido(1283, 612, 0)).toBe(1283);
    expect(valorEnElRecorrido(1283, 612, 1)).toBe(612);
    expect(valorEnElRecorrido(0, 100, 0.5)).toBeCloseTo(100 * avanceDeLaCurva(0.5), 6);
  });
});

describe("una sola curva y una sola duración en Presentar", () => {
  it("los tokens de la hoja de movimiento son las constantes del recorrido", () => {
    const css = hoja("../../../../app/movimiento.css");
    expect(css).toMatch(new RegExp(`--motion-recorrido:\\s*${DURACION_DEL_RECORRIDO_MS}ms;`));
    expect(css).toContain(`--motion-ease-recorrido: ${CURVA_DEL_RECORRIDO};`);
    expect(css).toMatch(new RegExp(`--motion-recorrido-desfase:\\s*${DESFASE_DEL_RECORRIDO_MS}ms;`));
  });

  it("el vuelo, el foco y la cifra que cuenta usan la curva y la duración del recorrido", () => {
    expect(CURVA_DE_VUELO).toBe(CURVA_DEL_RECORRIDO);
    expect(CURVA_DE_FOCO).toBe(CURVA_DEL_RECORRIDO);
    expect(DURACION_DE_VUELO_MS).toBe(DURACION_DEL_RECORRIDO_MS);
    expect(DURACION_DE_LA_CUENTA_MS).toBe(DURACION_DEL_RECORRIDO_MS);
  });

  it("en la escena, la barra va del valor anterior al nuevo con los tokens del recorrido; el fundido, con su curva", () => {
    const css = hoja("escenario.css");
    const barra = /\.tb-esc \.tb-barra-relleno\.tb-relleno-animado\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(barra).toContain("transition-duration: var(--motion-recorrido)");
    expect(barra).toContain("transition-timing-function: var(--motion-ease-recorrido)");
    const fundido = /\.tb-esc-capa\.is-saliendo\[data-llegada="fundido"\]\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(fundido).toContain("var(--motion-ease-recorrido)");
    expect(hoja("foco.css")).not.toMatch(/translate 520ms/);
  });

  it("en un fundido, los textos de la escena que sale se van antes de que la nueva se descubra", () => {
    const css = hoja("escenario.css");
    const fondo = /\.is-saliendo\[data-llegada="fundido"\]\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    const textos = /\.is-saliendo\[data-llegada="fundido"\] \.tb-lam > [^{]*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    const salida = Number(/tb-esc-sale (\d+)ms linear/.exec(textos)?.[1]);
    const espera = Number(/animation-delay:\s*(\d+)ms/.exec(fondo)?.[1]);
    expect(salida).toBeLessThanOrEqual(120);
    // Cuando el fondo empieza a irse, de lo anterior queda menos de un tercio; y la tarjeta no espera en blanco.
    expect(1 - espera / salida).toBeLessThan(0.3);
    expect(espera).toBeLessThan(salida);
  });

  it("al viajar, el titular anterior sigue a la vista, atenuado, hasta que el nuevo empieza; nunca se ven los dos", () => {
    const css = hoja("escenario.css");
    const regla = /\.tb-esc-capa\.is-saliendo:not\(\[data-llegada="fundido"\]\) \.tb-esc-cab\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    const dur = Number(/tb-esc-sale-titular (\d+)ms/.exec(regla)?.[1]);
    const cuadros = [...(/@keyframes tb-esc-sale-titular\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "").matchAll(/(\d+)%\s*\{\s*opacity:\s*([\d.]+);/g)].map((m) => ({ t: (Number(m[1]) / 100) * dur, op: Number(m[2]) }));
    const opacidad = (t: number) => {
      const i = cuadros.findIndex((c) => c.t >= t);
      if (i < 0) return cuadros[cuadros.length - 1]?.op ?? 0;
      if (i === 0) return cuadros[0].op;
      const a = cuadros[i - 1];
      const b = cuadros[i];
      return a.op + ((b.op - a.op) * (t - a.t)) / (b.t - a.t || 1);
    };
    const nuevo = (t: number) => Math.max(0, (t - ESPERA_DEL_TEXTO_MS) / (ENTRADA_DEL_TEXTO_MS - ESPERA_DEL_TEXTO_MS));
    // A los 90 ms (el cuadro en blanco de la tira 01) el anterior se lee atenuado.
    expect(opacidad(90)).toBeGreaterThanOrEqual(0.3);
    for (let t = 0; t <= ESPERA_DEL_TEXTO_MS; t += 10) expect(opacidad(t) + nuevo(t)).toBeGreaterThanOrEqual(0.3);
    // Cuando el nuevo pasa del 3 %, el anterior ya se fue.
    for (let t = 0; t <= ENTRADA_DEL_TEXTO_MS; t += 5) if (nuevo(t) > 0.03) expect(opacidad(t)).toBe(0);
  });

  it("la tarjeta de diferencias y los gráficos que se corren a su lado van con la curva y la duración del recorrido", () => {
    const css = hoja("tarjeta.css");
    for (const sel of ["\\.tb-tarj", "\\.tb-esc-bloques"]) {
      const regla = new RegExp(`${sel}\\s*\\{([^}]*translate:[^}]*)\\}`).exec(css)?.[1] ?? "";
      expect(regla).toContain("transition: translate var(--motion-recorrido) var(--motion-ease-recorrido)");
    }
    expect(css).not.toMatch(/translate \d+ms var\(--motion-ease-out\)/);
  });

  it("la hoja del escenario no termina en un selector sin regla (todo lo que se agregue detrás quedaría muerto)", () => {
    const css = hoja("escenario.css").trimEnd();
    expect(css.endsWith("}")).toBe(true);
  });
});

describe("la base que cuenta", () => {
  it("de 1,283 a 224 pasa por 1,267, con separador de miles, y termina en el texto exacto", () => {
    expect(textoConCifra("Base: 224 casos.", 1267, true)).toBe("Base: 1,267 casos.");
    expect(textoConCifra("Base: 224 casos.", 512)).toBe("Base: 512 casos.");
  });
});

// Un botón con `nav` ya dibuja su flecha (K4): si además lleva un <ArrowRight> en el texto, se ven dos. Pasó en
// "Ir a Gráficos" (Entrega) e "Ir a Analítica" (Codificación).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const RAIZ = join(__dirname, "..");

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const r = join(dir, n);
    if (statSync(r).isDirectory()) return n === "vendor" ? [] : archivos(r);
    return r.endsWith(".tsx") && !r.endsWith(".test.tsx") ? [r] : [];
  });
}

/** Botones del kit abiertos con `nav` cuyo contenido, hasta el cierre, trae un ArrowRight. */
export function flechasDobles(fuente: string): string[] {
  const hallados: string[] = [];
  const re = /<(PulsoButton(?:Enlace)?)\b([^>]*?)>([\s\S]*?)<\/\1>/g;
  for (const m of fuente.matchAll(re)) {
    const [, , props, hijos] = m;
    if (/(^|\s)nav(\s|=\{true\}|$)/.test(props) && /<ArrowRight\b/.test(hijos)) hallados.push(hijos.trim().slice(0, 60));
  }
  return hallados;
}

describe("botón de navegación sin flecha doble", () => {
  it("detecta el caso", () => {
    expect(flechasDobles('<PulsoButtonEnlace nav href="/x">Ir <ArrowRight size={14} /></PulsoButtonEnlace>')).toHaveLength(1);
    expect(flechasDobles('<PulsoButtonEnlace href="/x">Ir <ArrowRight size={14} /></PulsoButtonEnlace>')).toHaveLength(0);
  });

  it("ningún botón con nav agrega su propia flecha", () => {
    const fuentes = archivos(RAIZ);
    // Centinela: si el recorrido deja de encontrar archivos, el guard pasaría en verde sin mirar nada.
    expect(fuentes.length).toBeGreaterThan(500);
    expect(fuentes.filter((f) => /<PulsoButton(?:Enlace)?\b[^>]*\bnav\b/.test(readFileSync(f, "utf8"))).length).toBeGreaterThan(5);
    const fallas = fuentes.flatMap((f) => flechasDobles(readFileSync(f, "utf8")).map((h) => `${f.slice(RAIZ.length + 1)}: ${h}`));
    expect(fallas).toEqual([]);
  });
});

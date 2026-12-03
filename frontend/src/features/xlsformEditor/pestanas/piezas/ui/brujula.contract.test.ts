// Contrato de la brújula del armador (Gonzalo, 2026-12-03): el analista decide cada pieza, nada viene preparado.
// Falla si la interfaz vuelve a ofrecer piezas sugeridas, atajos para empezar, una galería de formatos, un texto de
// mensaje sugerido o un botón para usar el ejemplo de la ayuda. Es la tercera vez que aparece la lección: por eso es
// un test y no una nota.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const DIR = __dirname;

const VETADOS: { patron: RegExp; motivo: string }[] = [
  { patron: /sugerid[ao]s?/i, motivo: "piezas o mensajes sugeridos" },
  { patron: /para empezar/i, motivo: "atajos para empezar" },
  { patron: /m[aá]s usad[ao]s/i, motivo: "las más usadas" },
  { patron: /para esta pregunta/i, motivo: "piezas preparadas para la pregunta" },
  { patron: /galer[ií]a/i, motivo: "galería de formatos hechos" },
  { patron: /usar (el |este |un )?ejemplo/i, motivo: "botón para usar el ejemplo" },
  { patron: /\bUsar\s/, motivo: "texto de mensaje sugerido" },
  { patron: /data-sug\b|data-galeria|data-personalizar/, motivo: "acciones del prototipo retiradas" },
];

/** Quita comentarios: los comentarios pueden nombrar lo que la brújula prohíbe para explicarlo. */
export function sinComentarios(fuente: string): string {
  return fuente.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

export function hallazgosBrujula(fuentes: { archivo: string; texto: string }[]): string[] {
  const hallazgos: string[] = [];
  for (const f of fuentes) {
    const codigo = sinComentarios(f.texto);
    for (const v of VETADOS) {
      const m = codigo.match(v.patron);
      if (m) hallazgos.push(`${f.archivo}: "${m[0]}" (${v.motivo})`);
    }
  }
  return hallazgos;
}

function fuentesDeLaInterfaz(dir: string): { archivo: string; texto: string }[] {
  const out: { archivo: string; texto: string }[] = [];
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) {
      if (nombre !== "__fixtures__") out.push(...fuentesDeLaInterfaz(ruta));
      continue;
    }
    if (!/\.(tsx?|css)$/.test(nombre) || /\.test\.tsx?$/.test(nombre)) continue;
    out.push({ archivo: nombre, texto: readFileSync(ruta, "utf8") });
  }
  return out;
}

describe("brújula del armador: nada preparado", () => {
  test("el contrato discrimina: detecta cada texto vetado en una fuente de muestra", () => {
    const muestra = [
      { archivo: "Muestra.tsx", texto: '<h3>Sugeridas</h3><p>Para empezar</p><button>Usar este ejemplo</button>' },
      { archivo: "Otra.tsx", texto: 'const t = "Usar el texto"; // galería en comentario no cuenta\n<div className="galeria" />' },
    ];
    const h = hallazgosBrujula(muestra);
    expect(h.some((x) => x.includes("Sugeridas"))).toBe(true);
    expect(h.some((x) => x.includes("Para empezar"))).toBe(true);
    expect(h.some((x) => x.includes("Usar este ejemplo"))).toBe(true);
    expect(h.some((x) => x.includes('"Usar '))).toBe(true);
    expect(h.some((x) => x.startsWith("Otra.tsx") && x.includes("galeria"))).toBe(true);
    expect(hallazgosBrujula([{ archivo: "Limpio.tsx", texto: "// Sin sugeridas ni galería.\n<p>Piezas</p>" }])).toEqual([]);
  });

  test("la interfaz del armador no ofrece nada preparado", () => {
    const fuentes = fuentesDeLaInterfaz(DIR);
    expect(fuentes.length).toBeGreaterThan(8);
    expect(hallazgosBrujula(fuentes)).toEqual([]);
  });
});

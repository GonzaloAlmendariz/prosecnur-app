// G4 de la segunda pasada de Procesamiento (hallazgos 17, 18 y parte de 23): el inspector de la lámina se titula con el
// título de la lámina, sus rótulos de sección van en castellano normal (sin versalitas), la Composición no repite la frase
// del estándar y los desplegables de la tarjeta son el select del kit (PulsoSelect), con comillas rectas en sus mensajes.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const dir = path.dirname(fileURLToPath(import.meta.url));
const leer = (rel: string) => fs.readFileSync(path.join(dir, rel), "utf8");
const sinComentarios = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");

describe("hallazgo 17: cabecera y composición del inspector", () => {
  it("la cabecera dice el título de la lámina, no su tipo", () => {
    const src = sinComentarios(leer("InspectorLamina.tsx"));
    expect(src).toMatch(/const tituloLamina = `Lámina \$\{lamina\.posicion\}: \$\{lamina\.titulo\}`;/);
    expect(src).toMatch(/titulo=\{tituloLamina\}/);
    expect(src).not.toMatch(/titulo=\{`Lámina \$\{lamina\.posicion\}: \$\{lamina\.tipoLabel\}`\}/);
  });

  it("la Composición no repite la frase del estándar («La lámina estándar: una pregunta, un gráfico.»)", () => {
    const src = sinComentarios(leer("SeccionComposicion.tsx"));
    expect(src).not.toMatch(/ESTANDAR_LAMINAS/);
    expect(src).not.toMatch(/\{uso &&/);
  });

  it("el rótulo de sección va en castellano normal: sin mayúsculas forzadas ni espaciado de versalita", () => {
    const css = sinComentarios(leer("datosGrafico.css"));
    const regla = /\.pulso-f6-grupo-titulo\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(regla).not.toBe("");
    expect(regla).not.toMatch(/text-transform:\s*uppercase/);
    expect(regla).not.toMatch(/letter-spacing/);
    expect(regla).not.toMatch(/eyebrow/);
  });

  it.each(["inspectorLamina.css", "datosGrafico.css", "seccionComposicion.css"])("%s no fuerza mayúsculas en ningún rótulo", (hoja) => {
    expect(sinComentarios(leer(hoja))).not.toMatch(/text-transform:\s*uppercase/);
  });
});

const CON_DESPLEGABLE = [
  "DatosGrafico.tsx",
  "DependenciaLamina.tsx",
  "DependenciaTresLamina.tsx",
  "contenidoEspecial/AjusteRegistro.tsx",
  "brecha/BrechaEntreGrupos.tsx",
  "tarjetaGrafico/EnElWord.tsx",
  "../temasEquivalentes/EditorTemasEquivalentes.tsx",
];

describe("hallazgo 18: los desplegables del inspector son el select del kit", () => {
  it.each(CON_DESPLEGABLE)("%s usa PulsoSelect y ningún <select> nativo", (archivo) => {
    const src = sinComentarios(leer(archivo));
    expect(src).not.toMatch(/<select[\s/>]/);
    expect(src).toMatch(/<PulsoSelect[\s/>]/);
  });
});

const CON_MENSAJES = [
  "AgruparLista.tsx",
  "DependenciaLamina.tsx",
  "DependenciaTresLamina.tsx",
  "OrdenCategoriasGrafico.tsx",
  "contenidoEspecial/SelectorIconoSubido.tsx",
  "InspectorLamina.tsx",
  "SeccionComposicion.tsx",
  ...CON_DESPLEGABLE,
];

describe("hallazgo 23: comillas rectas en los mensajes visibles", () => {
  it.each([...new Set(CON_MENSAJES)])("%s no escribe comillas curvas ni angulares en su código", (archivo) => {
    const src = sinComentarios(leer(archivo));
    expect(src).not.toMatch(/[“”«»]/);
  });
});

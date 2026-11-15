// @vitest-environment happy-dom
// X8 (decisión de Gonzalo, 2026-11-14): en Explorar la cifra se llama "variables" en la cabecera de la pestaña y en el
// panel de la lista, con el mismo número. Monta la página con el arnés de la caracterización, sin fijar huella.
import { describe, expect } from "vitest";
import { escenario, montar, prepararGrupo } from "../../../caracterizacion/arnes";
import { RUTAS_EXPLORAR, UNA_BASE, catalogoDeReglas, limpieza, rutaCatalogo, rutasLimpieza } from "../../../caracterizacion/escenarios";

prepararGrupo("explorar-cifra-de-variables");

const RUTAS = [
  ...RUTAS_EXPLORAR,
  ...rutasLimpieza(limpieza({ auditoria: false })),
  rutaCatalogo(catalogoDeReglas({ plan: true, auditoria: true })),
];

const texto = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();

describe("Explorar, la cifra de la lista", () => {
  escenario("x8_variables-en-cabecera-y-panel", "la cabecera y el panel dicen variables con la misma cifra", async () => {
    await montar({ ...UNA_BASE, pestana: "explorar", rutas: RUTAS });
    const panel = document.querySelector(".pulso-panel-de-mesa--preguntas");
    expect(panel, "el panel de la lista está montado").not.toBeNull();
    const titulo = texto(panel?.querySelector(".pulso-panel-de-mesa-titulo"));
    const conteo = texto(panel?.querySelector(".pulso-panel-de-mesa-conteo"));
    expect(titulo).toBe("Variables");
    expect(conteo).toMatch(/^\d+$/);
    // La cabecera de la pestaña nombra la misma cifra con la misma palabra.
    const cifras = Array.from(document.querySelectorAll(".pulso-cifra-pestana"));
    const deVariables = cifras.find((c) => /variables?/.test(texto(c)));
    expect(deVariables, "la cabecera tiene una cifra de variables").toBeDefined();
    expect(texto(deVariables?.querySelector(".pulso-cifra-pestana-numero"))).toBe(conteo);
    expect(panel?.querySelector('[aria-label="Buscar variables"]')).not.toBeNull();
  });
});

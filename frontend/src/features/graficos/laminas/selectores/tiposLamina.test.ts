// Cobertura de los 37 tipos del registro (F6.2; inventario F6, fila 1: «12 de 33 tipos no insertables»):
// - `SlideType` y los mapas del editor conocen todos los tipos de `.SLIDES_META`, con los slots que el registro declara;
// - ningún tipo del selector queda sin intención y la población antigua queda fuera;
// - cada tipo tiene composición dibujable;
// - las variantes se leen y escriben donde el motor las busca.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { SlideType } from "../../../../api/graficos";
import { CATALOGO_LAMINAS } from "../../iconos/catalogoTipos.generated";
import { ComposicionLamina } from "../../iconos/ComposicionLamina";
import { composicionDe } from "../../iconos/composicion";
import { tieneDibujoEstructura } from "../../iconos/dibujosEstructura";
import { payloadPorDefecto, SLIDE_GRAF_SLOTS, SLIDE_LABELS } from "../../store";
import { isInsertableSlideType } from "../../v2/timeline/SlidePicker";
import { conVariante, defectoEfectivoDe, INTENCIONES, intencionDe, rotuloRanuras, TIPOS_FUERA_DEL_SELECTOR, USA_SIN_GRAFICO, varianteDe, VARIANTES_LAMINA, variantesDe } from "./tiposLamina";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../../..");
const nombres = CATALOGO_LAMINAS.map((s) => s.name);

/** Slots con `role = "chart"` de cada lámina en `.SLIDES_META` (graficos_metadata.R), en su orden de declaración. */
function slotsDelRegistro(): Record<string, string[]> {
  const fuente = fs.readFileSync(path.join(RAIZ, "api/R/graficos_metadata.R"), "utf8");
  const desde = fuente.indexOf(".SLIDES_META <- list(");
  const hasta = fuente.indexOf(".SLIDES_META <- lapply(");
  const bloque = fuente.slice(desde, hasta);
  const inicios = [...bloque.matchAll(/\n  (p_slide_\w+) = list\(/g)];
  return Object.fromEntries(inicios.map((m, i) => {
    const cuerpo = bloque.slice(m.index, inicios[i + 1]?.index ?? bloque.length);
    return [m[1], [...cuerpo.matchAll(/\n\s+(\w+) = list\(role = "chart"/g)].map((x) => x[1])];
  }));
}

describe("los 37 tipos del registro", () => {
  it("el registro tiene 37 tipos y el catálogo versionado los lista todos", () => {
    const registro = slotsDelRegistro();
    expect(Object.keys(registro)).toHaveLength(37);
    expect([...nombres].sort()).toEqual(Object.keys(registro).sort());
  });

  it("SlideType, nombres, slots y payload por defecto cubren exactamente los tipos del registro", () => {
    expect(Object.keys(SLIDE_LABELS).sort()).toEqual([...nombres].sort());
    expect(Object.keys(SLIDE_GRAF_SLOTS).sort()).toEqual([...nombres].sort());
    for (const t of nombres) {
      expect(isInsertableSlideType(t), t).toBe(true);
      expect(typeof payloadPorDefecto(t as SlideType), t).toBe("object");
    }
  });

  it("los slots de gráfico de cada tipo son los que el registro declara con rol de gráfico", () => {
    const registro = slotsDelRegistro();
    for (const t of nombres) {
      expect([...SLIDE_GRAF_SLOTS[t as SlideType]].sort(), t).toEqual([...registro[t]].sort());
    }
  });

  it("el payload por defecto nace con cada slot de gráfico vacío", () => {
    for (const t of nombres as SlideType[]) {
      const p = payloadPorDefecto(t);
      for (const slot of SLIDE_GRAF_SLOTS[t]) expect(p[slot], `${t}.${slot}`).toBeNull();
    }
  });

  it("ningún tipo del selector queda sin intención; los retirados no se ofrecen", () => {
    const ofrecidos = CATALOGO_LAMINAS.filter((s) => s.en_selector).map((s) => s.name as SlideType);
    expect(ofrecidos.filter((t) => intencionDe(t) === null)).toEqual([]);
    const retirados = CATALOGO_LAMINAS.filter((s) => !s.en_selector).map((s) => s.name as SlideType);
    expect([...retirados].sort()).toEqual([...TIPOS_FUERA_DEL_SELECTOR].sort());
    for (const t of retirados) expect(intencionDe(t), t).toBeNull();
  });

  it("G1 (19-12): siete tipos de lámina, nombrados por la pieza y no por el propósito", () => {
    expect(INTENCIONES.map((i) => i.label)).toEqual(["Portada", "Índice", "Ficha técnica", "Separador", "Gráficos", "Texto", "Contraportada"]);
    for (const i of INTENCIONES) expect(i.descripcion, i.id).not.toMatch(/[íi]cono|para |útil|ideal|perfil/i);
    // Las de población son repartos de varios gráficos como los demás (Gonzalo, 2026-10-14).
    for (const t of ["p_slide_3_graficos_poblacion_tira", "p_slide_3_graficos_poblacion_corona", "p_slide_5_graficos_poblacion",
      "p_slide_6_graficos_poblacion", "p_slide_3_graficos_poblacion_cifras", "p_slide_1_grafico", "p_slide_2_graficos"] as const) {
      expect(intencionDe(t), t).toBe("graficos");
    }
    // El texto absorbe objetivo, Top Two Box, redondeo y hallazgos clave.
    for (const t of ["p_slide_texto", "p_slide_objetivo_icono", "p_slide_top_two_box", "p_slide_redondeo", "p_slide_hallazgos"] as const) {
      expect(intencionDe(t), t).toBe("texto");
    }
    expect(intencionDe("p_slide_tabla_tecnica")).toBe("ficha");
    expect(intencionDe("p_slide_cierre")).toBe("contraportada");
  });

  it("cada tipo aparece en una sola intención", () => {
    const todos = INTENCIONES.flatMap((i) => i.tipos);
    expect(new Set(todos).size).toBe(todos.length);
    expect(todos.length + TIPOS_FUERA_DEL_SELECTOR.size).toBe(37);
  });

  it("cada tipo tiene composición dibujable: ranuras del estándar o dibujo de estructura", () => {
    for (const t of nombres as SlideType[]) {
      const comp = composicionDe(t, SLIDE_GRAF_SLOTS[t]);
      expect(comp.fuente !== "estructura" || tieneDibujoEstructura(t), t).toBe(true);
    }
  });

  it("rotula cuántos gráficos y cifras admite", () => {
    expect(rotuloRanuras("p_slide_1_grafico")).toBe("1 gráfico");
    expect(rotuloRanuras("p_slide_cifras_y_graficos")).toBe("2 gráficos y 3 cifras");
    expect(rotuloRanuras("p_slide_portada")).toBe("Sin gráficos");
  });

  it("R14-4: el cierre con hallazgos sale del selector y conserva la línea de lo que usa para los planes que lo tienen", () => {
    const tipo = "p_slide_cierre_hallazgos" as const;
    expect(intencionDe(tipo)).toBeNull();
    expect(TIPOS_FUERA_DEL_SELECTOR.has(tipo)).toBe(true);
    expect(USA_SIN_GRAFICO[tipo]).toBeTruthy();
  });
});

describe("variantes", () => {
  it("portada, índice y separador viven en meta; la de por defecto borra la clave", () => {
    const portada = { tipo: "p_slide_portada" as const, payload: { titulo: "Informe" } };
    expect(varianteDe(portada)).toBe("centrada");
    const banda = conVariante(portada, "banda");
    expect(banda).toEqual({ titulo: "Informe", meta: { variante: "banda" } });
    expect(varianteDe({ tipo: "p_slide_portada", payload: banda })).toBe("banda");
    expect(conVariante({ tipo: "p_slide_portada", payload: banda }, "centrada")).toEqual({ titulo: "Informe" });

    const indice = conVariante({ tipo: "p_slide_indice", payload: {} }, "facetas");
    expect(indice).toEqual({ meta: { composicion: "facetas" } });
    const sub = conVariante({ tipo: "p_slide_seccion", payload: { meta: { antetitulo: "X" } } }, "subcapitulo");
    expect(sub).toEqual({ meta: { antetitulo: "X", nivel: "subcapitulo" } });
  });

  it("el cierre la guarda en su arg `variante`, como lo declara el registro", () => {
    const cierre = { tipo: "p_slide_cierre" as const, payload: payloadPorDefecto("p_slide_cierre") };
    expect(varianteDe(cierre)).toBe("contraportada");
    expect(conVariante(cierre, "tres_columnas")).toMatchObject({ variante: "tres_columnas" });
  });

  it("un valor desconocido se lee como el de por defecto; un tipo sin variantes no las tiene", () => {
    expect(varianteDe({ tipo: "p_slide_portada", payload: { meta: { variante: "otra" } } })).toBe("centrada");
    expect(varianteDe({ tipo: "p_slide_1_grafico", payload: {} })).toBeNull();
    expect(variantesDe("p_slide_1_grafico")).toBeNull();
  });

  it("toma las etiquetas del registro cuando las declara", () => {
    const v = variantesDe("p_slide_cierre", [{ value: "contraportada", label: "Contacto al pie (65)" }]);
    expect(v?.opciones).toEqual([{ valor: "contraportada", label: "Contacto al pie (65)" }]);
  });

  it("toda variante declarada incluye la de por defecto y tiene un dibujo distinto de las demás", () => {
    for (const [tipo, v] of Object.entries(VARIANTES_LAMINA)) {
      if (!v) continue;
      expect(v.opciones.some((o) => o.valor === v.defecto), tipo).toBe(true);
      const dibujos = v.opciones.map((o) => renderToStaticMarkup(createElement(ComposicionLamina, { tipo, slots: [], variante: o.valor }))
        .replace(/data-composicion-variante="[^"]*"/, ""));
      expect(new Set(dibujos).size, tipo).toBe(v.opciones.length);
    }
  });
});

describe("E2: la composición del índice es la que exporta el motor (hecho 4)", () => {
  const conFocos = { tipo: "p_slide_indice" as const, payload: { secciones: "A\nB", iconos_focos: "target-arrow\nlightbulb" } };

  it("con iconos_focos y sin composición declarada se ve «Círculos», que es lo que sale", () => {
    expect(defectoEfectivoDe(conFocos)).toBe("circulos");
    expect(varianteDe(conFocos)).toBe("circulos");
    expect(variantesDe("p_slide_indice", undefined, defectoEfectivoDe(conFocos))?.defecto).toBe("circulos");
    expect(varianteDe({ tipo: "p_slide_indice", payload: {} })).toBe("arcos");
  });

  it("elegir «Arcos» con focos la declara; elegir la efectiva borra la clave", () => {
    // Mutante «conVariante compara con el defecto fijo del recetario»: «arcos» borraría la clave y saldría «círculos».
    const arcos = conVariante(conFocos, "arcos");
    expect(arcos.meta).toEqual({ composicion: "arcos" });
    expect(varianteDe({ tipo: "p_slide_indice", payload: arcos })).toBe("arcos");
    expect(conVariante(conFocos, "circulos").meta).toBeUndefined();
    expect(varianteDe({ tipo: "p_slide_indice", payload: conVariante(conFocos, "circulos") })).toBe("circulos");
  });

  it("«focos» declarado se muestra como tal (ruta anterior) y no como una opción del recetario", () => {
    const focos = { tipo: "p_slide_indice" as const, payload: { meta: { composicion: "focos" } } };
    expect(varianteDe(focos)).toBe("focos");
    expect(VARIANTES_LAMINA.p_slide_indice?.opciones.some((o) => o.valor === "focos")).toBe(false);
  });

  it("un defecto efectivo que no es opción del tipo se ignora", () => {
    expect(variantesDe("p_slide_portada", undefined, "inventada")?.defecto).toBe("centrada");
  });
});

describe("vocabularios separados (ADR 0139, decisión 1)", () => {
  it("el panel de láminas lista sólo tipos de lámina y no ofrece «Resumir el informe» como tipo", () => {
    const laminas = new Set(CATALOGO_LAMINAS.map((l) => l.name));
    for (const i of INTENCIONES) for (const t of i.tipos) expect(laminas.has(t), `${i.id} → ${t}`).toBe(true);
    expect(INTENCIONES.map((i) => i.label)).not.toContain("Resumir el informe");
    // El resumen de diferencias sigue en Gráficos hasta que la fase 1 lo rehaga; los hallazgos clave, en Texto.
    expect(INTENCIONES.find((i) => i.id === "graficos")?.tipos).toContain("p_slide_resumen_diferencias");
    expect(INTENCIONES.find((i) => i.id === "texto")?.tipos).toContain("p_slide_hallazgos");
  });

  it("el panel se titula «Tipo de lámina» y no mezcla «tipo de gráfico»", () => {
    const fuente = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "SelectorTipoLamina.tsx"), "utf8");
    const sinComentarios = fuente.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    expect(sinComentarios).toContain('titulo="Tipo de lámina"');
    expect(sinComentarios).not.toMatch(/¿Qué quieres contar\?|Ver por tipo de gráfico|Recomendaciones|Armar el resumen ejecutivo/);
  });
});

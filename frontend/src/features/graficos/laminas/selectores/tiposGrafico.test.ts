// Familias por forma del selector de gráfico, tarjetas por forma y encaje en ranuras (G15 del revamp de Gráficos, 19-12).
import { describe, expect, it } from "vitest";
import type { GraficadorMetadata } from "../../../../api/graficos";
import { CATALOGO_GRAFICOS } from "../../iconos/catalogoTipos.generated";
import { TIPOS_RETIRADOS_0137 } from "../../retirados";
import {
  encajeEnRanura, entradasDeFamilia, entradaTieneVersion, FAMILIAS_GRAFICO, familiaDe, familiaInicial, familiasVisibles,
  familiaVisible, formaDe, graficadorDeVersion, graficosDeFamilia, salidaDe, versionEnControl, versionDeEntrada,
  nombreEnCatalogo,
} from "./tiposGrafico";
import { VARIANTES_GRAFICO } from "../../iconos/catalogoTipos.generated";

const meta = (name: string, extra: Partial<GraficadorMetadata> = {}): GraficadorMetadata => ({
  name, titulo_humano: name, descripcion: "", icono_ui: "", args: [], args_extra: [], ...extra,
});

describe("familias", () => {
  it("toda familia del catálogo es una de las del selector", () => {
    const ids = new Set(FAMILIAS_GRAFICO.map((f) => f.id));
    expect(CATALOGO_GRAFICOS.filter((g) => !ids.has(g.familia_editor as never)).map((g) => g.name)).toEqual([]);
  });

  it("cada graficador ofrecido cae en exactamente una familia y los retirados en ninguna", () => {
    const todos = CATALOGO_GRAFICOS.map((g) => meta(g.name));
    const ofrecidos = FAMILIAS_GRAFICO.flatMap((f) => graficosDeFamilia(todos, f.id).map((g) => g.name));
    expect(new Set(ofrecidos).size).toBe(ofrecidos.length);
    expect([...ofrecidos].sort()).toEqual(CATALOGO_GRAFICOS.filter((g) => g.en_selector && !TIPOS_RETIRADOS_0137.has(g.name)).map((g) => g.name).sort());
    expect(ofrecidos).not.toContain("p_dim_foda");
  });

  it("las familias son por forma y ninguna nombra un propósito (G15); los retirados no se ofrecen", () => {
    const todos = CATALOGO_GRAFICOS.map((g) => meta(g.name));
    const porFamilia = new Map(FAMILIAS_GRAFICO.map((f) => [f.id, graficosDeFamilia(todos, f.id)]));
    for (const g of TIPOS_RETIRADOS_0137) expect([...porFamilia.values()].flat().map((m) => m.name)).not.toContain(g);
    expect(FAMILIAS_GRAFICO.map((f) => f.label)).toEqual([
      "Barras y pie", "Barras apiladas al 100 %", "Barras agrupadas, puntos, tablas y líneas", "Ranking", "Distribuciones y cifras",
      "Mapas", "Respuestas abiertas", "Síntesis", "Otros gráficos",
    ]);
    for (const f of FAMILIAS_GRAFICO) expect(f.label, f.id).not.toMatch(/comparar|escalas|números/i);
    const visibles = familiasVisibles(porFamilia, true);
    expect(visibles.map((f) => f.id)).toEqual(FAMILIAS_GRAFICO.map((f) => f.id));
    expect(porFamilia.get("comparadas")?.map((g) => g.name)).toContain("p_heatmap_cruce");
    // La cobertura del operativo pasa a Monitoreo (frente de mapas, 19-12).
    expect(porFamilia.get("mapa")?.map((g) => g.name)).not.toContain("p_mapa_cobertura_territorial");
    expect(familiasVisibles(new Map(), false)).toHaveLength(FAMILIAS_GRAFICO.length);
    expect(familiaVisible("mapa", visibles.filter((f) => f.id !== "mapa"))).toBe(visibles[0].id);
    expect(familiaVisible("comparadas", visibles)).toBe("comparadas");
  });

  it("un graficador fuera del catálogo toma la familia de su categoría", () => {
    expect(familiaDe(meta("p_nuevo", { categoria: "territory" }))).toBe("mapa");
    expect(familiaDe(meta("p_nuevo"))).toBe("barras");
  });

  it("la salida sale del catálogo", () => {
    expect(salidaDe("p_puntos_comparativos")).toBe("nativa");   // G11: ya sale como el ranking con puntos
    expect(salidaDe("p_tabla")).toBe("nativa");   // G11: la tabla del diseño (láminas 197/225)
    expect(salidaDe("p_nube_palabras")).toBe("nativa");   // G11: con su ranking de palabras (lámina 101)
    expect(salidaDe("p_barras_categoricas")).toBe("nativa");
  });

  it("abre en la familia del gráfico actual o, en una ranura de cifra, en Distribuciones y cifras", () => {
    expect(familiaInicial(meta("p_barras_apiladas"), "grafico")).toBe("barras_100");
    expect(familiaInicial(null, "cifra_centro")).toBe("distribuciones");
    expect(familiaInicial(null, "derecha")).toBe("barras");
  });
});

describe("encajeEnRanura", () => {
  it("una ranura de cifra recibe sólo cifras; una cifra en ranura de gráfico avisa la ruta anterior", () => {
    expect(encajeEnRanura("p_pie", "cifra_izquierda").cabe).toBe(false);
    expect(encajeEnRanura("p_cifra", "cifra_izquierda")).toEqual({ cabe: true, nota: null });
    expect(encajeEnRanura("p_cifra", "grafico")).toMatchObject({ cabe: true, nota: expect.stringMatching(/como imagen/) });
    expect(encajeEnRanura("p_pie", "izquierda")).toEqual({ cabe: true, nota: null });
  });
});

describe("tarjetas del catálogo: una por forma, con sus versiones (G15; las variantes del ADR 0139 van detrás de su graficador)", () => {
  const todos = CATALOGO_GRAFICOS.map((g) => meta(g.name, { descripcion: `desc ${g.name}` }));
  const ofrecidos = FAMILIAS_GRAFICO.flatMap((f) => entradasDeFamilia(todos, f.id));

  it("ninguna variante ni graficador con forma es tarjeta aparte; ningún id se repite", () => {
    const ids = ofrecidos.map((e) => e.id);
    for (const v of VARIANTES_GRAFICO) expect(ids).not.toContain(v.id);
    for (const g of ["p_lollipop", "p_dicotomica", "p_donut", "p_dumbbell"]) expect(ids, g).not.toContain(g);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("todo graficador que se ofrece está en una tarjeta, una sola vez", () => {
    const enTarjetas = ofrecidos.flatMap((e) => e.graficadores);
    expect(new Set(enTarjetas).size).toBe(enTarjetas.length);
    const esperados = FAMILIAS_GRAFICO.flatMap((f) => graficosDeFamilia(todos, f.id).map((g) => g.name));
    expect([...enTarjetas].sort()).toEqual([...esperados].sort());
  });

  it("contrato del catálogo: toda variante es una versión de la tarjeta de su graficador, en la familia de su graficador", () => {
    for (const v of VARIANTES_GRAFICO) {
      const tarjeta = ofrecidos.find((e) => e.graficadores.includes(v.graficador));
      expect(tarjeta, v.id).toBeDefined();
      expect(tarjeta?.versiones.map((x) => x.id), v.id).toContain(v.id);
      expect(entradasDeFamilia(todos, v.familia).some((e) => e.graficadores.includes(v.graficador)), v.id).toBe(true);
      expect(graficadorDeVersion(tarjeta!, v.id)).toBe(v.graficador);
    }
  });

  it("la forma «Barras» ofrece Barras, Dicotómica y Opciones por tipo (la lista ordenada se elige en sus ajustes); «Puntos» trae la brecha con sus variantes detrás", () => {
    const barras = ofrecidos.find((e) => e.id === "barras");
    expect(barras?.versiones.map((v) => v.graficador)).toEqual(["p_barras_categoricas", "p_dicotomica", "p_opciones_tipo"]);
    expect(barras?.graficadores).toContain("p_lollipop");   // una lámina guardada con ella sigue siendo de esta tarjeta
    expect(barras?.nombre).toBe("Barras");
    expect(barras?.descripcion).toBe(formaDe("p_lollipop")?.descripcion);
    const puntos = ofrecidos.find((e) => e.id === "puntos");
    expect(puntos?.versiones.map((v) => v.id)).toEqual(["p_puntos_comparativos", "p_dumbbell", "p_dumbbell:contraste", "p_dumbbell:aperturas"]);
    // Una forma con un solo graficador sin variantes no lleva control.
    expect(ofrecidos.find((e) => e.id === "lugar")?.versiones).toEqual([]);
  });

  it("la versión que se muestra: la elegida si es de la tarjeta; si no, la actual de la ranura; si no, la primera", () => {
    const barras = ofrecidos.find((e) => e.id === "barras")!;
    expect(entradaTieneVersion(barras, "p_lollipop")).toBe(true);
    expect(entradaTieneVersion(barras, "p_pie")).toBe(false);
    expect(versionDeEntrada(barras, "p_dicotomica", "p_lollipop")).toBe("p_dicotomica");
    expect(versionDeEntrada(barras, "p_pie", "p_lollipop")).toBe("p_lollipop");
    expect(versionDeEntrada(barras, null, null)).toBe("p_barras_categoricas");
    expect(versionEnControl(barras, "p_lollipop")).toBe("p_barras_categoricas");
    expect(versionEnControl(barras, "p_dicotomica")).toBe("p_dicotomica");
  });

  it("sin su graficador en el registro, la versión no se ofrece; sin ninguno, la tarjeta tampoco", () => {
    const sinDumbbell = todos.filter((g) => g.name !== "p_dumbbell");
    const puntos = entradasDeFamilia(sinDumbbell, "comparadas").find((e) => e.id === "puntos");
    expect(puntos?.versiones).toEqual([]);
    expect(puntos?.graficadores).toEqual(["p_puntos_comparativos"]);
    const sinTorta = todos.filter((g) => g.name !== "p_pie" && g.name !== "p_donut");
    expect(entradasDeFamilia(sinTorta, "barras").map((e) => e.id)).not.toContain("torta");
  });

  it("la ranura de cifra dice en una línea por qué un gráfico no va", () => {
    expect(encajeEnRanura("p_pie", "cifra_izquierda").corto).toBe("Esta ranura recibe solo cifras");
  });

  it("el nombre en el catálogo: la forma, y la versión entre paréntesis cuando hay varias", () => {
    expect(nombreEnCatalogo("p_barras_divergentes")).toBe("Barras apiladas al 100 % (Divergente)");
    expect(nombreEnCatalogo("p_cobertura")).toBe("Cobertura de la muestra");
    expect(nombreEnCatalogo("p_barras_categoricas")).toBe("Barras");
    expect(nombreEnCatalogo("p_lollipop")).toBe("Barras");   // una forma de dibujo, no otro tipo
    expect(nombreEnCatalogo("p_no_existe")).toBeNull();
  });
});

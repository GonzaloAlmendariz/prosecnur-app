// El formato del informe como datos: Pulso y ACNUR salen del maestro de su plantilla y de sus presets; un formato
// guardado a partir de ACNUR conserva el maestro de ACNUR; lo que los presets declaran pisa la tabla.
import { describe, expect, it } from "vitest";
import type { PptStyleProfileMeta } from "../../../api/graficos";
import {
  MAESTROS,
  aparienciaDeFormato,
  aparienciaDePerfil,
  coloresDeTarjeta,
  difiereDePulso,
  esOscuro,
  formatoPulso,
  formatoVigente,
  graficoDeTipo,
  porcentaje,
  rasgosDeFormato,
  textoBase,
} from "./modeloFormato";

const ACNUR: PptStyleProfileMeta & { template_id: string } = {
  name: "acnur_kobo_cruncher_plus",
  titulo_humano: "ACNUR institucional",
  descripcion: "",
  icono_ui: "",
  template_id: "acnur_16_9",
  preview_colors: ["#0072BC", "#18375F"],
  presets: {
    base: { font_family: "Arial", color_titulo_slide: "#1A1A1A", bold_titulo_slide: false, mayusculas_titulo_portada: true, color_subtitulo_portada: "#FAEB00" },
    barras_agrupadas: { decimales: 1, marcas_eje: true, color_texto_barras_fuera: "#18375F", colores_series: { Porcentaje: "#0072BC" } },
    pie: { tipo_pie: "donut" },
  },
  paletas: { yesno: { "Sí": "#0072BC", No: "#CBCBCB" } },
  scope_rules: { global: { profile_id: "acnur_kobo_cruncher_plus", template_id: "acnur_16_9" } },
};

describe("formato Pulso", () => {
  const f = formatoPulso();

  it("sale del maestro de Pulso: fondo gris, título coral en negrita con barra marina y logo arriba a la derecha", () => {
    expect(f).toMatchObject({ id: "pulso", nombre: "Pulso", plantilla: "generic_16_9", letra: "Arial" });
    expect(f.lamina).toMatchObject({
      fondo: "#f2f2f2",
      titulo: { color: "#ca5651", negrita: true, barra: "#081f5c" },
      logoCasa: "arriba-der",
      pieLinea: false,
      pagina: true,
      base: { modelo: "corto", lugar: "abajo-izq" },
    });
    expect(f.graf).toMatchObject({ pista: true, guias: false, decimales: 0, categoricas: "barras", torta: "torta" });
  });

  it("escribe la base y las cifras como el PPT de Pulso", () => {
    expect(textoBase(f, "617")).toBe("Base: 617");
    expect(porcentaje(48.8, f)).toBe("49%");
    expect(rasgosDeFormato(f, "617", "p_barras_agrupadas").map((r) => r.texto)).toEqual(["Barras horizontales", "Sin decimales", "Base: 617", "Barra de fondo"]);
    // Sin la n de la lámina no se inventa un número: el rasgo dice dónde va la base.
    expect(rasgosDeFormato(f)[1].texto).toBe("Base abajo a la izquierda");
  });

  it("no difiere de sí mismo en ningún gráfico", () => {
    for (const g of ["barras", "categoricas", "torta", "escala", "sino", "ranking"] as const) expect(difiereDePulso(f, g)).toBe(false);
  });
});

describe("formato ACNUR", () => {
  const f = aparienciaDePerfil(ACNUR, "app");

  it("se nombra corto y toma el maestro de ACNUR: fondo blanco, pie con línea, logos al pie y base sobre el pie", () => {
    expect(f).toMatchObject({ id: "acnur_kobo_cruncher_plus", nombre: "ACNUR", plantilla: "acnur_16_9" });
    expect(f.lamina).toMatchObject({
      fondo: "#ffffff",
      titulo: { color: "#1a1a1a", negrita: false, barra: null },
      logoCasa: "pie-izq",
      logoCliente: { logo: "unhcr", lugar: "pie-der" },
      pieLinea: true,
      pagina: false,
      base: { modelo: "muestra", lugar: "pie-der" },
    });
    expect(f.portada).toMatchObject({ fondo: "#0072bc", titulo: "#ffffff", mayus: true, acento: "#faeb00", logos: "pie" });
    expect(f.seccion).toMatchObject({ estilo: "barra", color: "#0072bc", bandaPie: true });
  });

  it("lee de los presets los decimales, las guías, la dona y los colores", () => {
    expect(f.graf).toMatchObject({ principal: "#0072bc", cifras: "#18375f", decimales: 1, guias: true, pista: false, torta: "dona", sino: ["#0072bc", "#cbcbcb"] });
    expect(porcentaje(4, f)).toBe("4.0%");
    expect(textoBase(f, "617")).toBe("617 respuestas de la muestra total (100%)");
    expect(rasgosDeFormato(f, "617", "p_barras_categoricas").map((r) => r.texto)).toEqual(["Columnas", "Un decimal", "617 respuestas de la muestra total (100%)"]);
    expect(rasgosDeFormato(f, null)[1].texto).toBe("Base sobre el pie, a la derecha");
  });

  it("dibuja distinto que Pulso los gráficos que lee", () => {
    expect(difiereDePulso(f, "torta")).toBe(true);
    expect(difiereDePulso(f, "categoricas")).toBe(true);
    expect(difiereDePulso(f, "ranking")).toBe(true);   // H7: el ranking lleva el sello del formato
  });

  it("es el vigente cuando el plan lo tiene aplicado, aunque el plan aún no traiga sus presets", () => {
    const v = formatoVigente({ scopeRules: { global: { profile_id: "acnur_kobo_cruncher_plus" } }, presets: {}, paletas: {} }, [ACNUR], []);
    expect(v).toMatchObject({ nombre: "ACNUR", plantilla: "acnur_16_9", origen: "app" });
    expect(v.lamina.titulo.color).toBe("#1a1a1a");
    // Sin el perfil cargado todavía, el id basta para el maestro y el nombre.
    expect(formatoVigente({ scopeRules: { global: { profile_id: "acnur_kobo_cruncher_plus" } }, presets: {}, paletas: {} }, [], []))
      .toMatchObject({ nombre: "ACNUR", plantilla: "acnur_16_9" });
  });
});

describe("formato guardado", () => {
  it("uno guardado a partir de ACNUR conserva el maestro de ACNUR y se nombra como lo guardó el analista", () => {
    const copia: PptStyleProfileMeta = {
      ...ACNUR, name: "lv-1", titulo_humano: "ACNUR Perú",
      scope_rules: { global: { profile_id: "lv-1", template_id: "acnur_16_9" } },
    };
    const f = aparienciaDePerfil(copia, "propio");
    expect(f).toMatchObject({ id: "lv-1", nombre: "ACNUR Perú", origen: "propio", plantilla: "acnur_16_9" });
    expect(f.portada.fondo).toBe("#0072bc");
    const v = formatoVigente({ scopeRules: { global: { profile_id: "lv-1" } }, presets: copia.presets, paletas: {} }, [ACNUR], [copia]);
    expect(v).toMatchObject({ nombre: "ACNUR Perú", origen: "propio", plantilla: "acnur_16_9" });
  });

  it("uno sin plantilla declarada usa el maestro de Pulso; uno que ya no está en la biblioteca no se hace pasar por Pulso", () => {
    const { template_id: _sinPlantilla, ...sinPlantilla } = ACNUR;
    void _sinPlantilla;
    const propio: PptStyleProfileMeta = { ...sinPlantilla, name: "lv-2", titulo_humano: "Cliente", presets: {}, paletas: {}, preview_colors: [], scope_rules: { global: { profile_id: "lv-2" } } };
    expect(aparienciaDePerfil(propio, "propio")).toMatchObject({ plantilla: "generic_16_9", nombre: "Cliente" });
    expect(formatoVigente({ scopeRules: { global: { profile_id: "lv-9" } }, presets: {}, paletas: {} }, [], []).nombre).toBe("guardado");
  });
});

describe("los presets pisan la tabla", () => {
  it("título, portada, sección, letra, cifras y referencia de la barra", () => {
    const f = aparienciaDeFormato({
      id: "x", origen: "propio", plantilla: "generic_16_9",
      presets: {
        base: {
          color_titulo_slide: "#112233", bold_titulo_slide: false, mayusculas_titulo_slide: true, font_family: "Georgia",
          color_titulo_portada: "#445566", color_subtitulo_portada: "#778899", color_titulo_seccion: "#aabbcc",
        },
        barras_agrupadas: { decimales: 2, referencia_barra: "eje", marcas_eje: true },
        pie: { tipo_pie: "donut", colores_categorias: ["#010101", "#020202", "#030303"] },
      },
      paletas: { likert: { a: "#100000", b: "#200000", c: "#300000" }, yesno: { Si: "#0a0a0a", No: "#0b0b0b" } },
    });
    expect(f.lamina.titulo).toEqual({ color: "#112233", negrita: false, mayus: true, barra: MAESTROS.generic_16_9.lamina.titulo.barra });
    expect(f.portada).toMatchObject({ titulo: "#445566", acento: "#778899" });
    expect(f.seccion.color).toBe("#aabbcc");
    expect(f.letra).toBe("Georgia");
    expect(f.graf).toMatchObject({ decimales: 1, pista: false, guias: true, torta: "dona", categorias: ["#010101", "#020202", "#030303"], escala: ["#100000", "#200000", "#300000"], sino: ["#0a0a0a", "#0b0b0b"], control: "#0b0b0b" });
    // Lo que no es preset sigue siendo del maestro.
    expect(f.lamina).toMatchObject({ fondo: "#f2f2f2", logoCasa: "arriba-der", base: { modelo: "corto", lugar: "abajo-izq" } });
  });

  it("un color que no es hexadecimal no pisa la tabla", () => {
    const f = aparienciaDeFormato({ id: "x", origen: "app", presets: { base: { color_titulo_slide: "var(--x)" } } });
    expect(f.lamina.titulo.color).toBe("#ca5651");
  });
});

describe("auxiliares", () => {
  it("colores de la tarjeta sin repetir", () => {
    expect(new Set(coloresDeTarjeta(formatoPulso())).size).toBe(coloresDeTarjeta(formatoPulso()).length);
  });

  it("tipos que la maqueta sabe dibujar", () => {
    expect(graficoDeTipo("p_donut")).toEqual({ grafico: "torta", dona: true });
    expect(graficoDeTipo("p_barras_apiladas")).toEqual({ grafico: "escala" });
    expect(graficoDeTipo("p_lollipop")).toEqual({ grafico: "ranking" });   // H7
    expect(graficoDeTipo("p_radar")).toBeNull();
  });

  it("fondo oscuro", () => {
    expect(esOscuro("#0072bc")).toBe(true);
    expect(esOscuro("#f2f2f2")).toBe(false);
  });
});

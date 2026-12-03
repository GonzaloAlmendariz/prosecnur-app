import { describe, expect, it } from "vitest";
import type { PresetMetadata } from "../../../api/graficos";
import {
  filasCalculos,
  notaRedondeo,
  presetsDelFormatoAplicado,
  procedenciaArg,
  sinCalculos,
  textoBase,
  volverAlFormato,
  type MapaPresets,
} from "./modeloEstiloInforme";

// Ítem 10 del checklist de Gráficos ACNUR: con un formato aplicado (ACNUR), lo que el formato trae no lleva el sello
// "Propio". Sólo lo lleva lo que el proyecto cambió después. Cada caso nombra el mutante que mata.

const BASE: PresetMetadata = {
  name: "base",
  titulo_humano: "Base",
  descripcion: "",
  icono_ui: "Layers",
  args: [
    { name: "formato", label: "Formato", tipo_input: "string", grupo: "textos", default: "Base: %s" },
    { name: "sufijo_auto", label: "Sufijo", tipo_input: "string", grupo: "textos" },
    { name: "nota_redondeo", label: "Nota", tipo_input: "bool", grupo: "valores", default: false },
  ],
};

const APILADAS: PresetMetadata = {
  name: "barras_apiladas",
  titulo_humano: "Barras apiladas",
  descripcion: "",
  icono_ui: "BarChart",
  args: [
    {
      name: "metodo_redondeo", label: "Método", tipo_input: "choice", grupo: "valores", default: "estandar",
      choices: [{ value: "estandar", label: "Estándar" }, { value: "reparto", label: "Reparto" }],
    },
    { name: "decimales", label: "Decimales", tipo_input: "number", grupo: "valores", default: 0 },
  ],
  calculos: { familia_porcentaje: true, admite_metodo: true, campo_decimales: "decimales" },
} as PresetMetadata;

/** Lo que el formato ACNUR funde en el plan al aplicarse. */
const FORMATO: MapaPresets = {
  base: { formato: "%s respuestas de la muestra total (100%%)", nota_redondeo: true },
  barras_apiladas: { decimales: 1 },
};
const DEFAULTS: MapaPresets = { base: { formato: "Base: %s", nota_redondeo: false } };

describe(`sello "Propio" con un formato aplicado`, () => {
  it(`lo que trae el formato no es "Propio" (mutante: comparar sólo contra el default de la app)`, () => {
    const plan: MapaPresets = structuredClone(FORMATO);
    expect(procedenciaArg(plan, "base", "formato", "Base: %s", FORMATO)).toBe("recetario");
    expect(textoBase(plan, DEFAULTS, BASE, FORMATO).modificado).toBe(false);
    expect(notaRedondeo(plan, DEFAULTS, BASE, FORMATO).procedencia).toBe("recetario");
    expect(filasCalculos([APILADAS], plan, {}, FORMATO)[0].procedencia).toBe("recetario");
  });

  it(`sin el formato como referencia, el mismo plan sí se marca "Propio" (el caso que el arreglo corrige)`, () => {
    const plan: MapaPresets = structuredClone(FORMATO);
    expect(textoBase(plan, DEFAULTS, BASE).modificado).toBe(true);
    expect(filasCalculos([APILADAS], plan, {})[0].procedencia).toBe("propio");
  });

  it(`un cambio posterior del proyecto sí es "Propio" (mutante: el formato apaga el sello siempre)`, () => {
    const plan: MapaPresets = { ...structuredClone(FORMATO), base: { ...FORMATO.base, formato: "n = %s" } };
    expect(procedenciaArg(plan, "base", "formato", "Base: %s", FORMATO)).toBe("propio");
    // Volver al default de la app con ACNUR aplicado también es un cambio del proyecto: se borró la clave del formato.
    const sinClave: MapaPresets = { base: { nota_redondeo: true }, barras_apiladas: { decimales: 1 } };
    expect(procedenciaArg(sinClave, "base", "formato", "Base: %s", FORMATO)).toBe("propio");
  });

  it(`un arg que el formato no fija compara contra el default (mutante: todo lo ajeno al formato es "Propio")`, () => {
    expect(procedenciaArg({ ...FORMATO }, "base", "sufijo_auto", undefined, FORMATO)).toBe("recetario");
    expect(procedenciaArg({ base: { sufijo_auto: "docentes" } }, "base", "sufijo_auto", undefined, FORMATO)).toBe("propio");
  });

  it(`"Volver" repone el valor del formato, no el de la app (mutante: borrar la clave)`, () => {
    const plan: MapaPresets = { base: { formato: "n = %s", sufijo_auto: "casos", nota_redondeo: true } };
    expect(volverAlFormato(plan, "base", ["formato", "sufijo_auto"], FORMATO)).toEqual({
      base: { formato: FORMATO.base.formato, nota_redondeo: true },
    });
    const [fila] = filasCalculos([APILADAS], { barras_apiladas: { decimales: 2, metodo_redondeo: "reparto" } }, {}, FORMATO);
    expect(sinCalculos({ barras_apiladas: { decimales: 2, metodo_redondeo: "reparto" } }, fila, FORMATO)).toEqual({
      barras_apiladas: { decimales: 1 },
    });
    // Sin formato, "Volver" sigue borrando las claves.
    expect(volverAlFormato(plan, "base", ["formato", "sufijo_auto"])).toEqual({ base: { nota_redondeo: true } });
  });

  it("el formato aplicado se busca por su `profile_id` entre predefinidos y guardados", () => {
    const formatos = [
      { scope_rules: { global: { profile_id: "otro" } }, presets: { base: { formato: "x %s" } } },
      { scope_rules: { global: { profile_id: "acnur_kobo_cruncher_plus" } }, presets: FORMATO },
    ];
    expect(presetsDelFormatoAplicado("acnur_kobo_cruncher_plus", formatos)).toBe(FORMATO);
    expect(presetsDelFormatoAplicado(null, formatos)).toBeUndefined();
    expect(presetsDelFormatoAplicado("borrado", formatos)).toBeUndefined();
  });
});

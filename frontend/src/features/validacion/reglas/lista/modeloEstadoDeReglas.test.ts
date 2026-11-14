// Segunda pasada de Procesamiento, V-09: el estado de las reglas en la mesa.
import { describe, expect, it } from "vitest";
import { cifrasDeReglas, columnaDeFamilias, normalizarCatalogoCompleto } from "./modeloCatalogo";
import {
  cifrasConEstado,
  esperaLaPrimeraAuditoria,
  familiasConFiltro,
  filtrarReglas,
  filtroVigente,
  opcionesDeFiltro,
  avisoPorAuditar,
  tituloCorto,
  vacioDeLaFamilia,
} from "./modeloEstadoDeReglas";

const pregunta = { pregunta: "edad", etiqueta: "Edad", tipo: "numerica" };

function regla(id: string, cambios: Record<string, unknown> = {}) {
  return {
    id, id_motor: id, origen: "formulario", familia: "obligatoria", nombre: `Respuesta obligatoria en "Edad"`,
    frase: [pregunta, { texto: " es obligatoria." }], clase: "inconsistencia", activa: true,
    estado_evaluacion: "evaluada", tratamiento_previsto: {}, ...cambios,
  };
}

function catalogo(reglas: Array<Record<string, unknown>>, auditadaEn: string | null) {
  return normalizarCatalogoCompleto({
    ok: true, plan_construido: true, auditada_en: auditadaEn,
    n_total: reglas.length, n_activas: reglas.length,
    n_sin_evaluar: reglas.filter((r) => r.estado_evaluacion === "sin_evaluar").length,
    por_origen: { formulario: reglas.length, operativo: 0, propia: 0 },
    familias: [
      { origen: "formulario", familia: "obligatoria", nombre: "Obligatorias", n: reglas.filter((r) => r.familia === "obligatoria").length },
      { origen: "formulario", familia: "salto", nombre: "Saltos", n: reglas.filter((r) => r.familia === "salto").length },
    ],
    reglas,
    avisos: [],
  });
}

const SIN_AUDITORIA = { estado_evaluacion: "sin_evaluar", causa_codigo: "sin_auditoria", causa: "Aún no se auditó" };

describe("antes de la primera auditoría", () => {
  const c = catalogo([regla("a", SIN_AUDITORIA), regla("b", { ...SIN_AUDITORIA, familia: "salto" })], null);

  it("una regla que espera la auditoría no cuenta como sin evaluar", () => {
    expect(esperaLaPrimeraAuditoria(c.reglas[0])).toBe(true);
    expect(opcionesDeFiltro(c)).toBeNull();
    expect(filtroVigente(c, "sin-evaluar", "sin-evaluar")).toBe("todas");
  });

  it("Sin evaluar no es una familia ni lleva el punto de aviso", () => {
    const grupos = familiasConFiltro(columnaDeFamilias(c, 0), c, "todas");
    const entradas = grupos.flatMap((g) => g.entradas);
    expect(entradas.map((e) => e.clave)).not.toContain("sin-evaluar");
    expect(entradas.find((e) => e.clave === "obligatoria")?.aviso).toBeUndefined();
  });

  it("la cabecera no repite sin evaluar", () => {
    expect(cifrasConEstado(cifrasDeReglas(c), c).map((x) => x.clave)).toEqual(["reglas-activas"]);
  });
});

describe("después de auditar", () => {
  const c = catalogo([
    regla("conCasos", { ultima_auditoria: { n_casos: 4, n_base: 10 } }),
    regla("sinCasos", { ultima_auditoria: { n_casos: 0, n_base: 10 } }),
    regla("rota", { familia: "salto", estado_evaluacion: "sin_evaluar", causa_codigo: "expresion_no_leida", causa: "Expresión que no se pudo leer" }),
  ], "2026-11-10T10:00:00Z");

  it("el filtro de estado cuenta cada estado", () => {
    expect(opcionesDeFiltro(c)).toEqual([
      { valor: "todas", rotulo: "Todas", n: 3 },
      { valor: "sin-evaluar", rotulo: "Sin evaluar", n: 1 },
      { valor: "con-casos", rotulo: "Con casos", n: 1 },
    ]);
    expect(filtrarReglas(c.reglas, "con-casos").map((r) => r.id)).toEqual(["conCasos"]);
    expect(filtrarReglas(c.reglas, "sin-evaluar").map((r) => r.id)).toEqual(["rota"]);
  });

  it("el enlace guardado con familia=sin-evaluar abre el filtro", () => {
    expect(filtroVigente(c, null, "sin-evaluar")).toBe("sin-evaluar");
    expect(filtroVigente(c, "todas", "sin-evaluar")).toBe("todas");
  });

  it("con filtro, cada familia cuenta lo que deja ver y marca la que tiene reglas sin evaluar", () => {
    const grupos = familiasConFiltro(columnaDeFamilias(c, 0), c, "con-casos");
    const formulario = grupos.find((g) => g.id === "formulario");
    expect(formulario?.entradas.map((e) => [e.clave, e.n])).toEqual([["obligatoria", 1], ["salto", 0]]);
    expect(formulario?.n).toBe(1);
    expect(formulario?.entradas.find((e) => e.clave === "salto")?.aviso).toBe(true);
  });
});

describe("título corto", () => {
  const conPregunta = { origen: "formulario" as const, frase: [{ tipo: "pregunta" as const, codigo: "edad", etiqueta: "Edad", tipoPregunta: "numerica" as const }] };
  it.each([
    ["obligatoria", `Respuesta obligatoria en "Si está de acuerdo, confirmar"`, "Obligatoria"],
    ["salto", `Salto de "Distrito": vacía cuando le correspondía`, "Vacía cuando le correspondía"],
    ["salto", `Sección "Módulo 2": respondida cuando no le correspondía`, "Sección respondida cuando no le correspondía"],
    ["restriccion", `"Edad" entre 18 y 99`, "Entre 18 y 99"],
    ["restriccion", `"Edad" mayor o igual a 18`, "Mayor o igual a 18"],
    ["filtro_opciones", `Filtro de opciones de "Provincia"`, "Filtro de opciones"],
    ["calculo", `Valor calculado de "Total"`, "Valor calculado"],
    ["grupo_repetido", `Registros repetidos en "Hogar"`, `Registros repetidos en "Hogar"`],
  ])("%s: %s", (familia, nombre, esperado) => {
    expect(tituloCorto({ ...conPregunta, familia, nombre })).toBe(esperado);
  });

  it("sin la pregunta en la frase, o en una regla propia, el nombre se queda entero", () => {
    expect(tituloCorto({ origen: "formulario", familia: "obligatoria", nombre: `Respuesta obligatoria en "Edad"`, frase: [] })).toBe(`Respuesta obligatoria en "Edad"`);
    expect(tituloCorto({ ...conPregunta, origen: "propia", familia: "rango_num", nombre: "Edad entre 16 y 25" })).toBe("Edad entre 16 y 25");
  });
});

// X5, H8: "N reglas nuevas sin auditar" y Ver cuentan lo mismo.
describe("reglas por auditar", () => {
  const c = catalogo([
    regla("vieja", { ultima_auditoria: { n_casos: 2, n_base: 10 } }),
    regla("calculo", { familia: "salto", estado_evaluacion: "sin_evaluar", causa_codigo: "valor_calculado", causa: "Valor calculado" }),
    regla("nueva1", { origen: "propia", familia: "rango_num", estado_evaluacion: "sin_evaluar", causa_codigo: "sin_auditar" }),
    regla("nueva2", { origen: "propia", familia: "rango_num", estado_evaluacion: "sin_evaluar", causa_codigo: "sin_auditar" }),
  ], "2026-11-10T10:00:00Z");

  it("el aviso y el filtro que abre Ver cuentan las mismas reglas", () => {
    const aviso = avisoPorAuditar(c);
    const opcion = opcionesDeFiltro(c)?.find((o) => o.valor === "por-auditar");
    expect(aviso?.n).toBe(2);
    expect(opcion).toEqual({ valor: "por-auditar", rotulo: "Por auditar", n: 2 });
    expect(filtrarReglas(c.reglas, "por-auditar").map((r) => r.id)).toEqual(["nueva1", "nueva2"]);
    // "Sin evaluar" sigue contando también la que no se evalúa por su causa.
    expect(filtrarReglas(c.reglas, "sin-evaluar").map((r) => r.id)).toEqual(["calculo", "nueva1", "nueva2"]);
  });

  it("sin reglas por auditar no se ofrece el filtro y el elegido vuelve a Todas", () => {
    const auditado = catalogo([regla("vieja", { ultima_auditoria: { n_casos: 2, n_base: 10 } })], "2026-11-10T10:00:00Z");
    expect(opcionesDeFiltro(auditado)?.map((o) => o.valor)).toEqual(["todas", "sin-evaluar", "con-casos"]);
    expect(filtroVigente(auditado, "por-auditar", null)).toBe("todas");
  });
});

// X5, H7: el vacío de una familia distingue el filtro de la familia vacía.
describe("vacío de la familia", () => {
  it("con reglas ocultas por el filtro lo dice; sin reglas, es una familia vacía", () => {
    expect(vacioDeLaFamilia(1, 0, "sin-evaluar")).toEqual({ tipo: "filtro", ocultas: 1, filtro: "sin-evaluar", rotulo: "Sin evaluar" });
    expect(vacioDeLaFamilia(0, 0, "sin-evaluar")).toEqual({ tipo: "vacia" });
    expect(vacioDeLaFamilia(0, 0, "todas")).toEqual({ tipo: "vacia" });
    expect(vacioDeLaFamilia(3, 2, "con-casos")).toBeNull();
  });
});

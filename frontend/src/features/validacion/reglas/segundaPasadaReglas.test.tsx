// @vitest-environment happy-dom
/**
 * Segunda pasada de Procesamiento, paquete P6 (V-09 y V-11): la mesa de Reglas
 * antes y después de la primera auditoría y el panel de una regla nueva.
 *
 * Monta la página entera con el arnés de la caracterización; no fija huellas
 * (lo que se mide va en cada `expect`).
 */
import { describe, expect, it } from "vitest";
import { asentar, direccionActual, escribir, hay, montar, pedidosHechos, prepararGrupo, pulsar, type Ruta } from "../caracterizacion/arnes";
import { REGLAS_PROPIAS, UNA_BASE, estadoInstrumento, limpieza, rutasLimpieza, rutasReglasPropias } from "../caracterizacion/escenarios";

prepararGrupo("segundaPasadaReglas");

const SIN_AUDITORIA = { estado_evaluacion: "sin_evaluar", causa_codigo: "sin_auditoria", causa: "Aún no se auditó" };

function regla(id: string, etiqueta: string, cambios: Record<string, unknown> = {}) {
  return {
    id,
    id_motor: id,
    origen: "formulario",
    familia: "obligatoria",
    nombre: `Respuesta obligatoria en "${etiqueta}"`,
    frase: [{ pregunta: id.toLowerCase(), etiqueta, tipo: "numerica" }, { texto: " es obligatoria." }],
    clase: "inconsistencia",
    activa: true,
    se_puede_desactivar: true,
    tratamiento_previsto: {},
    estado_evaluacion: "evaluada",
    ...cambios,
  };
}

function catalogo(reglas: Array<Record<string, unknown>>, auditadaEn: string | null) {
  const de = (familia: string) => reglas.filter((r) => r.familia === familia).length;
  return {
    ok: true, base_nombre: "default", variable: null, plan_construido: true, auditada_en: auditadaEn,
    n_total: reglas.length, n_activas: reglas.length,
    n_sin_evaluar: reglas.filter((r) => r.estado_evaluacion === "sin_evaluar").length,
    por_origen: { formulario: reglas.length, operativo: 0, propia: 0 },
    familias: [
      { origen: "formulario", familia: "obligatoria", nombre: "Obligatorias", n: de("obligatoria") },
      { origen: "formulario", familia: "salto", nombre: "Saltos", n: de("salto") },
    ],
    reglas,
    avisos: [],
  };
}

const ANTES = catalogo([
  regla("EDAD", "Edad", SIN_AUDITORIA),
  regla("SEXO", "Sexo", SIN_AUDITORIA),
  regla("DIST", "Distrito", { ...SIN_AUDITORIA, familia: "salto", nombre: `Salto de "Distrito": vacía cuando le correspondía` }),
], null);

const DESPUES = catalogo([
  regla("EDAD", "Edad", { ultima_auditoria: { n_casos: 4, n_base: 120 } }),
  regla("SEXO", "Sexo", { ultima_auditoria: { n_casos: 0, n_base: 120 } }),
  regla("DIST", "Distrito", {
    familia: "salto",
    nombre: `Salto de "Distrito": vacía cuando le correspondía`,
    estado_evaluacion: "sin_evaluar",
    causa_codigo: "expresion_no_leida",
    causa: "Expresión que no se pudo leer",
  }),
], "2026-11-10T10:00:00Z");

function rutas(cat: unknown): Ruta[] {
  return [
    ["GET", /^\/api\/validacion\/v2\/reglas\/catalogo/, cat],
    ["POST", "/api/validacion/v2/reglas_custom/probar", { ok: true, estado: "sin_datos", evaluada: false, base_vacia: true, n_casos: 0, n_base: 0, ejemplos: [] }],
    ["GET", "/api/validacion/v2/instrumento/estado", estadoInstrumento(true, cat === DESPUES)],
    ...rutasLimpieza(limpieza({ auditoria: cat === DESPUES })),
    ...rutasReglasPropias(REGLAS_PROPIAS),
  ];
}

function textoDe(selector: string): string {
  return Array.from(document.querySelectorAll(selector)).map((n) => n.textContent ?? "").join(" | ");
}

function filas(): string[] {
  return Array.from(document.querySelectorAll(".pulso-rl-reglas .pulso-rl-regla-nombre")).map((n) => (n.textContent ?? "").trim());
}

describe("Reglas antes de la primera auditoría (V-09)", () => {
  it("la franja es un aviso con Auditar y nada repite que no se auditó", async () => {
    await montar({ ...UNA_BASE, entrada: "/validacion?pestana=reglas", rutas: rutas(ANTES) });
    const aviso = document.querySelector(".pulso-rl-sin-auditoria");
    expect(aviso?.textContent).toContain("La base todavía no se auditó");
    expect(aviso?.querySelector("button")?.textContent?.trim()).toBe("Auditar");
    // Sin la franja de recorrido ni "Hallazgos al auditar".
    expect(document.querySelector(".pulso-franja-recorrido")).toBeNull();
    expect(document.body.textContent).not.toContain("al auditar");
    // Ni en cada fila ni en la ficha.
    expect(document.body.textContent).not.toContain("Aún no se auditó");
    expect(document.body.textContent).not.toContain("Por qué no se evaluó");
    // Sin evaluar no es familia ni hay filtro todavía; la cabecera no lo cuenta.
    expect(textoDe(".pulso-rl-familia")).not.toContain("Sin evaluar");
    expect(document.querySelector('[role="radiogroup"][aria-label="Estado de las reglas"]')).toBeNull();
    expect(textoDe(".pulso-cabecera-pestana")).not.toContain("sin evaluar");
  });

  it("el título es corto y la pregunta queda en su ficha", async () => {
    await montar({ ...UNA_BASE, entrada: "/validacion?pestana=reglas", rutas: rutas(ANTES) });
    expect(filas()).toEqual(["Obligatoria", "Obligatoria"]);
    expect(textoDe(".pulso-rl-reglas .pulso-rl-regla-frase")).toContain("Edad");
  });
});

describe("Reglas después de auditar (V-09)", () => {
  it("el filtro de estado deja ver todas, las sin evaluar o las que tienen casos", async () => {
    await montar({ ...UNA_BASE, entrada: "/validacion?pestana=reglas", rutas: rutas(DESPUES) });
    const grupo = document.querySelector('[role="radiogroup"][aria-label="Estado de las reglas"]');
    expect(grupo).not.toBeNull();
    expect(Array.from(grupo?.querySelectorAll('[role="radio"]') ?? []).map((b) => b.textContent)).toEqual(["Todas", "Sin evaluar", "Con casos"]);
    expect(textoDe(".pulso-rl-familia")).not.toContain("Sin evaluar");
    expect(filas()).toHaveLength(2);

    await pulsar('[role="radio"]', "Con casos");
    expect(filas()).toHaveLength(1);
    expect(textoDe(".pulso-rl-reglas")).toContain("Edad");

    // Obligatorias no tiene reglas sin evaluar: se abre Saltos, la que sí tiene.
    await pulsar('[role="radio"]', "Sin evaluar");
    expect(filas()).toEqual(["Vacía cuando le correspondía"]);
    expect(textoDe(".pulso-rl-reglas")).toContain("Expresión que no se pudo leer");
  });

  it("el enlace guardado con familia=sin-evaluar abre el filtro", async () => {
    await montar({ ...UNA_BASE, entrada: "/validacion?pestana=reglas&familia=sin-evaluar", rutas: rutas(DESPUES) });
    const elegido = document.querySelector('[role="radiogroup"][aria-label="Estado de las reglas"] [aria-checked="true"]');
    expect(elegido?.textContent).toBe("Sin evaluar");
    expect(filas()).toEqual(["Vacía cuando le correspondía"]);
  });
});

describe("Nueva regla (V-11)", () => {
  it("el buscador filtra los tipos al teclear", async () => {
    await montar({ ...UNA_BASE, entrada: "/validacion?pestana=reglas&panel=regla&foco=nueva", rutas: rutas(ANTES) });
    const total = document.querySelectorAll(".pulso-regla-tesela").length;
    expect(total).toBeGreaterThan(10);
    await escribir('input[aria-label="Buscar un tipo de regla"]', "fecha");
    const visibles = textoDe(".pulso-regla-tesela strong");
    expect(visibles).toContain("Fecha fuera del operativo");
    expect(visibles).not.toContain("Respuesta obligatoria");
    await escribir('input[aria-label="Buscar un tipo de regla"]', "zzzz");
    expect(document.querySelectorAll(".pulso-regla-tesela")).toHaveLength(0);
    expect(hay(".pulso-panel-regla", 'Ningún tipo de regla coincide con "zzzz"')).toBe(true);
  });

  it("con la regla incompleta no se guarda, el pie dice por qué y el conteo es una franja", async () => {
    await montar({ ...UNA_BASE, entrada: "/validacion?pestana=reglas&panel=regla&foco=nueva", rutas: rutas(ANTES) });
    await pulsar(".pulso-regla-tesela-boton", "Dos respuestas que deben cuadrar");
    const guardar = Array.from(document.querySelectorAll<HTMLButtonElement>(".pulso-dialog__actions button"))
      .filter((b) => (b.textContent ?? "").trim().startsWith("Guardar"));
    expect(guardar.length).toBeGreaterThan(0);
    for (const b of guardar) expect(b.disabled).toBe(true);
    expect(textoDe(".pulso-panel-regla-motivo")).toMatch(/\S/);
    expect(document.querySelector(".pulso-panel-regla-dos[data-incompleta]")).not.toBeNull();
    expect(document.querySelector(".pulso-regla-casos--franja")).not.toBeNull();
    expect(document.querySelector(".pulso-panel-regla-col--casos")).toBeNull();
  });

  it("cerrar tras solo elegir el tipo no pide descartar cambios", async () => {
    await montar({ ...UNA_BASE, entrada: "/validacion?pestana=reglas&panel=regla&foco=nueva", rutas: rutas(ANTES) });
    await pulsar(".pulso-regla-tesela-boton", "Dos respuestas que deben cuadrar");
    await pulsar(".pulso-dialog__actions button", "Cancelar");
    await asentar();
    expect(hay('[role="dialog"]', "Descartar los cambios de la regla")).toBe(false);
    expect(direccionActual()).toBe("/validacion?pestana=reglas");
  });
});

describe("Reglas propias que se suman sin auditar (pedido de la segunda pasada)", () => {
  /** El motor de prueba: cada POST de una regla propia la suma al catálogo como sin auditar. */
  function motorQueSuma() {
    const creadas: Array<Record<string, unknown>> = [];
    const auditorias: string[] = [];
    const catalogoVivo = () => {
      const base = catalogo([
        regla("EDAD", "Edad", { ultima_auditoria: { n_casos: 4, n_base: 120 } }),
        regla("SEXO", "Sexo", { ultima_auditoria: { n_casos: 0, n_base: 120 } }),
        ...creadas,
      ], "2026-11-10T10:00:00Z");
      return {
        ...base,
        n_sin_evaluar: creadas.length,
        por_origen: { formulario: 2, operativo: 0, propia: creadas.length },
        familias: [
          ...base.familias.filter((f) => f.n > 0),
          ...(creadas.length ? [{ origen: "propia", familia: "no_nulo", nombre: "Respuesta obligatoria", n: creadas.length }] : []),
        ],
      };
    };
    const rutasVivas: Ruta[] = [
      ["GET", /^\/api\/validacion\/v2\/reglas\/catalogo/, () => catalogoVivo()],
      ["POST", "/api/validacion/v2/reglas_custom", (_url: string, cuerpo: string) => {
        const leida = JSON.parse(cuerpo || "{}") as { nombre?: string; variables?: string[] };
        const id = `RC_N${creadas.length + 1}`;
        creadas.push({
          id, id_motor: id, origen: "propia", familia: "no_nulo", nombre: leida.nombre ?? id,
          frase: [{ pregunta: leida.variables?.[0] ?? "edad", etiqueta: "Edad", tipo: "numerica" }, { texto: " es obligatoria." }],
          clase: "caso_a_revisar", activa: true, tratamiento_previsto: {},
          estado_evaluacion: "sin_evaluar", causa_codigo: "sin_auditar", causa: "Creada después de la última auditoría",
        });
        return { ok: true, regla: { ...leida, id, created_at: "2026-11-14T10:00:00Z" } };
      }],
      ["POST", "/api/validacion/v2/auditoria", () => {
        auditorias.push("auditoria");
        return { ok: true, job_id: "job-aud" };
      }],
      ...rutas(DESPUES).filter(([m, r]) => !(m === "GET" && String(r).includes("catalogo"))),
    ];
    return { creadas, auditorias, rutasVivas };
  }

  it("Guardar es el botón principal y dos reglas guardadas aparecen y cuentan sin lanzar la auditoría", async () => {
    const motor = motorQueSuma();
    for (const pregunta of ["edad", "sexo"]) {
      await montar({ ...UNA_BASE, entrada: `/validacion?pestana=reglas&panel=regla&foco=nueva&tipo=no_nulo&pregunta=${pregunta}`, rutas: motor.rutasVivas });
      const principal = document.querySelector<HTMLButtonElement>(".pulso-dialog__actions .pulso-panel-regla-principal");
      expect(principal?.textContent?.trim()).toBe("Guardar");
      expect(principal?.disabled).toBe(false);
      await pulsar(".pulso-dialog__actions button", "Guardar");
      await asentar(12);
      expect(pedidosHechos().some((p) => p.includes("/api/validacion/v2/auditoria"))).toBe(false);
      // Se queda en Reglas: no lleva a Hallazgos.
      expect(direccionActual()).toBe("/validacion?pestana=reglas");
    }
    expect(motor.creadas).toHaveLength(2);
    expect(motor.auditorias).toEqual([]);

    await montar({ ...UNA_BASE, entrada: "/validacion?pestana=reglas&familia=no_nulo", rutas: motor.rutasVivas });
    expect(filas()).toHaveLength(2);
    expect(textoDe(".pulso-rl-reglas")).toContain("Creada después de la última auditoría");
    // La franja dice cuántas esperan la próxima auditoría, con un solo Auditar.
    expect(textoDe(".pulso-franja-recorrido")).toContain("2 reglas nuevas sin auditar.");
    expect(document.querySelectorAll(".pulso-franja-recorrido button").length).toBeGreaterThan(0);
    expect(Array.from(document.querySelectorAll(".pulso-rl-por-auditar button")).map((b) => b.textContent?.trim())).toEqual(["Ver", "Auditar"]);
    // Y cuentan: la cabecera y el filtro Sin evaluar las tienen.
    expect(textoDe(".pulso-cabecera-pestana")).toContain("sin evaluar");
    const sinEvaluar = Array.from(document.querySelectorAll('[role="radiogroup"][aria-label="Estado de las reglas"] [role="radio"]'))
      .find((b) => b.textContent === "Sin evaluar");
    expect(sinEvaluar?.getAttribute("title")).toBe("Sin evaluar: 2");
    expect(motor.auditorias).toEqual([]);
  });
});

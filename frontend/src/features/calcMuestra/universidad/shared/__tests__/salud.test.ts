/**
 * derivarSaludDiseno: veredicto de salud del diseño derivado de cifras que el
 * motor ya validó. Un diseño sano no produce observaciones; un censo (n ≥ N),
 * una selección que no cubre el objetivo, facultades sin aula titular, un
 * score bajo, balance fuera de banda o un CV de pesos sobre umbral sí.
 * Los peligros van siempre antes que las advertencias.
 */
import { describe, expect, it } from "vitest";
import {
  derivarSaludDiseno,
  esCenso,
  piezasDesdeModel,
  scoreEscala100,
  saludComoRiesgos,
  type SaludPiezas,
} from "../salud";

/** Diseño sano de referencia: cada test degrada solo la pieza que le toca. */
const piezasSanas: SaludPiezas = {
  componentes: [
    { etiqueta: "Nivel universidad", nObjetivo: 2500, marcoN: 23991 },
    { etiqueta: "Nivel facultad", nObjetivo: 4499, marcoN: 23991 },
  ],
  selectionReady: true,
  estudiantesEsperados: 2600,
  objetivoEntrevistas: 2500,
  facultadesCubiertas: ["Ciencias", "Letras", "Derecho"],
  facultadesMarco: ["Ciencias", "Letras", "Derecho"],
  representatividad: 88,
  balanceFuera: 0,
  balanceEvaluadas: 12,
  cvPesos: 0.31,
  cvWarn: 0.5,
  cvCritical: 1,
};

describe("derivarSaludDiseno", () => {
  it("diseño sano: cero observaciones", () => {
    expect(derivarSaludDiseno(piezasSanas)).toEqual([]);
  });

  it("censo: n objetivo ≥ N del componente es danger (caso QA: N=2,356 con n=4,050)", () => {
    const obs = derivarSaludDiseno({
      ...piezasSanas,
      componentes: [
        { etiqueta: "Nivel universidad", nObjetivo: 2500, marcoN: 23991 },
        { etiqueta: "Nivel facultad", nObjetivo: 4050, marcoN: 2356 },
      ],
    });
    expect(obs).toHaveLength(1);
    expect(obs[0].nivel).toBe("danger");
    expect(obs[0].id).toContain("censo");
    expect(obs[0].titulo).toContain("censo");
    expect(obs[0].titulo).toContain("2,356");
    expect(obs[0].detalle).toContain("Nivel facultad");
    expect(obs[0].detalle).toContain("4,050");
  });

  it("censo: el caso límite n = N también cuenta", () => {
    expect(esCenso(2356, 2356)).toBe(true);
    expect(esCenso(2355, 2356)).toBe(false);
    expect(esCenso(0, 2356)).toBe(false);
    expect(esCenso(100, 0)).toBe(false);
  });

  it("brecha de cobertura: esperados < objetivo es warn con el % de cobertura", () => {
    const obs = derivarSaludDiseno({
      ...piezasSanas,
      estudiantesEsperados: 981,
      objetivoEntrevistas: 2500,
    });
    expect(obs).toHaveLength(1);
    expect(obs[0].nivel).toBe("warn");
    expect(obs[0].id).toBe("brecha-cobertura");
    expect(obs[0].titulo).toContain("39.2 %");
    expect(obs[0].detalle).toContain("981");
    expect(obs[0].detalle).toContain("2,500");
    expect(obs[0].accion).toContain("Objetivo de muestra");
  });

  it("brecha de cobertura: sin selección no se evalúa", () => {
    const obs = derivarSaludDiseno({
      ...piezasSanas,
      selectionReady: false,
      estudiantesEsperados: 0,
      facultadesCubiertas: [],
    });
    expect(obs).toEqual([]);
  });

  it("cobertura parcial de facultades: warn con conteo y ausentes", () => {
    const obs = derivarSaludDiseno({
      ...piezasSanas,
      facultadesMarco: ["Ciencias", "Letras", "Derecho", "Arte", "Educación", "Gestión"],
      facultadesCubiertas: ["Ciencias", "Letras", "Derecho", "Arte"],
    });
    expect(obs).toHaveLength(1);
    expect(obs[0].nivel).toBe("warn");
    expect(obs[0].id).toBe("facultades-sin-titular");
    expect(obs[0].titulo).toContain("4 de 6");
    expect(obs[0].titulo).toContain("2 quedan sin presencia");
    expect(obs[0].detalle).toContain("Educación");
    expect(obs[0].detalle).toContain("Gestión");
  });

  it("cobertura de facultades: compara etiquetas normalizadas (tildes/mayúsculas)", () => {
    const obs = derivarSaludDiseno({
      ...piezasSanas,
      facultadesMarco: ["EDUCACIÓN", "Ciencias", "Letras"],
      facultadesCubiertas: ["educacion", "CIENCIAS", "Letras"],
    });
    expect(obs).toEqual([]);
  });

  it("score bajo: < 50 es danger (34/100 de la ficha), 50-69 es warn", () => {
    const bajo = derivarSaludDiseno({ ...piezasSanas, representatividad: 34 });
    expect(bajo).toHaveLength(1);
    expect(bajo[0].nivel).toBe("danger");
    expect(bajo[0].titulo).toContain("34/100");

    const justo = derivarSaludDiseno({ ...piezasSanas, representatividad: 62 });
    expect(justo).toHaveLength(1);
    expect(justo[0].nivel).toBe("warn");
    expect(justo[0].titulo).toContain("62/100");

    expect(derivarSaludDiseno({ ...piezasSanas, representatividad: 70 })).toEqual([]);
  });

  it("score en escala 0-1: se normaliza igual que classroomScore", () => {
    expect(scoreEscala100(0.34)).toBeCloseTo(34);
    expect(scoreEscala100(88)).toBe(88);
    expect(scoreEscala100(null)).toBeNull();
    const obs = derivarSaludDiseno({ ...piezasSanas, representatividad: 0.34 });
    expect(obs[0].nivel).toBe("danger");
    expect(obs[0].titulo).toContain("34/100");
  });

  it("balance fuera de tolerancia: warn agregado con conteo", () => {
    const obs = derivarSaludDiseno({ ...piezasSanas, balanceFuera: 3, balanceEvaluadas: 12 });
    expect(obs).toHaveLength(1);
    expect(obs[0].nivel).toBe("warn");
    expect(obs[0].titulo).toContain("3 de 12");
  });

  it("CV de pesos: sobre el umbral warn es warn; sobre el crítico es danger", () => {
    const warn = derivarSaludDiseno({ ...piezasSanas, cvPesos: 0.74 });
    expect(warn).toHaveLength(1);
    expect(warn[0].nivel).toBe("warn");
    expect(warn[0].titulo).toContain("0.74");
    expect(warn[0].titulo).toContain("0.50");

    const danger = derivarSaludDiseno({ ...piezasSanas, cvPesos: 1.2 });
    expect(danger[0].nivel).toBe("danger");

    expect(derivarSaludDiseno({ ...piezasSanas, cvPesos: null })).toEqual([]);
    expect(derivarSaludDiseno({ ...piezasSanas, cvPesos: 0.5 })).toEqual([]);
  });

  it("diseño degradado completo (perfil del QA): peligros primero, luego advertencias", () => {
    const obs = derivarSaludDiseno({
      ...piezasSanas,
      componentes: [
        { etiqueta: "Nivel universidad", nObjetivo: 2500, marcoN: 23991 },
        { etiqueta: "Nivel facultad", nObjetivo: 4050, marcoN: 2356 },
      ],
      estudiantesEsperados: 981,
      objetivoEntrevistas: 2500,
      facultadesMarco: Array.from({ length: 16 }, (_, i) => `Facultad ${i + 1}`),
      facultadesCubiertas: Array.from({ length: 10 }, (_, i) => `Facultad ${i + 1}`),
      representatividad: 34,
      balanceFuera: 4,
      balanceEvaluadas: 12,
      cvPesos: 0.74,
    });
    expect(obs.length).toBe(6);
    const niveles = obs.map((o) => o.nivel);
    expect(niveles.slice(0, 2)).toEqual(["danger", "danger"]);
    expect(niveles.slice(2)).toEqual(["warn", "warn", "warn", "warn"]);
    expect(obs.some((o) => o.titulo.includes("10 de 16"))).toBe(true);
  });
});

describe("saludComoRiesgos", () => {
  it("mapea danger→alta y warn→media para el rail de riesgos", () => {
    const obs = derivarSaludDiseno({ ...piezasSanas, representatividad: 34, cvPesos: 0.74 });
    const riesgos = saludComoRiesgos(obs);
    expect(riesgos).toHaveLength(2);
    expect(riesgos[0].severity).toBe("alta");
    expect(riesgos[1].severity).toBe("media");
    expect(riesgos[0].code).toBe("salud_representatividad-baja");
    expect(riesgos[1].detail).toContain("Simulación");
  });
});

describe("piezasDesdeModel — escenario elegido", () => {
  it("evalúa la cobertura E2 contra su n objetivo, no contra P1", () => {
    const baseComp = (nObjetivo: number, actor: string) => ({
      actor,
      actor_id: actor,
      marco: { marco_validado: 1000 },
      resultado: { n_objetivo: nObjetivo },
    });
    const piezas = piezasDesdeModel({
      selectedComp: baseComp(268, "estudiantes_facultad"),
      selectionReady: true,
      m1Rows: [{ expected_n: 220, faculty: "Derecho" }],
      targetForDisplay: 268,
      facultades: [{ label: "Derecho" }],
      currentRepresentativityScore: 88,
      visibleProfiles: [],
      weightStability: null,
      objective: { weight_cv_warn: 0.5, weight_cv_critical: 1 },
    } as unknown as Parameters<typeof piezasDesdeModel>[0]);

    expect(piezas.objetivoEntrevistas).toBe(268);
    expect(derivarSaludDiseno(piezas).find((obs) => obs.id === "brecha-cobertura")?.detalle)
      .toContain("268");
    expect(piezas.componentes).toEqual([{ etiqueta: "Nivel facultad", nObjetivo: 268, marcoN: 1000 }]);
  });
});

describe("los avisos de salud usan el mismo vocabulario que las cifras", () => {
  // «CV de pesos» quedó en el aviso cuando la cifra de la misma pestaña ya se
  // llamaba «Desigualdad entre pesos»: el mismo concepto con dos nombres a
  // 200 px. Es la familia dominante del módulo, en su versión más barata de
  // pasar por alto — cada superficie se reparó por separado.
  const conCv = (cv: number) => derivarSaludDiseno({
    ...piezasSanas,
    cvPesos: cv,
    cvWarn: 0.5,
    cvCritical: 0.9,
  }).find((o) => o.id === "cv-pesos");

  it("el aviso no reintroduce la sigla que la cifra ya glosó", () => {
    const obs = conCv(0.65);
    expect(obs, "no salió el aviso de pesos").toBeTruthy();
    expect(obs!.titulo).not.toMatch(/\bCV\b/);
    expect(obs!.titulo).toContain("Desigualdad entre pesos");
  });

  it("el detalle explica la consecuencia sin exigir el término", () => {
    const obs = conCv(0.65)!;
    expect(obs.detalle).not.toMatch(/\bn efectivo\b.*nominal|\bCV\b/);
    expect(obs.detalle).toMatch(/rinde como si fuera más pequeña/);
  });

  it("la acción dice dónde mirarlo, con el nombre del bloque", () => {
    expect(conCv(0.65)!.accion).toContain("Estabilidad de pesos");
  });
});

import { describe, expect, it } from "vitest";

import { causaEnLlano } from "./causaDeError";

const error = (code: string, message: string) => Object.assign(new Error(`${message} · ${code}`), { code });
const rotulo = (v: string) => ({ A7_trust: "Huyen por violencia" })[v] ?? v;

describe("causa en llano de un error del motor", () => {
  it("extremos en una lista no confirmada: la causa y el camino a Datos > Preguntas, sin nombres internos", () => {
    const c = causaEnLlano(error("E_TABLERO_CONSULTA", "La agrupación 'favorable' de 'A7_trust' solo vale en una escala confirmada; la lista 'likert' no lo está."), rotulo);
    expect(c.mensaje).toBe("Los extremos de esta pregunta necesitan que su lista sea una escala en Analítica.");
    expect(c.enlace).toEqual({ texto: "Ir a Analítica", href: "/analitica" });
  });

  it("un código que la pregunta no tiene nombra la pregunta por su rótulo", () => {
    const c = causaEnLlano(error("E_TABLERO_CONSULTA", "La agrupación 'otros' de 'A7_trust' cita el código '77', que la pregunta no tiene."), rotulo);
    expect(c.mensaje).toBe("Una agrupación de Huyen por violencia suma una opción que la pregunta no tiene.");
    expect(c.enlace?.href).toBe("/tablero?seccion=datos&pestana=agrupaciones");
  });

  it("un promedio o un conteo con segmento dice que no se parte por grupos, no el texto general", () => {
    const conMotivo = (medida: string) => Object.assign(error("E_TABLERO_CONSULTA", "El promedio no se calcula por grupos en el tablero."), { motivo: "medida_sin_segmento", detalles: { medida } });
    expect(causaEnLlano(conMotivo("media"), rotulo).mensaje).toBe("Un promedio no se parte por grupos en este bloque.");
    expect(causaEnLlano(conMotivo("conteo"), rotulo).mensaje).toBe("Un conteo de casos no se parte por grupos en este bloque.");
  });

  it("tope de dos preguntas y promedio fuera de una escala", () => {
    expect(causaEnLlano(error("E_TABLERO_CORTE", "La cifra suma 3 variables entre filtros y segmento del cruce; el tope es 2."), rotulo).mensaje)
      .toBe("Esta cifra sumaría más de dos preguntas entre filtros y cruce.");
    expect(causaEnLlano(error("E_TABLERO_MEDIDA", "'A7_trust' no es una escala confirmada para el promedio."), rotulo).mensaje)
      .toBe("El promedio solo se calcula en una pregunta cuya lista es una escala en Analítica.");
  });

  it("un promedio con un código que parece no respuesta nombra el código, la pregunta y el camino a Analítica", () => {
    const e = Object.assign(error("E_TABLERO_MEDIDA", "El promedio de 'A7_trust' incluiría el código 99, que parece una no respuesta y no está configurado como código especial en Analítica."), {
      detalles: { variable: "A7_trust", medida: "promedio", codigos: ["99"] },
    });
    const c = causaEnLlano(e, rotulo);
    expect(c.mensaje).toBe("El código 99 parece una no respuesta: márcalo como código especial en Analítica.");
    expect(c.enlace?.href).toBe("/analitica");
  });

  it("lo no previsto dice un texto general y nunca muestra el código ni el nombre interno", () => {
    const c = causaEnLlano(error("E_INTERNAL", "Fallo en 'A7_trust'"), rotulo);
    expect(c.mensaje).toBe("Esta cifra no se pudo calcular.");
    for (const m of [c.mensaje]) {
      expect(m).not.toMatch(/E_[A-Z_]+|A7_trust|likert/);
    }
    expect(causaEnLlano(new Error("red caída"), rotulo).mensaje).toBe("Esta cifra no se pudo calcular.");
  });

  it("un mapa sin áreas dice la causa del motor, no el texto general (QA de cierre, defecto 2)", () => {
    const deTerritorio = (motivo: string, detalles: Record<string, unknown>) =>
      Object.assign(error("E_TABLERO_TERRITORIO", "Ninguna categoría de 'P_DIST' tiene un área que dibujar en el nivel distrito: la cartografía del repositorio no cubre sus ubigeos."), { motivo, detalles: { motivo, ...detalles } });
    // Recién declarada la pregunta, ninguna opción tiene su código de área todavía.
    const sinCodigos = causaEnLlano(deTerritorio("sin_cartografia", { variable: "P_DIST", nivel: "distrito", ubigeos: [] }), rotulo);
    expect(sinCodigos.mensaje).toBe("Ninguna opción de la pregunta territorial tiene su código de área.");
    expect(sinCodigos.enlace).toEqual({ texto: "Ir a Datos", href: "/tablero?seccion=datos&pestana=territorio" });
    // Con códigos que la cartografía no cubre.
    expect(causaEnLlano(deTerritorio("sin_cartografia", { ubigeos: ["150199"] }), rotulo).mensaje).toBe("Ninguna opción tiene contorno en la cartografía disponible para este nivel.");
    expect(causaEnLlano(deTerritorio("sin_territorio", {}), rotulo).mensaje).toBe("El estudio no declara su pregunta territorial.");
    expect(causaEnLlano(deTerritorio("variable", { variable: "P_DIST" }), rotulo).mensaje).toBe("La pregunta territorial no está en la base del estudio.");
    // Lo que llega en `errores` del resolver (`errorDeBloque`) trae el motivo en `detalles`, igual que el error de la API.
    const comoBloque = Object.assign(new Error("Ninguna categoría de 'P_DIST' tiene un área"), { code: "E_TABLERO_TERRITORIO", motivo: null, detalles: { motivo: "sin_cartografia", ubigeos: [] } });
    expect(causaEnLlano(comoBloque, rotulo).mensaje).toBe("Ninguna opción de la pregunta territorial tiene su código de área.");
    for (const c of [sinCodigos.mensaje]) expect(c).not.toMatch(/P_DIST|E_TABLERO/);
  });

  it("errores de bases: cada base se nombra con su rótulo, nunca con su nombre interno", () => {
    const deBase = (code: string, motivo: string | null, detalles: Record<string, unknown>) => Object.assign(error(code, "mensaje del motor con 'docentes_2026'"), { motivo, detalles });
    const base = (b: string) => ({ docentes_2026: "Docentes", estudiantes: "Estudiantes" })[b] ?? b;
    expect(causaEnLlano(deBase("E_TABLERO_BASE", "no_existe", { bases: ["docentes_2026"] }), rotulo, base).mensaje).toBe("La base Docentes ya no está en el estudio.");
    const cruce = causaEnLlano(deBase("E_TABLERO_BASE", "cruce_fuera_de_la_activa", { base_datos: "docentes_2026", activa: "estudiantes" }), rotulo, base);
    expect(cruce.mensaje).toBe("Los cruces de una base de repeats se calculan solo cuando es la base activa de Analítica (ahora es Estudiantes). Para cruzar una cifra de Docentes, activa esa base en Analítica.");
    expect(cruce.enlace).toEqual({ texto: "Ir a Analítica", href: "/analitica" });
    expect(causaEnLlano(deBase("E_TABLERO_BASE_SIN_FIJAR", null, { bases: ["docentes_2026", "estudiantes"] }), rotulo, base).mensaje).toBe("El estudio tiene varias bases y el tablero todavía no fija la suya.");
    expect(causaEnLlano(deBase("E_TABLERO_COMPARAR_BASES", "listas_distintas", {}), rotulo, base).mensaje).toBe("Las preguntas comparadas no tienen las mismas opciones en todas las bases.");
    expect(causaEnLlano(deBase("E_TABLERO_COMPARAR_BASES", "sin_lista", { base_datos: "docentes_2026" }), rotulo, base).mensaje).toBe("La pregunta comparada no tiene lista de opciones en la base Docentes.");
    // Sin el detalle (un error que perdió sus `details`), la causa sigue en llano y sin nombres.
    expect(causaEnLlano(error("E_TABLERO_BASE", "La base 'docentes_2026' no existe."), rotulo, base).mensaje).toBe("La base de esta cifra ya no está en el estudio.");
    // Sin rótulo conocido, el nombre interno se escribe en formato de título, no tal cual.
    expect(causaEnLlano(deBase("E_TABLERO_BASE", "no_existe", { bases: ["docentes_2026"] }), rotulo).mensaje).toBe("La base Docentes 2026 ya no está en el estudio.");
  });
});

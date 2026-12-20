/**
 * Contrato de escenas con el motor (contrato de escenas, sección 6, tests 1, 2 y 4):
 *
 * - el documento con escenas entra y sale igual (ida y vuelta sin pérdida);
 * - la migración de lámina a escena del frontend da la MISMA escena que la de R en cada
 *   lámina de `recorrido-laminas-legado.json`;
 * - las listas cerradas son las de `api/R/dashboard_tablero_escenas.R`;
 * - editar con el editor de láminas solo cambia lo que ese editor conoce.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import {
  CLASES_ESCENA,
  COLORES_FORMA,
  COMPOSICIONES_CON_DIVISION,
  ELEMENTOS_ESCENA,
  ENTRADAS_POR_COMPOSICION,
  FIGURAS,
  FORMAS_ENTRADA,
  LLEGADAS,
  LUGARES_ELEMENTO,
  MAX_ELEMENTOS,
  MAX_ENTRADAS,
  PAGINA_RESERVADA,
  TIPOS_CIFRA_PRINCIPAL,
  TIPOS_MAPA,
  TIPOS_POR_FORMA_DE_CIFRA,
  TIPOS_SIN_DATOS,
  VISTAS_CIFRA,
} from "./composiciones";
import { escenaDePaso, indiceDeEscenas, laminaAEscena, laminaDeEscena, tableroParaR } from "./escenas";
import { ErrorDeTablero, normalizarTablero } from "./normalizar";
import {
  CLAVES_CAJA,
  CLAVES_DIFERENCIAS,
  CLAVES_ELEMENTO,
  CLAVES_ENCUADRE,
  CLAVES_ENTRADA,
  CLAVES_ESCENA,
  CLAVES_ESTADO,
  CLAVES_GRAFICO_PROPIO,
  CLAVES_MOVIMIENTO,
  CLAVES_SOLO_ESCENA,
  CLAVES_SOLO_LAMINA,
} from "./normalizarEscena";
import type { Escena, Paso, Tablero } from "./tipos";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(aqui, "../../../../../..");
const FIXTURES = path.join(RAIZ, "api/tests/testthat/fixtures/tablero");
const leer = (archivo: string): unknown => JSON.parse(readFileSync(path.join(FIXTURES, archivo), "utf8"));
const ESCENAS_R = readFileSync(path.join(RAIZ, "api/R/dashboard_tablero_escenas.R"), "utf8");
const MIGRAR_R = readFileSync(path.join(RAIZ, "api/R/dashboard_tablero_escenas_migrar.R"), "utf8");
const GEO_R = readFileSync(path.join(RAIZ, "api/R/dashboard_tablero_geo.R"), "utf8");
const PAQUETE_R = readFileSync(path.join(RAIZ, "api/R/dashboard_tablero_paquete.R"), "utf8");

type Documento = { recorridos: { pasos: Record<string, unknown>[] }[] } & Record<string, unknown>;
const copia = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
/** Los fixtures de R no siempre traen las capas que el documento canónico siempre lleva. */
const conPartida = (x: unknown): unknown => {
  const o = x as Record<string, unknown>;
  return { ...o, escalas: o.escalas ?? {}, proteccion: o.proteccion ?? "aviso", mostrar_casos: o.mostrar_casos ?? false };
};

const COMPLETO = leer("documento-v1-completo.json") as Documento;
const GET = (leer("documento-v1-completo.get.json") as { documento: Documento }).documento;
const LEGADO = leer("recorrido-laminas-legado.json") as Documento;
const LEGADO_ESCENAS = (leer("recorrido-laminas-legado.escenas.json") as { documento: Documento }).documento;

function escenaDe(t: Tablero, id: string): Escena {
  return tableroParaR(t).recorridos[0].pasos.find((e) => e.id === id) as Escena;
}
function pasoDe(t: Tablero, id: string): Paso {
  return t.recorridos[0].pasos.find((p) => p.id === id) as Paso;
}
function conPaso(t: Tablero, id: string, cambio: (p: Paso) => Paso): Tablero {
  return { ...t, recorridos: t.recorridos.map((r, i) => (i ? r : { ...r, pasos: r.pasos.map((p) => (p.id === id ? cambio(p) : p)) })) };
}

describe("ida y vuelta: abrir y guardar sin editar deja el documento idéntico", () => {
  it("documento-v1-completo.json (19 escenas, gráfico propio, elementos, comparar y varios bloques)", () => {
    expect(COMPLETO.recorridos[0].pasos.length).toBe(19);
    expect(tableroParaR(normalizarTablero(copia(COMPLETO)))).toEqual(conPartida(COMPLETO));
  });

  it("un documento guardado antes de R6, sin antetítulo ni subtítulo, carga con los dos vacíos", () => {
    const viejo = copia(COMPLETO) as unknown as { recorridos: { pasos: Record<string, unknown>[] }[] };
    for (const p of viejo.recorridos[0].pasos) {
      delete p.antetitulo;
      delete p.subtitulo;
    }
    const pasos = normalizarTablero(viejo).recorridos[0].pasos;
    expect(pasos.every((p) => p.escena?.antetitulo === "" && p.escena?.subtitulo === "")).toBe(true);
  });

  it("el cuerpo del GET da el mismo documento, y guardarlo dos veces no cambia nada", () => {
    const una = tableroParaR(normalizarTablero(copia(GET)));
    expect(una).toEqual(conPartida(COMPLETO));
    expect(tableroParaR(normalizarTablero(copia(una)))).toEqual(una);
    // El documento de la app, otra vez normalizado (así lo valida `apiTableroGuardar`), tampoco pierde nada.
    expect(tableroParaR(normalizarTablero(normalizarTablero(copia(GET))))).toEqual(una);
  });

  it("cada paso guarda su escena: la lámina es solo lo que la vista dibuja", () => {
    const t = normalizarTablero(copia(COMPLETO));
    for (const p of t.recorridos[0].pasos) expect(p.escena?.id).toBe(p.id);
    expect(t.recorridos[0].graficos.map((g) => g.id)).toEqual(["g_trabajo"]);
  });
});

describe("migración de lámina a escena: la misma que la de R", () => {
  const t = normalizarTablero(copia(LEGADO));
  const indice = indiceDeEscenas(t.paginas, t.recorridos);
  const esperadas = LEGADO_ESCENAS.recorridos[0].pasos;

  it("las 14 láminas del fixture", () => {
    expect(t.recorridos[0].pasos.length).toBe(14);
    expect(esperadas.length).toBe(14);
  });

  for (const [i, esperada] of esperadas.entries()) {
    it(`lámina ${String(esperada.id)}`, () => {
      const lamina = t.recorridos[0].pasos[i];
      expect(lamina.escena).toBeUndefined();
      expect(laminaAEscena(lamina, indice)).toEqual(esperada);
    });
  }

  it("el documento entero sale como lo devuelve el motor", () => {
    expect(tableroParaR(t).recorridos).toEqual(LEGADO_ESCENAS.recorridos);
  });
});

describe("listas cerradas iguales a las de R", () => {
  const textos = (cuerpo: string): string[] => [...cuerpo.matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  const vector = (fuente: string, nombre: string): string[] => {
    const m = fuente.match(new RegExp(`(?:^|\\n)${nombre.replace(/\./g, "\\.")} <- c\\(([^)]*)\\)`));
    if (!m) throw new Error(`no encontré ${nombre} en R`);
    return textos(m[1]);
  };
  const entero = (nombre: string): number => Number(ESCENAS_R.match(new RegExp(`\\n${nombre} <- (\\d+)L`))?.[1]);
  const igual = (ts: readonly string[], r: string[]) => expect([...ts].sort()).toEqual([...r].sort());

  it("los extractores encuentran las listas (si dejan de casar, el test falla y no queda verde)", () => {
    expect(vector(ESCENAS_R, "TABLERO_CLASES_ESCENA").length).toBe(6);
    expect(vector(ESCENAS_R, ".TABLERO_CLAVES_ESCENA").length).toBeGreaterThan(10);
    expect(vector(ESCENAS_R, ".TABLERO_CLAVES_DIFERENCIAS")).toHaveLength(6);
  });

  it("una clave de la tarjeta en un solo lado pone rojo el test de claves", () => {
    expect(() => igual([...CLAVES_DIFERENCIAS, "nota"], vector(ESCENAS_R, ".TABLERO_CLAVES_DIFERENCIAS"))).toThrow();
    expect(() => igual(CLAVES_DIFERENCIAS, [...vector(ESCENAS_R, ".TABLERO_CLAVES_DIFERENCIAS"), "nota"])).toThrow();
  });

  it("composiciones con su número de bloques", () => {
    const m = ESCENAS_R.match(/\nTABLERO_COMPOSICIONES <- c\(([\s\S]*?)\)\n/);
    expect(m, "TABLERO_COMPOSICIONES").not.toBeNull();
    const r = Object.fromEntries([...(m?.[1] ?? "").matchAll(/"([^"]+)" = (\d+L|NA_integer_)/g)].map((x) => [x[1], x[2] === "NA_integer_" ? null : Number(x[2].slice(0, -1))]));
    expect(r).toEqual(ENTRADAS_POR_COMPOSICION);
    igual(COMPOSICIONES_CON_DIVISION, vector(ESCENAS_R, "TABLERO_COMPOSICIONES_CON_DIVISION"));
  });

  it("clases, elementos, llegadas, formas, vistas, lugares, figuras y colores", () => {
    igual(CLASES_ESCENA, vector(ESCENAS_R, "TABLERO_CLASES_ESCENA"));
    igual(ELEMENTOS_ESCENA, vector(ESCENAS_R, "TABLERO_ELEMENTOS_ESCENA"));
    igual(LLEGADAS, vector(ESCENAS_R, "TABLERO_LLEGADAS"));
    igual(FORMAS_ENTRADA, vector(ESCENAS_R, "TABLERO_FORMAS_ENTRADA"));
    igual(VISTAS_CIFRA, vector(ESCENAS_R, "TABLERO_VISTAS_CIFRA"));
    igual(LUGARES_ELEMENTO, vector(ESCENAS_R, "TABLERO_LUGARES_ELEMENTO"));
    igual(FIGURAS, vector(ESCENAS_R, "TABLERO_FIGURAS"));
    igual(COLORES_FORMA, vector(ESCENAS_R, "TABLERO_COLORES_FORMA"));
    expect(MAX_ELEMENTOS).toBe(entero("TABLERO_MAX_ELEMENTOS"));
    expect(MAX_ENTRADAS).toBe(entero("TABLERO_MAX_ENTRADAS"));
    expect(PAGINA_RESERVADA).toBe(ESCENAS_R.match(/\nTABLERO_PAGINA_RESERVADA <- "([^"]+)"/)?.[1]);
  });

  it("tipos de bloque por forma, de mapa, sin datos y con cifra principal", () => {
    const porForma = ESCENAS_R.match(/list\(cifra = c\(([^)]*)\)/);
    igual(TIPOS_POR_FORMA_DE_CIFRA, textos(porForma?.[1] ?? ""));
    igual(TIPOS_MAPA, vector(GEO_R, "TABLERO_TIPOS_MAPA"));
    igual(TIPOS_SIN_DATOS, vector(PAQUETE_R, ".TABLERO_VISOR_SIN_DATOS"));
    igual(TIPOS_CIFRA_PRINCIPAL, vector(MIGRAR_R, ".TABLERO_TIPOS_CIFRA_PRINCIPAL"));
  });

  it("claves de cada parte de la escena", () => {
    igual(CLAVES_ESCENA, vector(ESCENAS_R, ".TABLERO_CLAVES_ESCENA"));
    igual(CLAVES_ENCUADRE, vector(ESCENAS_R, ".TABLERO_CLAVES_ENCUADRE"));
    igual(CLAVES_ENTRADA, vector(ESCENAS_R, ".TABLERO_CLAVES_ENTRADA"));
    igual(CLAVES_ESTADO, vector(ESCENAS_R, ".TABLERO_CLAVES_ESTADO"));
    // Test 3 de 21.7: la tarjeta de diferencias lleva las mismas claves en R y en TypeScript.
    igual(CLAVES_DIFERENCIAS, vector(ESCENAS_R, ".TABLERO_CLAVES_DIFERENCIAS"));
    igual(CLAVES_MOVIMIENTO, vector(ESCENAS_R, ".TABLERO_CLAVES_MOVIMIENTO"));
    igual(CLAVES_CAJA, vector(ESCENAS_R, ".TABLERO_CLAVES_CAJA"));
    igual(CLAVES_GRAFICO_PROPIO, vector(ESCENAS_R, ".TABLERO_CLAVES_GRAFICO_PROPIO"));
    igual(CLAVES_SOLO_ESCENA, vector(MIGRAR_R, ".TABLERO_CLAVES_SOLO_ESCENA"));
    const paso = vector(MIGRAR_R, ".TABLERO_CLAVES_PASO");
    const comunes = ["id", "titular", "apoyo", "nota", "puntos", "alinear", "division", "saltar_sin_cifra"];
    igual(CLAVES_SOLO_LAMINA, paso.filter((k) => !comunes.includes(k)));
    const desde = ESCENAS_R.indexOf(".TABLERO_CLAVES_ELEMENTO <- list(");
    expect(desde).toBeGreaterThan(0);
    const bloque = ESCENAS_R.slice(desde, ESCENAS_R.indexOf("\n\n", desde));
    for (const tipo of ELEMENTOS_ESCENA) {
      const m = bloque.match(new RegExp(`${tipo} = c\\(([^)]*)\\)`));
      expect(m, tipo).not.toBeNull();
      igual(CLAVES_ELEMENTO[tipo], textos(m?.[1] ?? ""));
    }
  });
});

describe("lo que la vista de láminas dibuja de una escena que no alcanza entera", () => {
  const t = normalizarTablero(copia(COMPLETO));
  const indice = indiceDeEscenas(t.paginas, t.recorridos);
  const escena = (id: string) => COMPLETO.recorridos[0].pasos.find((p) => p.id === id) as unknown as Escena;

  it("varios bloques: el principal, como gráfico a toda lámina", () => {
    expect(laminaDeEscena(escena("e_tres_principal"), indice)).toMatchObject({ maqueta: "grafico", foco: "b_confianza" });
    expect(laminaDeEscena(escena("e_dos_lado"), indice)).toMatchObject({ maqueta: "grafico", foco: "b_sexo" });
  });

  it("gráfico propio: el primer bloque de página o, si no hay, sin bloque", () => {
    expect(laminaDeEscena(escena("e_dos_sobre"), indice)).toMatchObject({ maqueta: "grafico", foco: "b_sexo" });
    expect(laminaDeEscena(escena("e_propio"), indice)).toMatchObject({ maqueta: "grafico", foco: null, pagina: null });
  });

  it("una comparación de dos bloques de página es la comparación de hoy", () => {
    expect(laminaDeEscena(escena("e_comparacion_filtros"), indice)).toMatchObject({ maqueta: "comparacion", foco: "b_sexo", foco_b: null, comparar: "filtros" });
    expect(laminaDeEscena(escena("e_comparacion_bloques"), indice)).toMatchObject({ maqueta: "comparacion", foco: "b_sexo", foco_b: "b_informacion", comparar: "graficos" });
  });
});

describe("editar con el editor de láminas solo cambia lo que ese editor conoce", () => {
  const t = normalizarTablero(copia(COMPLETO));
  const original = (id: string) => COMPLETO.recorridos[0].pasos.find((p) => p.id === id) as unknown as Escena;

  it("el titular de una escena de tres bloques cambia el titular y nada más", () => {
    const d = conPaso(t, "e_tres_principal", (p) => ({ ...p, titular: "Otra mirada" }));
    expect(escenaDe(d, "e_tres_principal")).toEqual({ ...original("e_tres_principal"), titular: "Otra mirada" });
  });

  it("filtro, opción destacada y movimiento van a su campo de la escena", () => {
    const d = conPaso(t, "e_dos_lado", (p) => ({ ...p, enfasis: "2", duracion: 12, transicion: "fundido" }));
    const e = original("e_dos_lado");
    expect(escenaDe(d, "e_dos_lado")).toEqual({ ...e, estado: { ...e.estado, resaltada: "2" }, movimiento: { ...e.movimiento, segundos: 12, llegada: "fundido" } });
  });

  it("cambiar una anotación conserva la cifra destacada y la otra anotación queda igual", () => {
    const p = pasoDe(t, "e_uno_texto");
    const d = conPaso(t, "e_uno_texto", (x) => ({ ...x, anotaciones: x.anotaciones.map((a) => (a.id === "x3" ? { ...a, nota: "Nuevo texto" } : a)) }));
    expect(p.anotaciones.map((a) => a.id)).toEqual(["x2", "x3"]);
    const e = escenaDe(d, "e_uno_texto");
    expect(e.elementos.map((el) => el.id)).toEqual(["x1", "x2", "x3"]);
    expect(e.elementos.find((el) => el.id === "x3")).toMatchObject({ tipo: "anotacion", texto: "Nuevo texto" });
    expect(e.elementos.find((el) => el.id === "x1")).toEqual(original("e_uno_texto").elementos[0]);
  });

  it("cambiar la maqueta reemplaza encuadre y composición y conserva la cita", () => {
    const d = conPaso(t, "e_tres_principal", (p) => ({ ...p, maqueta: "grafico-texto" }));
    const e = escenaDe(d, "e_tres_principal");
    expect(e.composicion).toBe("uno-texto");
    expect(e.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_confianza"]);
    expect(e.elementos.filter((el) => el.tipo === "cita")).toEqual(original("e_tres_principal").elementos);
    expect(() => normalizarTablero(tableroParaR(d))).not.toThrow();
  });

  it("si un bloque del encuadre ya no existe, se guarda lo que la lámina muestra", () => {
    const sinInformacion: Tablero = { ...t, paginas: t.paginas.map((pg) => ({ ...pg, bloques: pg.bloques.filter((b) => b.id !== "b_informacion") })) };
    const e = escenaDe(sinInformacion, "e_tres_principal");
    expect(e.composicion).toBe("uno-ancho");
    expect(e.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_confianza"]);
    expect(e.elementos.map((el) => el.tipo)).toEqual(["cita"]);
  });

  it("un paso nuevo, sin escena leída, se escribe con la migración", () => {
    const p = pasoDe(t, "e_uno_texto");
    const { escena: _leida, ...lamina } = p;
    void _leida;
    const indice = indiceDeEscenas(t.paginas, t.recorridos);
    expect(escenaDePaso(lamina, { indice, paginas: new Set(t.paginas.map((x) => x.id)), recorrido: t.recorridos[0].id })).toEqual(laminaAEscena(lamina, indice));
  });
});

describe("lectura defensiva de una escena", () => {
  const falla = (cambio: (d: Documento) => void): ErrorDeTablero => {
    const d = copia(COMPLETO);
    cambio(d);
    try {
      normalizarTablero(d);
    } catch (e) {
      expect(e).toBeInstanceOf(ErrorDeTablero);
      return e as ErrorDeTablero;
    }
    throw new Error("se esperaba un error y el documento pasó");
  };
  const paso = (d: Documento, id: string) => d.recorridos[0].pasos.find((p) => p.id === id) as Record<string, unknown>;

  it("un campo que no se conoce falla con su nombre", () => {
    expect(falla((d) => (paso(d, "e_uno_texto").extra = 1)).message).toContain("'extra'");
  });

  it("claves de lámina y de escena a la vez fallan", () => {
    expect(falla((d) => (paso(d, "e_uno_texto").maqueta = "grafico")).message).toContain("mezcla");
  });

  it("una composición con otro número de bloques falla", () => {
    expect(falla((d) => (paso(d, "e_uno_texto").composicion = "dos-principal")).campo).toBe("composicion");
  });

  it("un elemento anclado en un bloque fuera del encuadre falla", () => {
    expect(falla((d) => ((paso(d, "e_uno_texto").elementos as Record<string, unknown>[])[0].bloque = "b_sexo")).campo).toBe("bloque");
  });

  it("un id de gráfico propio igual al de un bloque de página falla", () => {
    const e = falla((d) => (((d.recorridos[0] as unknown as { graficos: Record<string, unknown>[] }).graficos[0]).id = "b_sexo"));
    expect(e.code).toBe("E_TABLERO_ID_DUPLICADO");
  });
});

// Test 1 de 21.7, lado TypeScript: cada fila de 21.2 "al guardar" falla con E_TABLERO_INVALIDO, el campo y el mensaje del
// motor (`test-dashboard-tablero-escenas-diferencias.R` arma los mismos casos sobre el mismo documento).
describe("la tarjeta de diferencias al guardar (contrato E3, 21.2)", () => {
  const SIMPLE = "e_dos_principal";
  const LADOS = "e_comparacion_bloques";
  type Dif = Record<string, unknown>;
  const paso = (d: Documento, id: string) => d.recorridos[0].pasos.find((p) => p.id === id) as { estado: Record<string, unknown> };
  const conDif = (id: string, f: (x: Dif) => unknown) => (d: Documento) => {
    const e = paso(d, id).estado;
    e.diferencias = f({ ...(e.diferencias as Dif) });
  };
  const falla = (cambio: (d: Documento) => void): ErrorDeTablero => {
    const d = copia(COMPLETO);
    cambio(d);
    try {
      normalizarTablero(d);
    } catch (e) {
      expect(e).toBeInstanceOf(ErrorDeTablero);
      return e as ErrorDeTablero;
    }
    throw new Error("se esperaba un error y el documento pasó");
  };

  it("el documento trae una tarjeta simple y una de comparación, y se leen tal cual", () => {
    const t = tableroParaR(normalizarTablero(copia(COMPLETO)));
    expect(t.recorridos[0].pasos.find((e) => e.id === SIMPLE)?.estado.diferencias).toEqual({ bloque: "b_confianza", lado: null, variable: "A7_trust", codigo: "1", por: "E2_sex", otra: null });
    expect(t.recorridos[0].pasos.find((e) => e.id === LADOS)?.estado.diferencias?.lado).toBe("b");
  });

  it("un estado sin la clave se lee como null", () => {
    const d = copia(COMPLETO);
    for (const p of d.recorridos[0].pasos) delete (p as { estado: Record<string, unknown> }).estado.diferencias;
    const t = tableroParaR(normalizarTablero(d));
    expect(t.recorridos[0].pasos.map((e) => e.estado.diferencias)).toEqual(t.recorridos[0].pasos.map(() => null));
  });

  const casos: [string, (d: Documento) => void, string, string][] = [
    ["no es un objeto", conDif(SIMPLE, () => "A7_trust"), "estado.diferencias", "La tarjeta de diferencias de la escena debe ser un objeto."],
    ["clave desconocida", conDif(SIMPLE, (x) => ({ ...x, nota: "x" })), "nota", "La tarjeta de diferencias trae un campo que no se conoce: 'nota'."],
    ["sin bloque", conDif(SIMPLE, (x) => ({ ...x, bloque: null })), "estado.diferencias.bloque", "'diferencias.bloque' debe ser el id de un bloque del encuadre."],
    ["variable con espacio", conDif(SIMPLE, (x) => ({ ...x, variable: "A7 trust" })), "estado.diferencias.variable", "'diferencias.variable' debe ser el nombre de una variable."],
    ["sin variable", conDif(SIMPLE, (x) => ({ ...x, variable: null })), "estado.diferencias.variable", "'diferencias.variable' debe ser el nombre de una variable."],
    ["código vacío", conDif(SIMPLE, (x) => ({ ...x, codigo: " " })), "estado.diferencias.codigo", "'diferencias.codigo' debe ser el código de una opción."],
    ["sin grupo", conDif(SIMPLE, (x) => ({ ...x, por: null })), "estado.diferencias.por", "'diferencias.por' debe ser el nombre de una variable o \"total\"."],
    ["otra que no es un código", conDif(SIMPLE, (x) => ({ ...x, otra: ["1", "2"] })), "estado.diferencias.otra", "'diferencias.otra' debe ser el código de una opción."],
    ["lado desconocido", conDif(LADOS, (x) => ({ ...x, lado: "c" })), "estado.diferencias.lado", "'diferencias.lado' debe ser \"a\", \"b\" o null."],
    ["bloque fuera del encuadre", conDif(SIMPLE, (x) => ({ ...x, bloque: "b_mapa" })), "estado.diferencias.bloque", "La tarjeta de diferencias sale del bloque 'b_mapa', que no está en el encuadre de la escena."],
    ["lado que no muestra el bloque", conDif(LADOS, (x) => ({ ...x, lado: "a" })), "estado.diferencias.bloque", "La tarjeta de diferencias sale del bloque 'b_informacion', que no está en el encuadre de la escena."],
    ["sin lado en una comparación", conDif(LADOS, (x) => ({ ...x, lado: null })), "estado.diferencias.lado", "En una comparación la tarjeta dice de qué lado sale."],
    ["lado fuera de una comparación", conDif(SIMPLE, (x) => ({ ...x, lado: "a" })), "estado.diferencias.lado", "Solo una comparación tiene lados."],
    ["grupo igual a la pregunta", conDif(SIMPLE, (x) => ({ ...x, por: "A7_trust" })), "estado.diferencias.por", "La pregunta no se compara por sí misma: elige otro grupo."],
    ["otra con el total", conDif(SIMPLE, (x) => ({ ...x, por: "total", otra: "2" })), "estado.diferencias.otra", "'Con otra respuesta' se compara por un grupo: 'otra' no va con 'por' igual a 'total'."],
    ["otra igual al código", conDif(SIMPLE, (x) => ({ ...x, otra: "1" })), "estado.diferencias.otra", "'otra' tiene que ser otra respuesta de la pregunta, no la misma."],
    ["con comparar por", (d) => (paso(d, SIMPLE).estado.comparar = "M3_edu"), "estado.diferencias", "La escena compara por una pregunta o muestra una tarjeta de diferencias, no las dos."],
  ];
  for (const [nombre, cambio, campo, mensaje] of casos) {
    it(nombre, () => {
      const e = falla(cambio);
      expect(e.code).toBe("E_TABLERO_INVALIDO");
      expect(e.campo).toBe(campo);
      expect(e.message).toBe(mensaje);
    });
  }

  it("un código numérico se lee como texto y los bordes se recortan, como en R", () => {
    const d = copia(COMPLETO);
    paso(d, SIMPLE).estado.diferencias = { bloque: "b_confianza", variable: " A7_trust ", codigo: 1, por: "total", lado: [], otra: [] };
    const e = tableroParaR(normalizarTablero(d)).recorridos[0].pasos.find((x) => x.id === SIMPLE);
    expect(e?.estado.diferencias).toEqual({ bloque: "b_confianza", lado: null, variable: "A7_trust", codigo: "1", por: "total", otra: null });
  });
});

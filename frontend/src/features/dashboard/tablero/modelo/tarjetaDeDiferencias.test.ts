/**
 * La tarjeta de diferencias con respuestas reales del motor (contrato E3, 20.8, acnur_acg): la proyección de 21.3 y lo
 * que se escribe en cada fila, en los cinco casos del diseño (con diferencias, sin diferencias, base que no alcanza,
 * con el total y con otra respuesta). Ninguna cifra se calcula: solo se escribe lo que el motor mandó.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { normalizarRespuestaDeDiferencias } from "../../../../api/dashboardTableroDiferencias";
import { ESPACIO_PORCENTAJE as E } from "./formato";
import { piezasDeNota, tarjetaDibujable, vistaDeLaTarjeta } from "./tarjetaDeDiferencias";

const REGLA = { version: 1, prueba: "z", correccion: "bonferroni_fila", alfa: 0.05, umbral_puntos: 10, base_minima: 30, conglomerados_minimos: 8, fragiles: "contorno", conglomerado: null, estrato: null, tendencia: false, incluir_ns: false, max_letras: 6, origen: "propuesta" };
const g = (codigo: string, etiqueta: string, base: number, valor: number, extra: Record<string, unknown>) => ({ codigo, etiqueta, base, valor, estado_celda: "publicable", resto: null, diferencia: null, p: null, p_ajustado: null, veredicto: null, direccion: null, marca: null, motivo: null, motivo_texto: null, ...extra });
const NOTA_MARCAS = "▲▼  Mayor o menor que el resto de los grupos: diferencia significativa y de al menos 10 puntos. △A  Frágil: igual, con p ajustado entre 0.01 y 0.05. Prueba z, p < 0.05 con corrección de Bonferroni.";

const POR_DISTRITO = {
  ok: true, modo: "por", estado: "con_marcas", variable: "A1_leg", codigo: "4", etiqueta: "De acuerdo", otra: null, etiqueta_otra: null, por: "M5_district", etiqueta_por: "Distrito",
  corte: [{ variable: "E2_sex", codigo: "1" }], ponderado: false, proteccion: "aviso", total: { valor: 0.5094, base: 640, estado: "publicable" },
  grupos: [
    g("smp", "San Martín de Porres", 110, 0.5273, { resto: 0.5057, diferencia: 0.02161, p: 0.6799, p_ajustado: 1, veredicto: "no_significativa", direccion: "mayor" }),
    g("ate", "Ate (Vitarte)", 102, 0.6667, { resto: 0.4796, diferencia: 0.1871, p: 0.0005285, p_ajustado: 0.003171, veredicto: "marcada", direccion: "mayor", marca: "▲" }),
    g("sjm", "San Juan de Miraflores", 114, 0.3947, { resto: 0.5342, diferencia: -0.1395, p: 0.006918, p_ajustado: 0.04151, veredicto: "fragil", direccion: "menor", marca: "▽" }),
  ],
  partes: [], omitidos: [], regla: REGLA, nota: [NOTA_MARCAS], motivo: null, avisos: [], base_datos: "Monitoreo territorial",
};

const NOTA_NINGUNA = "Ninguna diferencia entre grupos es significativa: el 51% de Hombre y el 51% de Mujer no se distinguen con esta muestra. Prueba z, p < 0.05 con corrección de Bonferroni.";
const POR_SEXO = {
  ...POR_DISTRITO, estado: "ninguna", por: "E2_sex", etiqueta_por: "Sexo", corte: [], total: { valor: 0.5074, base: 1283, estado: "publicable" },
  grupos: [
    g("1", "Hombre", 640, 0.5094, { resto: 0.5054, diferencia: 0.003932, veredicto: "no_significativa", direccion: "mayor" }),
    g("2", "Mujer", 641, 0.5055, { resto: 0.5093, diferencia: -0.003886, veredicto: "no_significativa", direccion: "menor" }),
    g("3", "Otro", 2, 0.5, { veredicto: "no_comparable", motivo: "base", motivo_texto: "n = 2, no se compara" }),
    g("4", "Sin respuesta", 0, 0, { motivo: "sin_casos" }),
  ],
  nota: ["Los grupos con menos de 30 casos se muestran como referencia y no se comparan.", NOTA_NINGUNA],
};

const CON_EL_TOTAL = {
  ...POR_SEXO, modo: "total", estado: "con_marcas", por: "total", etiqueta_por: null, grupos: [],
  partes: [
    { estado: "con_marcas", variable: "A1_leg", codigo: "4", etiqueta: "De acuerdo", otra: null, etiqueta_otra: null, por: "M5_district", etiqueta_por: "Distrito", corte: [], total: { valor: 0.5074, base: 1283, estado: "publicable" },
      grupos: [g("smp", "San Martín de Porres", 222, 0.509, { veredicto: "no_significativa" }), g("ate", "Ate (Vitarte)", 210, 0.6429, { diferencia: 0.162, veredicto: "marcada", direccion: "mayor", marca: "▲" })], partes: [], omitidos: [], nota: [NOTA_MARCAS], motivo: null, avisos: [] },
    { estado: "ninguna", variable: "A1_leg", codigo: "4", etiqueta: "De acuerdo", otra: null, etiqueta_otra: null, por: "E2_sex", etiqueta_por: "Sexo", corte: [], total: { valor: 0.5074, base: 1283, estado: "publicable" },
      grupos: [g("1", "Hombre", 640, 0.5094, { veredicto: "no_significativa" })], partes: [], omitidos: [], nota: [NOTA_NINGUNA], motivo: null, avisos: [] },
  ],
  nota: [NOTA_MARCAS],
};

const OTRA = {
  ...POR_SEXO, modo: "otra", estado: "sin_prueba", otra: "5", etiqueta_otra: "Totalmente de acuerdo", total: { valor: 0.5074, base: 1283, estado: "publicable", valor_otra: 0.2627 },
  grupos: [g("1", "Hombre", 640, 0.5094, { valor_otra: 0.2469 }), g("2", "Mujer", 641, 0.5055, { valor_otra: 0.2777 })],
  nota: ["Entre las dos respuestas no se marcan diferencias: salen de las mismas personas y la prueba exige grupos independientes."], motivo: "misma_pregunta",
};

const vista = (x: unknown) => vistaDeLaTarjeta(tarjetaDibujable(normalizarRespuestaDeDiferencias(x)));

describe("la tarjeta de diferencias", () => {
  it("proyecta lo que se dibuja (21.3): sin p, p ajustado, regla ni base; la nota pasa a llamarse lineas", () => {
    const t = tarjetaDibujable(normalizarRespuestaDeDiferencias({ ...POR_DISTRITO, avisos: [{ codigo: "filtro_propio_no_aplica", mensaje: "La tarjeta no responde a su propio filtro.", variables: ["A1_leg"] }] }));
    expect(t).not.toHaveProperty("regla");
    expect(t).not.toHaveProperty("base_datos");
    expect(t).not.toHaveProperty("nota");
    expect(t.lineas).toEqual([NOTA_MARCAS]);
    expect(t.grupos[0]).not.toHaveProperty("p");
    expect(t.grupos[0]).not.toHaveProperty("p_ajustado");
    expect(t.avisos).toEqual([{ codigo: "filtro_propio_no_aplica", mensaje: "La tarjeta no responde a su propio filtro." }]);
  });

  it("con diferencias: cada grupo con su base, su cifra, los puntos frente al resto y la marca del campo marca", () => {
    const v = vista(POR_DISTRITO);
    expect(v.ceja).toBe("Diferencias por distrito");
    expect(v.titulo).toBe("De acuerdo");
    expect(v.columnas).toBe(true);
    expect(v.total).toMatchObject({ nombre: "Total", base: "640", barra: { valor: `50.9${E}%` }, diferencia: "", marca: null });
    const [smp, ate, sjm] = v.secciones[0].filas;
    expect(smp).toMatchObject({ nombre: "San Martín de Porres", base: "110", diferencia: "+2 pts", marca: null });
    expect(ate).toMatchObject({ barra: { valor: `66.7${E}%` }, diferencia: "+19 pts", marca: { sube: true, fragil: false, texto: "Mayor que el resto" } });
    expect(sjm).toMatchObject({ diferencia: "−14 pts", marca: { sube: false, fragil: true, texto: "Menor que el resto, frágil" } });
    // La raya del total va en el valor del total, en cada grupo.
    expect(ate.total).toBeCloseTo(50.94, 2);
  });

  it("la ceja y cada sección nombran el grupo como su ficha, no con la pregunta entera que manda el motor", () => {
    const pregunta = "¿En qué distrito vive actualmente?";
    const nombreDe = (por: string) => (por === "M5_district" ? "Distrito" : null);
    const conPregunta = vistaDeLaTarjeta(tarjetaDibujable(normalizarRespuestaDeDiferencias({ ...POR_DISTRITO, etiqueta_por: pregunta })), nombreDe);
    expect(conPregunta.ceja).toBe("Diferencias por distrito");
    const total = { ...CON_EL_TOTAL, partes: [{ ...CON_EL_TOTAL.partes[0], etiqueta_por: pregunta }, CON_EL_TOTAL.partes[1]] };
    expect(vistaDeLaTarjeta(tarjetaDibujable(normalizarRespuestaDeDiferencias(total)), nombreDe).secciones[0].titulo).toBe("Distrito");
    // Sin el nombre de la ficha queda el rótulo del motor.
    expect(vistaDeLaTarjeta(tarjetaDibujable(normalizarRespuestaDeDiferencias({ ...POR_DISTRITO, etiqueta_por: pregunta }))).ceja).toBe(`Diferencias por ${pregunta}`);
  });

  it("la marca sale del campo marca, no del veredicto", () => {
    const sinMarca = { ...POR_DISTRITO, grupos: [g("ate", "Ate", 102, 0.6667, { veredicto: "marcada", marca: null })] };
    expect(vista(sinMarca).secciones[0].filas[0].marca).toBeNull();
  });

  it("sin diferencias y base que no alcanza: el grupo chico queda como referencia con el texto del motor; el sin casos no se muestra", () => {
    const v = vista(POR_SEXO);
    expect(v.secciones[0].filas.map((f) => f.nombre)).toEqual(["Hombre", "Mujer", "Otro"]);
    const otro = v.secciones[0].filas[2];
    expect(otro).toMatchObject({ referencia: true, motivo: "n = 2, no se compara", diferencia: "" });
    expect(v.nota.map((l) => l.map((p) => (p.tipo === "texto" ? p.texto : "[clave]")).join(""))).toEqual(POR_SEXO.nota);
  });

  it("modo estricto: un grupo protegido no lleva cifra y dice por qué", () => {
    const estricto = { ...POR_SEXO, proteccion: "estricta", grupos: [g("3", "Otro", null as unknown as number, null as unknown as number, { estado_celda: "suprimida", motivo: "suprimida" })] };
    const f = vista(estricto).secciones[0].filas[0];
    expect(f).toMatchObject({ referencia: true, motivo: "Sin cifra", barra: { valor: "", ancho: 0 } });
  });

  it("con el total: por cada cruce con diferencias, solo los grupos que se apartan del resto", () => {
    const v = vista(CON_EL_TOTAL);
    expect(v.ceja).toBe("Diferencias con el total");
    expect(v.secciones).toHaveLength(1);
    expect(v.secciones[0].titulo).toBe("Distrito");
    expect(v.secciones[0].filas.map((f) => f.nombre)).toEqual(["Ate (Vitarte)"]);
  });

  it("con el total sin ninguna diferencia: sin secciones ni encabezado, y la línea del motor", () => {
    const ninguna = { ...CON_EL_TOTAL, estado: "ninguna", partes: [CON_EL_TOTAL.partes[1]], nota: ["Sin diferencias por sexo.", "Prueba z, p < 0.05 con corrección de Bonferroni."] };
    const v = vista(ninguna);
    expect(v.secciones).toEqual([]);
    expect(v.columnas).toBe(false);
    expect(v.nota).toHaveLength(2);
  });

  it("con otra respuesta: dos barras por grupo, sin marcas ni puntos, y la abstención del motor", () => {
    const v = vista(OTRA);
    expect(v.titulo).toBe("De acuerdo y totalmente de acuerdo");
    expect(v.leyenda).toEqual({ a: "De acuerdo", b: "Totalmente de acuerdo" });
    expect(v.total.otra?.valor).toBe(`26.3${E}%`);
    expect(v.secciones[0].filas[0]).toMatchObject({ marca: null, diferencia: "", otra: { valor: `24.7${E}%` } });
    expect(v.nota[0][0]).toEqual({ tipo: "texto", texto: OTRA.nota[0] });
  });

  it("la clave de las marcas que el motor escribe con flechas se dibuja como marcas; el texto queda igual", () => {
    const piezas = piezasDeNota(NOTA_MARCAS);
    expect(piezas[0]).toMatchObject({ tipo: "clave", marcas: [{ sube: true, fragil: false }, { sube: false, fragil: false }] });
    expect(piezas[1]).toEqual({ tipo: "texto", texto: "Mayor o menor que el resto de los grupos: diferencia significativa y de al menos 10 puntos. " });
    expect(piezas[2]).toMatchObject({ tipo: "clave", marcas: [{ sube: true, fragil: true }] });
    expect(piezas[3]).toEqual({ tipo: "texto", texto: "Frágil: igual, con p ajustado entre 0.01 y 0.05. Prueba z, p < 0.05 con corrección de Bonferroni." });
  });
});

// Test 7 de 21.7: la proyección de TypeScript es la de R (`.tablero_dif_publicable`) en cada par del fixture que R escribe
// desde acnur_acg. Se lee el archivo de R, no una copia: si una proyección cambia sola, este test se pone rojo.
const FIXTURE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../../../api/tests/testthat/fixtures/tablero/diferencias-publicada.json");
type ParDeR = { nombre: string; respuesta: unknown; proyeccion: unknown };
const PARES = (JSON.parse(readFileSync(FIXTURE, "utf8")) as { casos: ParDeR[] }).casos;

describe("la proyección dibujable es la misma que la de R (contrato E3, 21.7, test 7)", () => {
  it("el fixture trae los cinco casos del contrato", () => {
    expect(PARES.map((c) => c.nombre)).toEqual(["por_grupo", "grupo_chico", "con_el_total", "otra_respuesta", "estricto"]);
  });

  for (const caso of PARES) {
    it(caso.nombre, () => {
      const t = tarjetaDibujable(normalizarRespuestaDeDiferencias(caso.respuesta));
      // Ida por JSON, como viaja al paquete: una clave con `undefined` no existe.
      expect(JSON.parse(JSON.stringify(t))).toStrictEqual(caso.proyeccion);
    });
  }
});

describe("la tarjeta de una agrupación (contrato E3, 20.11)", () => {
  const CAUSA = "No se marcan diferencias: la pregunta no declara esta agrupación.";
  const deGrupo = (extra: Record<string, unknown>) => ({ ...POR_SEXO, codigo: "g_acuerdo", etiqueta: "De acuerdo o muy de acuerdo", ...extra });

  it.each(["agrupacion", "agrupacion_ambigua", "agrupacion_fuera_de_prueba", "no_cuadra"])("conoce el motivo %s: llega entero y sin anomalías", (motivo) => {
    const r = normalizarRespuestaDeDiferencias(deGrupo({ estado: "abstencion", motivo, nota: [CAUSA] }));
    expect(r.motivo).toBe(motivo);
    expect(r.anomalias).toEqual([]);
  });

  it("sin cifras, la causa del motor va en lugar de las filas y no se repite en la nota", () => {
    const v = vista(deGrupo({ estado: "abstencion", motivo: "agrupacion", total: { valor: null, base: null, estado: null }, grupos: [], nota: [CAUSA] }));
    expect(v.sinCifras).toBe(CAUSA);
    expect(v.nota).toEqual([]);
    expect(v.columnas).toBe(false);
  });

  it("fuera de la prueba: las cifras se ven y la causa va en la nota", () => {
    const causa = "La agrupación incluye una respuesta que no entra en la prueba: \"No sabe\".";
    const v = vista(deGrupo({ estado: "abstencion", motivo: "agrupacion_fuera_de_prueba", nota: [causa] }));
    expect(v.sinCifras).toBeNull();
    expect(v.secciones[0].filas[0].barra.valor).not.toBe("");
    expect(v.nota[0]).toEqual([{ tipo: "texto", texto: causa }]);
  });

  it("un grupo que no cuadra va sin cifra, sin base y con su texto; el de una opción conserva su cifra, sin marca", () => {
    const sinCifra = g("2", "Mujer", null as unknown as number, null as unknown as number, { motivo: "no_cuadra", motivo_texto: "Sin cifra: la prueba y el cruce no cuentan los mismos casos en este grupo." });
    const conCifra = g("1", "Hombre", 640, 0.5, { motivo: "no_cuadra", veredicto: "no_comparable" });
    const [hombre, mujer] = vista(deGrupo({ estado: "abstencion", motivo: "no_cuadra", grupos: [conCifra, sinCifra] })).secciones[0].filas;
    expect(mujer).toMatchObject({ referencia: true, base: "", barra: { valor: "", ancho: 0 }, diferencia: "", motivo: "Sin cifra: la prueba y el cruce no cuentan los mismos casos en este grupo." });
    expect(hombre).toMatchObject({ referencia: false, base: "640", marca: null, motivo: null });
    expect(hombre.barra.valor).not.toBe("");
  });

  it("con el total, el cruce que no se prueba se dice una vez", () => {
    const linea = "Por distrito no se marcan diferencias: la agrupación incluye una respuesta que no entra en la prueba.";
    const v = vista({ ...CON_EL_TOTAL, estado: "abstencion", partes: [], nota: [linea], avisos: [{ codigo: "parte_abstenida", mensaje: linea, por: ["M5_district"], motivo: "agrupacion_fuera_de_prueba" }] });
    expect(v.nota).toEqual([[{ tipo: "texto", texto: linea }]]);
    expect(v.sinCifras).toBeNull();
  });
});

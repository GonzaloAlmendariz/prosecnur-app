import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { comoCruceDeBases, bloqueComoCruce, EJE_DE_BASES, pieDeBases } from "../../bloques/CompararBases";
import { TONOS_CATEGORICOS, TONOS_DE_BASES } from "../../bloques/partes";
import { baseYAvisos, notaDeAviso, notasDeAvisos } from "../../bloques/causas";
import { basesDelEstudio } from "../../estado/useBases";
import { normalizarResultado, normalizarTablero, tableroVacio } from "../../modelo/normalizar";
import type { Bloque, Consulta, FuenteDelTablero } from "../../modelo/tipos";
import { candidatasDeBases, causaSinCompararBases, conParte, consultaQueCompara, consultaSinComparar, graficosSinPreguntaAlCambiarDeBase, opcionesDeBases } from "./modeloDeBases";
import { textoDelCambioDeBase } from "./CambioDeBaseDePagina";

const consulta = (extra: Partial<Consulta> = {}): Consulta => ({
  medida: "frecuencia", variables: ["p15"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null, ...extra,
});
const bloque = (tipo: Bloque["tipo"], c: Consulta | null): Bloque => ({ id: "b1", tipo, posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta: c, aspecto: {}, interaccion: {}, animacion: {} });
const LISTA = [
  { base_datos: "docentes", rotulo: "Docentes", grano: "persona" as const, faltante: false },
  { base_datos: "estudiantes", rotulo: "Estudiantes", grano: "persona" as const, faltante: false },
  { base_datos: "egresados", rotulo: "Egresados", grano: "persona" as const, faltante: false },
  { base_datos: "retirados", rotulo: "Retirados", grano: null, faltante: true },
];

describe("cuándo un gráfico puede comparar entre bases", () => {
  it("una pregunta, sin Comparar por ni filtro propio, en un tipo que dibuja una serie por base", () => {
    expect(causaSinCompararBases(bloque("barras", consulta()))).toBeNull();
    expect(causaSinCompararBases(bloque("escala", consulta()))).toBeNull();
    expect(causaSinCompararBases(bloque("barras", consulta({ cruce: "sexo" })))).toBe("Quita Comparar por: la base ya es la comparación.");
    expect(causaSinCompararBases(bloque("barras", consulta({ filtro: { variable: "sexo", codigo: "1" } })))).toBe("Quita el filtro del bloque para comparar entre bases.");
    expect(causaSinCompararBases(bloque("barras", consulta({ variables: [] })))).toBe("Primero se elige la pregunta.");
    expect(causaSinCompararBases(bloque("radar", consulta()))).toBe("Este tipo de gráfico muestra una sola base.");
    expect(causaSinCompararBases(bloque("texto", null))).toBe("El bloque no tiene pregunta.");
  });
});

describe("sugerencias del motor: la matriz sugiere y el analista confirma", () => {
  const equivalencias = {
    base_datos: "docentes", variable: "p15", rotulo_base: "Docentes",
    sugerencias: [{ fila: 12, etiqueta: null, bases: [
      { base_datos: "estudiantes", variable: "p13", rotulo_base: "Estudiantes", mismas_opciones: true, motivo: null },
      { base_datos: "egresados", variable: "p9", rotulo_base: "Egresados", mismas_opciones: false, motivo: "listas_distintas" },
    ] }],
  };

  it("cada otra base con su pregunta; la que no tiene las mismas opciones no entra marcada y dice por qué", () => {
    expect(candidatasDeBases(LISTA, "docentes", equivalencias)).toEqual([
      { base_datos: "estudiantes", rotulo: "Estudiantes", variable: "p13", sugerida: true, causa: null },
      { base_datos: "egresados", rotulo: "Egresados", variable: "p9", sugerida: false, causa: "Sus opciones no son las mismas" },
    ]);
  });

  it("sin sugerencias, las demás bases quedan por elegir a mano; una base que ya no está no se ofrece", () => {
    expect(candidatasDeBases(LISTA, "docentes", null)).toEqual([
      { base_datos: "estudiantes", rotulo: "Estudiantes", variable: null, sugerida: false, causa: null },
      { base_datos: "egresados", rotulo: "Egresados", variable: null, sugerida: false, causa: null },
    ]);
  });
});

describe("la consulta al comparar y al dejar de comparar", () => {
  const comparando = consultaQueCompara(consulta(), "docentes", [{ base_datos: "estudiantes", variable: "p13" }]);

  it("comparar deja la pregunta de cada base en sus partes y el documento sigue siendo válido para el motor", () => {
    expect(comparando).toEqual({ ...consulta({ variables: [] }), comparar_bases: [{ base_datos: "docentes", variable: "p15" }, { base_datos: "estudiantes", variable: "p13" }] });
    const doc = { ...tableroVacio(), paginas: [{ id: "p1", nombre: "", icono: "", base_datos: "docentes", filtro: null, bloques: [bloque("barras", comparando)] }] };
    expect(normalizarTablero(doc).paginas[0].bloques[0].consulta).toEqual(comparando);
  });

  it("sumar, cambiar y quitar una base; con una sola el gráfico deja de comparar", () => {
    const tres = conParte(comparando, { base_datos: "egresados", variable: "p9" }, "docentes");
    expect(tres.comparar_bases?.map((p) => p.base_datos)).toEqual(["docentes", "estudiantes", "egresados"]);
    expect(conParte(tres, { base_datos: "egresados", variable: "p10" }, "docentes").comparar_bases?.[2].variable).toBe("p10");
    const una = conParte(comparando, { base_datos: "estudiantes", variable: null }, "docentes");
    expect(una).toEqual(consulta());
  });

  it("dejar de comparar vuelve a la pregunta de la base de la página, heredada", () => {
    expect(consultaSinComparar(comparando, "docentes", "docentes")).toEqual(consulta());
    // Si la página es de otra base, el gráfico guarda la suya.
    expect(consultaSinComparar(comparando, "docentes", "estudiantes")).toEqual(consulta({ base_datos: "docentes" }));
  });
});

describe("desplegable de bases", () => {
  it("cada base con su rótulo y sus casos; la que ya no está, apagada con su causa", () => {
    const fuente = { base: "docentes", base_predeterminada: "docentes", casos: { cuentan: 120, con_peso: 120 }, por_base: {} } as unknown as FuenteDelTablero;
    const o = opcionesDeBases(LISTA, fuente);
    expect(o[0]).toEqual({ valor: "docentes", rotulo: "Docentes", detalle: "120 casos", causa: null });
    expect(o[1].detalle).toBeNull();
    expect(o[3].causa).toBe("Ya no está en el estudio");
  });
});

describe("bases del estudio en pantalla", () => {
  const fuente = (n: number, sinFijar = false) => ({
    base: "docentes", bases: [], casos: { cuentan: 1, con_peso: 1 }, ponderado: false, variables: [], avisos: [], base_predeterminada: "docentes", base_sin_fijar: sinFijar, por_base: {},
    bases_estudio: LISTA.slice(0, n).map((b) => ({ base_datos: b.base_datos, rotulo: b.rotulo, rotulo_origen: "nombre" as const, madre: null, grano: "persona" as const })),
  }) as FuenteDelTablero;
  const estado = { baseActiva: "docentes", baseSinFijar: true, basesFaltantes: ["retirados"] };

  it("con una sola base nada habla de bases, aunque el motor diga que no está fijada", () => {
    const b = basesDelEstudio(tableroVacio(), fuente(1), estado);
    expect(b.varias).toBe(false);
    expect(b.sinFijar).toBe(false);
  });

  it("con varias y sin fijar lo dice; al fijarla en pantalla deja de decirlo", () => {
    const b = basesDelEstudio(tableroVacio(), fuente(3), estado);
    expect(b).toMatchObject({ varias: true, sinFijar: true, predeterminada: "docentes" });
    expect(b.lista.map((x) => [x.base_datos, x.faltante])).toEqual([["docentes", false], ["estudiantes", false], ["egresados", false], ["retirados", true]]);
    const fijado = { ...tableroVacio(), bases: { predeterminada: "docentes", rotulos: { docentes: "Profesores" } } };
    const f = basesDelEstudio(fijado, fuente(3), estado);
    expect(f.sinFijar).toBe(false);
    expect(f.rotulo("docentes")).toBe("Profesores");
  });
});

describe("el bloque que compara bases dibuja una serie por base", () => {
  const parte = (base: number, valor: number, avisos: unknown[] = []) => ({
    medida: "frecuencia", variables: ["x"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base, avisos,
    celdas: [{ codigo: "1", etiqueta: "Sí", valor, n: null, denominador: null, estado: "publicable" }, { codigo: "2", etiqueta: "No", valor: 1 - valor, n: null, denominador: null, estado: "publicable" }],
  });
  const r = normalizarResultado({
    medida: "frecuencia", variables: [], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "consulta", proporciones_suman_uno: null, base: null, avisos: [], celdas: [],
    comparar_bases: [{ base_datos: "b1", variable: "p15" }, { base_datos: "b2", variable: "p13" }],
    partes: [
      { clave: "b1", base_datos: "b1", rotulo_base: "Docentes", variable: "p15", resultado: parte(120, 0.6, [{ codigo: "filtro_no_aplica", mensaje: "x", filtro: { variable: "sexo", codigo: "2" }, campo: "lector", base_datos: "b2", rotulo_base: "Estudiantes" }]) },
      { clave: "b2", base_datos: "b2", variable: "p13", resultado: parte(400, 0.4) },
    ],
  })!;

  it("cada base ocupa el lugar de un segmento, con su rótulo y sus casos; sin rótulo del motor vale el del tablero", () => {
    const c = comoCruceDeBases(r, { rotulosDeBases: { b2: "Estudiantes" } });
    expect(c.cruce).toBe(EJE_DE_BASES);
    expect(c.celdas.map((x) => [x.segmento_etiqueta, x.etiqueta, x.valor, x.denominador])).toEqual([
      ["Docentes", "Sí", 0.6, 120], ["Docentes", "No", 0.4, 120], ["Estudiantes", "Sí", 0.4, 400], ["Estudiantes", "No", 0.6, 400],
    ]);
    // El nombre interno (o su código en el paquete) nunca es el rótulo.
    expect(comoCruceDeBases(r, {}).celdas[2].segmento_etiqueta).toBe("Base 2");
  });

  it("el pie dice cada cosa una vez y en corto: los casos de cada base, a qué base aplica el filtro y dónde la base es pequeña", () => {
    const conPequena = { ...r, partes: r.partes.map((p, i) => (i === 0 ? { ...p, resultado: { ...p.resultado, avisos: [...p.resultado.avisos, { codigo: "base_pequena", mensaje: "x", etiquetas: [], codigos: [], casos: null, base: 15, umbral: 30 }] } } : p)) };
    const c = comoCruceDeBases(conPequena, { rotulosDeBases: { b2: "Estudiantes" } });
    expect(pieDeBases(conPequena, { rotulosDeBases: { b2: "Estudiantes" } })).toBe("Base: Docentes 120, Estudiantes 400");
    // El pie ya dice los casos de cada base: la base pequeña no se anota aparte.
    expect(notasDeAvisos(c.avisos)).toEqual(["El filtro solo aplica a Estudiantes."]);
    expect(c.avisos.some((a) => a.codigo === "base_pequena")).toBe(false);
  });

  it("un aviso del mismo tipo se dice una sola vez, aunque llegue una vez por parte", () => {
    const pequena = (base: number) => ({ codigo: "base_pequena", mensaje: "x", etiquetas: [], codigos: [], casos: null, base, umbral: 30 });
    expect(notasDeAvisos([pequena(12), pequena(20), pequena(25)])).toEqual(["Base reducida (menos de 30 casos): leer con cautela."]);
    const noAplica = { codigo: "filtro_no_aplica", mensaje: "x", etiquetas: [], codigos: [], casos: null, filtro: { variable: "sexo", codigo: "2" }, rotulo_base: "Estudiantes" };
    expect(notasDeAvisos([noAplica, noAplica], { variable: () => "Sexo", base: "Docentes" })).toEqual(["El filtro de Sexo no aplica a Docentes."]);
  });

  it("con una sola base, la base y su aviso de base pequeña son una mención", () => {
    const pequena = { codigo: "base_pequena", mensaje: "x", etiquetas: [], codigos: [], casos: null, base: 22, umbral: 30 };
    expect(baseYAvisos("Base: 22 casos", [pequena])).toEqual(["Base reducida: 22 casos"]);
    expect(baseYAvisos("Base: 22 casos que marcaron alguna opción", [pequena])).toEqual(["Base reducida: 22 casos que marcaron alguna opción"]);
    // Un rango de bases no es pequeño entero: el aviso queda como nota corta.
    expect(baseYAvisos("Base: de 14 a 300 casos", [pequena])).toEqual(["Base: de 14 a 300 casos", "Base reducida (menos de 30 casos): leer con cautela."]);
    expect(baseYAvisos("Base: 1,283 casos", [])).toEqual(["Base: 1,283 casos"]);
    expect(baseYAvisos(null, [pequena])).toEqual(["Base reducida (menos de 30 casos): leer con cautela."]);
  });

  it("ninguna nota al pie pasa de 70 caracteres ni explica la mecánica", () => {
    const codigos = ["filtro_no_aplica", "filtro_solo_aplica", "filtro_fijo_prevalece", "agrupaciones_no_calculadas", "grupo_protege_opcion", "promedio_sin_no_numericos", "sin_segundo_filtro", "fila_sin_comparacion", "base_pequena", "sin_casos", "mapa_un_filtro", "filtro_territorial_marcado", "mapa_sin_cifra"];
    for (const codigo of codigos) {
      const nota = notaDeAviso({ codigo, mensaje: "", etiquetas: [], codigos: [], casos: null, umbral: 30 });
      expect(nota, codigo).not.toBeNull();
      expect(nota!.length, `${codigo}: ${nota}`).toBeLessThanOrEqual(70);
      expect(nota, codigo).not.toMatch(/leer con cuidado|se calcula con todos|sumaría/);
    }
  });

  it("el pie se corta a dos líneas en la hoja y deja el texto entero en el título", () => {
    const css = readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../bloques/bloques.css"), "utf8");
    expect(css).toMatch(/\.tb-bloque-base \{[^}]*-webkit-line-clamp: 2/);
    const marco = readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../bloques/BloqueMarco.tsx"), "utf8");
    expect(marco).toContain('className="tb-bloque-base" title={textoPie}');
  });

  it("una escala va apilada (una barra por base); las demás, agrupadas por opción", () => {
    const compara = consulta({ variables: [], comparar_bases: [{ base_datos: "b1", variable: "p15" }, { base_datos: "b2", variable: "p13" }] });
    expect(bloqueComoCruce(bloque("escala", compara)).aspecto.modo_cruce).toBe("apiladas");
    const barras = bloqueComoCruce(bloque("barras", compara));
    expect(barras.aspecto.modo_cruce).toBe("agrupadas");
    expect(barras.consulta).toMatchObject({ variables: ["p15"], cruce: EJE_DE_BASES });
  });
});

describe("aviso al cambiar la base de una página con gráficos", () => {
  const b = (id: string, c: Consulta | null) => ({ ...bloque("barras", c), id });
  const pagina = {
    bloques: [
      b("a", consulta({ variables: ["p15"] })),
      b("b", consulta({ variables: ["p1"], cruce: "sexo" })),
      b("c", consulta({ variables: ["p1"], filtro: { variable: "solo_docentes", codigo: "1" } })),
      b("propia", consulta({ variables: ["p99"], base_datos: "egresados" })),
      b("compara", consulta({ variables: [], comparar_bases: [{ base_datos: "docentes", variable: "p15" }, { base_datos: "estudiantes", variable: "p15" }] })),
      b("texto", null),
      b("vacio", consulta({ variables: [] })),
    ],
  };

  it("cuenta los gráficos que heredan la base y usan una pregunta que la base nueva no tiene", () => {
    expect(graficosSinPreguntaAlCambiarDeBase(pagina, ["p1", "p15", "sexo"])).toEqual({ conPregunta: 3, sinPregunta: 1, bloquesSinPregunta: ["c"] });
    expect(graficosSinPreguntaAlCambiarDeBase(pagina, ["p1", "p15", "sexo", "solo_docentes"])).toEqual({ conPregunta: 3, sinPregunta: 0, bloquesSinPregunta: [] });
    expect(graficosSinPreguntaAlCambiarDeBase(pagina, [])).toEqual({ conPregunta: 3, sinPregunta: 3, bloquesSinPregunta: ["a", "b", "c"] });
  });

  it("los gráficos con base propia, los que comparan bases y los que no tienen pregunta no cuentan", () => {
    expect(graficosSinPreguntaAlCambiarDeBase({ bloques: pagina.bloques.slice(3) }, [])).toEqual({ conPregunta: 0, sinPregunta: 0, bloquesSinPregunta: [] });
  });

  it("el aviso dice cuántos gráficos quedarían sin pregunta, con la concordancia de número", () => {
    expect(textoDelCambioDeBase(2, 5, "Docentes")).toBe("2 de 5 gráficos quedarían sin pregunta: la base Docentes no tiene sus preguntas.");
    expect(textoDelCambioDeBase(1, 1, "Docentes")).toBe("El gráfico de la página quedaría sin pregunta: la base Docentes no tiene su pregunta.");
    expect(textoDelCambioDeBase(1, 4, "Docentes")).toBe("1 de 4 gráficos quedaría sin pregunta: la base Docentes no tiene su pregunta.");
    expect(textoDelCambioDeBase(0, 1, "Docentes")).toBe("El gráfico de la página tiene su pregunta en la base Docentes.");
  });
});

describe("colores de un gráfico que compara bases", () => {
  it("cada base lleva el tono de su posición, distinto del de las opciones, y los seis tonos son distintos", () => {
    expect(TONOS_DE_BASES.slice(0, 4)).toEqual(["var(--pulso-std-publico-1)", "var(--pulso-std-publico-2)", "var(--pulso-std-publico-3)", "var(--pulso-sig-trama)"]);
    expect(new Set(TONOS_DE_BASES).size).toBe(TONOS_DE_BASES.length);
    expect(TONOS_DE_BASES[1]).not.toBe(TONOS_CATEGORICOS[1]);
    const hoja = readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../../app/tokens-datos.css"), "utf8");
    for (const t of TONOS_DE_BASES) expect(hoja, t).toContain(`${t.slice(4, -1)}:`);
  });
});

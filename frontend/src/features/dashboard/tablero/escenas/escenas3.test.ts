/**
 * Escenas, tercera tanda: la transformación entre tipos de gráfico al pasar de escena (`transformacion.ts`), Ordenar en
 * vivo (`ordenEnVivo.ts`), el mismo gráfico comparado (gemelo, `escenaDelPaso.ts`) y la fila de cifras en foco (S4).
 */
import { describe, expect, it } from "vitest";

import { ESCENAS_VIVAS, FUENTE_VIVA, TABLERO_VIVO } from "../arnes/vivoDelArnes";
import { rotuloPropioDelFiltro } from "../modelo/bases";
import { conComparar, conOrden, hayVivo, limpioDeVivo, preguntasEnVivo, SIN_VIVO, type ContextoEnVivo } from "../modelo/consultasEnVivo";
import { CAUSA_GEMELO_SIN_PREGUNTA, condicionesAlTotal, crearHilo, hayAlgoQueQuitar, PASO_DEL_GUION, pasoGemelo, poner, rotuloDelCambio, ROTULO_DEL_ORDEN, ultimaComparacion, type NombresDelHilo, type Paso } from "../modelo/exploracion";
import type { Bloque, Escena } from "../modelo/tipos";
import { resolverEscena, type EntradaResuelta } from "./entradas";
import { claveGemela, escenaDelPaso, esEnfocable } from "./escenaDelPaso";
import { nombreDelGrafico } from "./BloqueDeEscena";
import { causaDeNoGuardarElPaso, CAUSA_GEMELO_NO_SE_GUARDA } from "./guardarPaso";
import { CAUSA_ORDEN_ESCALA, CAUSA_ORDEN_MAPA, CAUSA_ORDEN_TIPO, CAUSA_ORDEN_UNA_RESPUESTA, CAUSA_ORDEN_YA, dibujarOrdenados, motivoSinOrdenar } from "./ordenEnVivo";
import type { Marca } from "./partir";
import { contorno } from "./partir";
import { desplazada, emparejadasPorCodigo, enElCamino, firmaDelDato, paresQueSeTransforman, transformacionEntreTipos } from "./transformacion";

const preguntas = new Map(preguntasEnVivo(FUENTE_VIVA.variables, (v) => rotuloPropioDelFiltro(TABLERO_VIVO, v) ?? "").map((p) => [p.variable, p]));
const ctx: ContextoEnVivo = { tablero: TABLERO_VIVO, recorrido: TABLERO_VIVO.recorridos[0], activa: null, preguntas, nombreDe: (b) => preguntas.get(b.consulta?.variables[0] ?? "")?.nombre ?? b.id };
const escena = (id: string): Escena => ESCENAS_VIVAS.find((e) => e.id === id) as Escena;
const pagina = TABLERO_VIVO.paginas[0];
const bloqueDe = (id: string): Bloque => pagina.bloques.find((b) => b.id === id) as Bloque;

const NADA = { cx: 0, cy: 0, r0: 0, r1: 0, a0: 0, a1: 0 };
const barra = (oc: string, y: number, w: number): Marca => ({ k: `o:${oc}|t`, f: "rect", rol: "total", x: 100, y, w, h: 20, r: 3, ...NADA, fill: [10, 30, 90, 1], op: 1, oc });
const arco = (oc: string, a0: number, a1: number): Marca => ({ k: `o:${oc}|t`, f: "arc", rol: "total", x: 0, y: 0, w: 200, h: 200, r: 0, cx: 100, cy: 100, r0: 60, r1: 90, a0, a1, fill: [10, 30, 90, 1], op: 1, oc });

/** Una entrada resuelta del tablero del arnés, como la deja `resolverEscena`. */
function entradaDe(id: string, cambios: Partial<EntradaResuelta> = {}): EntradaResuelta {
  const b = bloqueDe(id);
  return { clave: `u~${id}`, entrada: { bloque: id, lado: null, filtro: [], forma: null, item: null, tramo: null }, pagina, original: b, vista: b, filtro: [], carga: null, comparado: false, sinComparar: null, tramo: null, ...cambios };
}

describe("transformación entre tipos de gráfico al pasar de escena", () => {
  const conDona = (vista: Bloque): Bloque => ({ ...vista, id: "b_viv_barras", tipo: "barras" });

  it("empareja el lugar que sale con el que llega por lo que dibujan, nunca por su posición", () => {
    const dona = entradaDe("b_viv");
    const barras = { ...entradaDe("b_viv"), clave: "u~b_viv_barras", vista: conDona(bloqueDe("b_viv")), original: conDona(bloqueDe("b_viv")) };
    const otra = entradaDe("b_lab");
    expect(paresQueSeTransforman([otra, barras], [dona, entradaDe("b_niv")])).toEqual([{ de: "u~b_viv_barras", a: "u~b_viv" }]);
    // El mismo lugar en las dos escenas viaja, no se transforma.
    expect(paresQueSeTransforman([dona], [dona])).toEqual([]);
  });

  it("no se transforma con otro filtro, comparado, en forma de cifra ni con una consulta de varias preguntas", () => {
    const dona = entradaDe("b_viv");
    const barras = { ...dona, clave: "u~x" };
    expect(firmaDelDato(dona)).toBe(firmaDelDato(barras));
    expect(firmaDelDato({ ...dona, filtro: [{ variable: "E_sex", codigo: "2" }] })).not.toBe(firmaDelDato(dona));
    expect(firmaDelDato({ ...dona, comparado: true })).toBeNull();
    expect(firmaDelDato({ ...dona, entrada: { ...dona.entrada, forma: "cifra" } })).toBeNull();
    const cruce = { ...bloqueDe("b_viv"), consulta: { ...(bloqueDe("b_viv").consulta as NonNullable<Bloque["consulta"]>), cruce: "E_sex" } };
    expect(firmaDelDato({ ...dona, vista: cruce })).toBeNull();
    expect(firmaDelDato({ ...dona, vista: { ...bloqueDe("b_viv"), tipo: "tabla" } })).toBeNull();
  });

  it("el filtro cuenta en cualquier orden", () => {
    const a = entradaDe("b_viv", { filtro: [{ variable: "E_sex", codigo: "2" }, { variable: "E_dist", codigo: "1" }] });
    const b = entradaDe("b_viv", { filtro: [{ variable: "E_dist", codigo: "1" }, { variable: "E_sex", codigo: "2" }] });
    expect(firmaDelDato(a)).toBe(firmaDelDato(b));
  });

  it("las marcas se emparejan por el código de su respuesta: sin código o con otras respuestas, no hay transformación", () => {
    const A = [barra("1", 0, 200), barra("2", 30, 100), barra("3", 60, 40)];
    const B = [arco("3", 5, 5.6), arco("1", 0, 3.5), arco("2", 3.5, 5)];
    expect(emparejadasPorCodigo(A, B)).toBe(true);
    expect(emparejadasPorCodigo(A, B.slice(0, 2))).toBe(false);
    // Un arco sin código (la dona lo nombra por su color) no se empareja.
    expect(emparejadasPorCodigo(A, [...B.slice(0, 2), { ...arco("3", 5, 5.6), k: "o:c1.2.3|t", oc: undefined }])).toBe(false);
    // Un tramo que solo dice su posición, tampoco.
    expect(emparejadasPorCodigo(A, [...B.slice(0, 2), { ...barra("3", 0, 10), k: "o:#2|t", oc: undefined }])).toBe(false);
    expect(emparejadasPorCodigo([], [])).toBe(false);
  });

  it("cada barra se curva hasta ser su arco: empieza en la barra, a mitad es un contorno y termina en el arco", () => {
    const A = [barra("1", 0, 200), barra("2", 30, 100)];
    const B = [arco("1", 0, 3.5), arco("2", 3.5, 5)];
    const T = transformacionEntreTipos(A, B, 640);
    expect(T.dur).toBe(640);
    expect(T.cuadro(0).map((m) => [m.k, m.f])).toEqual([["o:1|t", "rect"], ["o:2|t", "rect"]]);
    const medio = T.cuadro(320);
    expect(medio.every((m) => m.f === "poly" && (m.pts?.length ?? 0) > 8)).toBe(true);
    expect(T.cuadro(640).map((m) => m.f)).toEqual(["arc", "arc"]);
    // El contorno de la mitad está entre el de la barra y el del arco, punto por punto.
    const a = contorno(A[0]);
    const b = contorno(B[0]);
    const m = enElCamino(A[0], B[0], 0.5).pts ?? [];
    expect(m).toHaveLength(a.length);
    m.forEach((v, i) => expect(v).toBeGreaterThanOrEqual(Math.min(a[i], b[i]) - 1e-6));
  });

  it("corre las marcas al marco del lugar que llega, también los arcos y los contornos", () => {
    const d = desplazada({ ...arco("1", 0, 1), pts: [0, 0, 10, 10] }, 5, -3);
    expect([d.x, d.y, d.cx, d.cy, d.pts]).toEqual([5, -3, 105, 97, [5, -3, 15, 7]]);
  });
});

describe("ordenar en vivo", () => {
  it("se ordenan las barras y las múltiples de una pregunta; lo demás dice por qué no", () => {
    expect(motivoSinOrdenar(bloqueDe("b_lab"), preguntas.get("L_sit"))).toBeNull();
    expect(motivoSinOrdenar({ ...bloqueDe("b_lab"), tipo: "multiple" }, preguntas.get("L_sit"))).toBeNull();
    expect(motivoSinOrdenar(bloqueDe("b_viv"), preguntas.get("V_viv"))).toBe(CAUSA_ORDEN_TIPO);
    expect(motivoSinOrdenar({ ...bloqueDe("b_lab"), tipo: "escala" })).toBe(CAUSA_ORDEN_ESCALA);
    expect(motivoSinOrdenar({ ...bloqueDe("b_lab"), tipo: "ranking" })).toBe(CAUSA_ORDEN_YA);
    expect(motivoSinOrdenar({ ...bloqueDe("b_lab"), tipo: "mapa_resultado" })).toBe(CAUSA_ORDEN_MAPA);
    expect(motivoSinOrdenar({ ...bloqueDe("b_lab"), aspecto: { orden: "mayor" } })).toBe(CAUSA_ORDEN_YA);
    expect(motivoSinOrdenar(bloqueDe("b_seg"), { opciones: [], ordinal: true })).toBe(CAUSA_ORDEN_ESCALA);
    expect(motivoSinOrdenar(bloqueDe("b_lab"), { opciones: [{ codigo: "1", etiqueta: "Sí" }] })).toBe(CAUSA_ORDEN_UNA_RESPUESTA);
    expect(motivoSinOrdenar(null)).toBe(CAUSA_ORDEN_TIPO);
  });

  it("el orden es una condición más del paso: se escribe igual vacío, cuenta como respuesta en vivo y no cambia el documento", () => {
    expect(limpioDeVivo({ ...SIN_VIVO, orden: false })).toEqual(SIN_VIVO);
    expect(hayVivo(conOrden(SIN_VIVO, true))).toBe(true);
    const paso: Paso = { ...PASO_DEL_GUION, disposicion: { tipo: "foco", clave: "u~b_lab" }, condiciones: conOrden(SIN_VIVO, true) };
    const e = escenaDelPaso(ctx, escena("s-vivienda"), paso, 1);
    const lab = e.tablero.paginas[0].bloques.find((b) => b.id === "b_lab");
    expect(lab?.aspecto.orden).toBe("mayor");
    expect(TABLERO_VIVO.paginas[0].bloques.find((b) => b.id === "b_lab")?.aspecto.orden).toBeUndefined();
    // Las mismas consultas: ordenar no pide otra cifra.
    const sin = escenaDelPaso(ctx, escena("s-vivienda"), { ...paso, condiciones: SIN_VIVO }, 1);
    const consultas = (x: typeof e) => resolverEscena(x.tablero, x.recorrido, x.escena).grupos.map((g) => JSON.stringify(g.pagina.bloques.map((b) => b.consulta)));
    expect(consultas(e)).toEqual(consultas(sin));
  });

  it("solo se dibujan ordenados los gráficos de la lista", () => {
    const { tablero } = dibujarOrdenados(TABLERO_VIVO, TABLERO_VIVO.recorridos[0], new Set(["b_pro"]));
    expect(tablero.paginas[0].bloques.filter((b) => b.aspecto.orden === "mayor").map((b) => b.id)).toEqual(["b_pro"]);
  });
});

describe("mismo gráfico comparado (gemelo)", () => {
  const gemelo = (comparar: string | null): Paso => ({ disposicion: { tipo: "gemelo", clave: "u~b_lab" }, condiciones: conComparar(SIN_VIVO, comparar), comparacion: null });

  it("dibuja el gráfico dos veces: a la izquierda sin comparar y a la derecha comparado, cada uno con su clave", () => {
    const e = escenaDelPaso(ctx, escena("s-vivienda"), gemelo("E_sex"), 1);
    expect(e.visibles).toEqual(["u~b_lab", "b~b_lab"]);
    expect(e.escena.composicion).toBe("dos-lado");
    expect(e.escena.encuadre.principal).toBeNull();
    const r = resolverEscena(e.tablero, e.recorrido, e.escena);
    expect(r.entradas.map((x) => [x.clave, x.comparado])).toEqual([["u~b_lab", false], ["b~b_lab", true]]);
    expect(e.titulo).toBe("Situación laboral");
    expect(claveGemela("b~x")).toBe("a~x");
  });

  it("sin pregunta con que comparar es el gráfico solo, en foco; y no se guarda como escena", () => {
    expect(escenaDelPaso(ctx, escena("s-vivienda"), gemelo(null), 1).paso.disposicion).toEqual({ tipo: "foco", clave: "u~b_lab" });
    const e = escenaDelPaso(ctx, escena("s-vivienda"), gemelo("E_sex"), 1);
    expect(causaDeNoGuardarElPaso(ctx, e)).toBe(CAUSA_GEMELO_NO_SE_GUARDA);
  });
});

describe("la fila de cifras se pone en foco (S4)", () => {
  it("es enfocable como un gráfico; una cifra sola, no", () => {
    const fila: Bloque = { ...bloqueDe("b_lab"), tipo: "fila_cifras", consulta: { ...(bloqueDe("b_lab").consulta as NonNullable<Bloque["consulta"]>), medida: "conteo", variables: [], items: [{ id: "i1", medida: "frecuencia", variables: ["L_sit"], codigo: "1" }] } };
    const entrada = { forma: null };
    expect(esEnfocable(fila, entrada)).toBe(true);
    expect(esEnfocable({ ...fila, tipo: "cifra" }, entrada)).toBe(false);
  });
});

describe("el hilo con el orden, el gemelo y volver al total", () => {
  const n: NombresDelHilo = { grafico: () => "Situación laboral", pregunta: (v) => (v === "E_sex" ? "Sexo" : v), opcion: (_v, c) => c, grupo: () => null };
  const foco: Paso = { ...PASO_DEL_GUION, disposicion: { tipo: "foco", clave: "u~b_lab" } };

  it("rotula ordenar, el orden original y el gemelo", () => {
    const ordenado: Paso = { ...foco, condiciones: conOrden(SIN_VIVO, true) };
    expect(rotuloDelCambio(foco, ordenado, n)).toBe(ROTULO_DEL_ORDEN);
    expect(rotuloDelCambio(ordenado, foco, n)).toBe("Orden original");
    const g = pasoGemelo(foco, "u~b_lab", "E_sex", (c) => c);
    expect("causa" in g).toBe(false);
    if (!("causa" in g)) expect(rotuloDelCambio(foco, g, n)).toBe("Mismo gráfico por sexo");
  });

  it("el gemelo compara por la pregunta que se compara o por la última del hilo; sin ninguna, dice por qué", () => {
    expect(pasoGemelo(foco, "u~b_lab", null, (c) => c)).toEqual({ causa: CAUSA_GEMELO_SIN_PREGUNTA });
    let h = crearHilo("s");
    h = poner(h, { ...foco, condiciones: conComparar(SIN_VIVO, "E_niv") });
    h = poner(h, { ...foco, condiciones: SIN_VIVO });
    expect(ultimaComparacion(h)).toBe("E_niv");
    const g = pasoGemelo({ ...foco, condiciones: conComparar(SIN_VIVO, "E_sex") }, "u~b_lab", "E_niv", (c) => c);
    expect("causa" in g ? null : g.condiciones.comparar).toBe("E_sex");
  });

  it("volver al total quita comparación, filtros, resaltado, tarjeta, orden y raya; lo traído se queda", () => {
    const c = { filtro: [{ variable: "E_sex", codigo: "2" }], comparar: "E_niv", traidos: [{ id: "envivo_1", variable: "V_viv" }], orden: true, resaltada: { bloque: "b_lab", variable: "L_sit", codigo: "1" }, conTotal: true };
    expect(hayAlgoQueQuitar(c)).toBe(true);
    const t = condicionesAlTotal(c);
    expect(t).toEqual({ filtro: [], comparar: null, traidos: [{ id: "envivo_1", variable: "V_viv" }] });
    expect(hayAlgoQueQuitar(t)).toBe(false);
    expect(hayAlgoQueQuitar({ ...SIN_VIVO, orden: true })).toBe(true);
  });
});

describe("el gráfico a la vista recibe el foco del teclado", () => {
  it("su nombre dice la pregunta y qué hace Intro, sin doble signo", () => {
    expect(nombreDelGrafico("¿Cuál describe mejor su situación laboral actual?")).toBe("¿Cuál describe mejor su situación laboral actual? Intro abre sus herramientas.");
    expect(nombreDelGrafico("Vivienda")).toBe("Vivienda. Intro abre sus herramientas.");
    expect(nombreDelGrafico("  ")).toBe("Gráfico. Intro abre sus herramientas.");
  });
});

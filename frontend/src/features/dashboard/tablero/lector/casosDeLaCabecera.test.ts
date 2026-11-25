/**
 * Casos de la cabecera, revisión metodológica del 2026-11-24 (M5, M6 y M7). La app y el tablero publicado dicen lo
 * mismo en los cuatro casos: filtro normal, filtro que no aplica a la base de la página, estado sin ningún caso y
 * sin dato. Solo un conteo de casos sin preguntas y de la base de la página dice "con el filtro".
 */
import { describe, expect, it } from "vitest";
import { bloqueDePrueba, resultadoDePrueba } from "../bloques/pruebaDeBloques";
import type { CargaDeBloque } from "../modelo/contratoVista";
import type { Pagina, Resultado } from "../modelo/tipos";
import { casosDelEstudioEnLaPagina, casosDelFiltro, casosDelEstudioEnLaFuente, textoDeCasosEnLaCabecera } from "./publicado/casosDelLector";
import { CLAVE_CASOS_DEL_FILTRO, casosDeLaRespuesta } from "./useCasosDelFiltro";
import { tableroVacio } from "../modelo/normalizar";
import { baseDePagina } from "../modelo/bases";
import { fuentesDelConteo } from "../../../../visor-tablero/casosConFiltroDelPaquete";

const mujer = [{ variable: "E2_sex", codigo: "2" }];
const casos = bloqueDePrueba("cifra", { medida: "conteo", variables: [] }, { titulo: "Casos" }, "casos");
const pagina = (bloques = [casos]): Pagina => ({ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques });
const conteo = (n: number, corte = mujer, variables: string[] = []): CargaDeBloque => {
  const r = resultadoDePrueba("conteo", n, [["casos", "Casos", n, n, "publicable", null]], corte);
  return { estado: "listo", resultado: { ...r, variables } };
};

describe("M6: solo un conteo de casos sin preguntas y de la base de la página", () => {
  it("un conteo de los que respondieron una pregunta no es el de los casos con el filtro", () => {
    const deP5 = bloqueDePrueba("cifra", { medida: "conteo", variables: ["P5"] }, {}, "p5");
    expect(casosDelFiltro(pagina([deP5]), { p5: conteo(538, mujer, ["P5"]) }, mujer)).toBeNull();
    expect(casosDelEstudioEnLaPagina(pagina([deP5]), { p5: conteo(1100, [], ["P5"]) })).toBeNull();
  });

  it("un conteo de otra base no presta su número", () => {
    const otra = bloqueDePrueba("cifra", { medida: "conteo", variables: [], base_datos: "docentes" }, {}, "otra");
    expect(casosDelFiltro(pagina([otra]), { otra: conteo(88) }, mujer)).toBeNull();
  });

  it("el publicado no pide prestado el conteo de una pregunta a otra página", () => {
    const deP5 = bloqueDePrueba("cifra", { medida: "conteo", variables: ["P5"] }, {}, "p5");
    const abierta = pagina([deP5]);
    const t = { ...tableroVacio(), paginas: [abierta] };
    expect(fuentesDelConteo(t, null, abierta, baseDePagina(t, abierta), null, mujer)).toEqual([]);
    const conCasos = pagina([deP5, casos]);
    const t2 = { ...tableroVacio(), paginas: [conCasos] };
    expect(fuentesDelConteo(t2, null, conCasos, baseDePagina(t2, conCasos), null, mujer).map((p) => p.bloques[0].id)).toEqual(["casos"]);
  });

  it("una fila de cifras (conteo con ítems) no es el conteo de casos", () => {
    const fila = bloqueDePrueba("fila_cifras", { medida: "conteo", variables: [], items: [{ id: "i1", medida: "conteo", variables: [], codigo: null }] }, {}, "fila");
    expect(casosDelFiltro(pagina([fila]), { fila: conteo(640) }, mujer)).toBeNull();
  });

  it("el conteo de casos sí, y con el estado sin ningún caso en modo aviso dice 0", () => {
    expect(casosDelFiltro(pagina(), { casos: conteo(640) }, mujer)).toBe(640);
    const vacio = resultadoDePrueba("conteo", 0, [], mujer);
    const sinCasos: Resultado = { ...vacio, variables: [], avisos: [{ codigo: "sin_casos", mensaje: "", etiquetas: [], codigos: [], casos: null }] };
    expect(casosDelFiltro(pagina(), { casos: { estado: "listo", resultado: sinCasos } }, mujer)).toBe(0);
  });
});

const respuesta = (r: Partial<Resultado> & { celdas: Resultado["celdas"] }) => ({ consultas: { [CLAVE_CASOS_DEL_FILTRO]: { ...resultadoDePrueba("conteo", 1, [], mujer), variables: [], ...r } } });
const celda = (valor: number) => ({ codigo: "casos", etiqueta: "Casos", segmento_codigo: null, segmento_etiqueta: null, valor, n: valor, denominador: valor, estado: "publicable" as const, estado_crudo: null, valor_total: null, diferencia: null });

describe("M7: la cifra del motor solo vale si el corte es el filtro pedido", () => {
  it("filtro normal: la cifra", () => {
    expect(casosDeLaRespuesta(respuesta({ corte: mujer, celdas: [celda(641)] }), mujer)).toBe(641);
  });

  it("el filtro no aplica a la base de la página: sin cifra, aunque el motor publique el total", () => {
    const aviso = { codigo: "filtro_no_aplica", mensaje: "", etiquetas: [], codigos: [], casos: null };
    expect(casosDeLaRespuesta(respuesta({ corte: [], celdas: [celda(1283)], avisos: [aviso] }), mujer)).toBeNull();
    // Sin el aviso, un corte distinto del pedido tampoco es la cifra del filtro.
    expect(casosDeLaRespuesta(respuesta({ corte: [], celdas: [celda(1283)] }), mujer)).toBeNull();
  });

  it("un estado sin ningún caso en modo aviso dice 0, como el paquete", () => {
    const aviso = { codigo: "sin_casos", mensaje: "", etiquetas: [], codigos: [], casos: null };
    expect(casosDeLaRespuesta(respuesta({ corte: mujer, base: 0, celdas: [], avisos: [aviso] }), mujer)).toBe(0);
  });

  it("sin dato: sin cifra", () => {
    expect(casosDeLaRespuesta({ consultas: {} }, mujer)).toBeNull();
  });
});

describe("M7: el mismo texto en la app y en el publicado", () => {
  const filtro = ["Sexo, Mujer"];
  it("los cuatro casos", () => {
    expect(textoDeCasosEnLaCabecera(1283, { estado: "listo", casos: 641 }, null, filtro)).toBe("1,283 casos en el estudio, 641 casos con el filtro");
    expect(textoDeCasosEnLaCabecera(1283, { estado: "listo", casos: null }, null, filtro)).toBe("Filtro: Sexo, Mujer");
    expect(textoDeCasosEnLaCabecera(1283, { estado: "listo", casos: 0 }, null, filtro)).toBe("1,283 casos en el estudio, 0 casos con el filtro");
    expect(textoDeCasosEnLaCabecera(1283, { estado: "sin_filtro" }, null, [])).toBe("1,283 casos en el estudio");
  });
});

describe("M5: casos en el estudio con la definición del paquete (sin ponderar, peso mayor que 0)", () => {
  it("con un peso que tiene ceros, 355 y no 1,283", () => {
    expect(casosDelEstudioEnLaFuente({ cuentan: 1283, con_peso: 355 })).toBe(355);
    // Forma del motor corregido (2026-11-24): `cuentan` ya es el conteo con peso mayor que 0.
    expect(casosDelEstudioEnLaFuente({ cuentan: 355, con_peso: 355 })).toBe(355);
    expect(casosDelEstudioEnLaFuente({ cuentan: 1283, con_peso: 1283 })).toBe(1283);
  });
});

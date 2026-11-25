/**
 * Una escena guardada que compara se ve comparada con la misma regla que en vivo (contrato comparar-guardar-publicar,
 * 3.1 y test 6 de 11.1): la batería, la media, la fila mixta y las líneas también fuera de responder en vivo, con la
 * forma y los grupos que guarda cada entrada (2.5) y los grupos contados con el corte de la escena (M9).
 */
import { describe, expect, it } from "vitest";

import type { GrupoEnumerado } from "../bloques/comparado/porPartes";
import { ponerComparar } from "../modelo/operacionesDeEscenas";
import type { Bloque, Consulta, EntradaDeEncuadre, Escena, Filtro, Tablero } from "../modelo/tipos";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { conCargasPorPartes, resolverEscena } from "./entradas";
import { entradasConLasElecciones, escenaConEleccion, eleccionesDeLaEscena } from "./guardarPaso";
import { FUERA_DEL_CORTE, type GruposDe } from "./pedidoComparado";

const t0 = tableroDePrueba();
const r = t0.recorridos[0];
const q = (c: Partial<Consulta>): Consulta => ({ medida: "frecuencia", variables: ["A7_trust"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null, ...c });
const bloque = (id: string, tipo: Bloque["tipo"], consulta: Consulta): Bloque => ({ id, tipo, posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta, aspecto: {}, interaccion: {}, animacion: {} });
const PROPIOS: Bloque[] = [
  bloque("x_bateria", "escala", q({ variables: ["A9", "A10", "A11"] })),
  bloque("x_media", "cifra", q({ medida: "media", variables: ["E1_edad"] })),
  bloque("x_lineas", "lineas", q({ medida: "promedio", variables: ["A9"], cruce: "E3_tramo" })),
];
const t: Tablero = { ...t0, paginas: t0.paginas.map((p, i) => (i === 0 ? { ...p, bloques: [...p.bloques, ...PROPIOS] } : p)) };
const pagina = t.paginas[0].id;

const SEXO: GrupoEnumerado[] = [
  { codigo: "1", etiqueta: "Hombre", n: 640 },
  { codigo: "2", etiqueta: "Mujer", n: 655 },
  { codigo: "3", etiqueta: "Otro", n: 30 },
];
const entrada = (b: string, extra: Partial<EntradaDeEncuadre> = {}): EntradaDeEncuadre => ({ bloque: b, lado: null, filtro: [], forma: null, item: null, tramo: null, comparar_forma: null, comparar_grupos: null, ...extra });
const escena = (bloques: EntradaDeEncuadre[], filtro: Filtro[] = []): Escena => {
  const base = r.pasos.find((p) => p.escena?.clase === null && p.escena.composicion !== "comparacion")?.escena;
  if (!base) throw new Error("falta una escena de bloques en el tablero de prueba");
  return { ...base, id: "e_guardada", composicion: bloques.length === 1 ? "uno-ancho" : "dos-lado", encuadre: { pagina, bloques, principal: null }, elementos: [], estado: { filtro, resaltada: null, comparar: "E2_sex", diferencias: null } };
};

describe("una escena guardada se ve comparada con la regla de responder en vivo", () => {
  const cortes: (readonly Filtro[])[] = [];
  const gruposDe: GruposDe = (variable, corte) => {
    cortes.push(corte);
    return variable === "E2_sex" ? SEXO : variable === "E3_tramo" ? [{ codigo: "1", etiqueta: "18 a 29", n: 300 }] : null;
  };

  it("batería, media, fila mixta y líneas: comparadas sin estar en vivo", () => {
    const e = escena([entrada("x_bateria"), entrada("x_media")]);
    const x = resolverEscena(t, r, e, { gruposDe });
    const [bateria, media] = x.entradas;
    expect(bateria.comparado).toBe(true);
    expect(bateria.vista?.consulta).toMatchObject({ medida: "cruce", cruce: "E2_sex", variables: ["A9", "A10", "A11"] });
    expect(media.comparado).toBe(true);
    expect(media.porPartes?.via).toBe("grupos");
    expect(media.porPartes?.partes.map((p) => p.clave)).toEqual(["1", "2", "3"]);
    const y = resolverEscena(t, r, escena([entrada("b_cifras"), entrada("x_lineas")]), { gruposDe });
    expect(y.entradas.map((z) => [z.comparado, z.porPartes?.via])).toEqual([
      [true, "items"],
      [true, "grupos"],
    ]);
  });

  it("los grupos guardados en la entrada se piden; la forma guardada llega a la entrada", () => {
    const e = escena([entrada("x_media", { comparar_grupos: ["1", "3"], comparar_forma: "lista" })]);
    const [media] = resolverEscena(t, r, e, { gruposDe }).entradas;
    expect(media.porPartes?.partes.map((p) => p.clave)).toEqual(["1", "3"]);
    expect(media.eleccion).toEqual({ variable: "E2_sex", forma: "lista", grupos: ["1", "3"] });
    // En vivo, la elección del lector se impone a la guardada; una vacía vuelve a la automática y a los de partida.
    const viva = resolverEscena(t, r, e, { gruposDe, elecciones: { "u~x_media": { variable: "E2_sex", forma: null, grupos: null } } }).entradas[0];
    expect(viva.eleccion ?? null).toBeNull();
    expect(viva.porPartes?.partes.map((p) => p.clave)).toEqual(["1", "2", "3"]);
  });

  it("por el cruce, los grupos se eligen con los casos contados con el filtro de la escena (M9)", () => {
    cortes.length = 0;
    // `b_informacion` no tiene filtro fijo: con él y el de la escena, el cruce ya no admitiría la pregunta de comparar.
    const e = escena([entrada("b_informacion")], [{ variable: "M5_district", codigo: "sjl" }]);
    const [barras] = resolverEscena(t, r, e, { gruposDe }).entradas;
    expect(barras.elegidos).toEqual(["1", "2", "3"]);
    expect(cortes).toContainEqual([{ variable: "M5_district", codigo: "sjl" }]);
  });

  it("mientras llegan los grupos la entrada queda cargando; con otro corte que el guardado, el gráfico entero dice que no está", () => {
    const e = escena([entrada("x_media")]);
    const espera = resolverEscena(t, r, e, { gruposDe: () => undefined });
    expect(espera.entradas[0]).toMatchObject({ comparado: true, esperaGrupos: true });
    expect(conCargasPorPartes(espera, {})["~por-partes"]?.["u~x_media"]).toEqual({ estado: "cargando" });
    const fuera = resolverEscena(t, r, e, { gruposDe: () => FUERA_DEL_CORTE });
    expect(fuera.entradas[0]).toMatchObject({ comparado: true, sinEsteCorte: true });
    // El Total se sigue pidiendo, pero el gráfico no lo dibuja suelto: su carga es la de "no disponible con este filtro".
    expect(conCargasPorPartes(fuera, {})["~por-partes"]?.["u~x_media"]).toEqual({ estado: "no_publicado", causa: "filtro" });
  });

  it("un paquete anterior se ve como se veía: solo por el cruce", () => {
    const x = resolverEscena(t, r, escena([entrada("x_bateria"), entrada("x_media")]), { reglaAnterior: true });
    expect(x.entradas.map((z) => [z.comparado, z.sinComparar])).toEqual([
      [false, "varias_preguntas"],
      [false, "medida"],
    ]);
  });
});

describe("guardar la forma y los grupos en la entrada", () => {
  it("guardar escribe la elección en vivo, el mapa de calor girado como calor y la automática en null", () => {
    const bloques = [entrada("x_media"), entrada("b_confianza", { comparar_forma: "puntos" })];
    const out = entradasConLasElecciones(bloques, "E2_sex", "E2_sex", { "u~x_media": { variable: "E2_sex", forma: "calorGirado", grupos: ["1", "2"] } });
    expect(out.map((x) => [x.comparar_forma, x.comparar_grupos])).toEqual([
      ["calor", ["1", "2"]],
      ["puntos", null],
    ]);
    // Con otra pregunta de comparar que la del guion, lo guardado se suelta.
    expect(entradasConLasElecciones(bloques, "M3_edu", "E2_sex").map((x) => [x.comparar_forma, x.comparar_grupos])).toEqual([
      [null, null],
      [null, null],
    ]);
  });

  it("Armar escribe sobre la entrada y lee lo guardado", () => {
    const e = escenaConEleccion(escena([entrada("x_media")]), "u~x_media", { variable: "E2_sex", forma: "lista", grupos: null });
    expect(e.encuadre.bloques[0]).toMatchObject({ comparar_forma: "lista", comparar_grupos: null });
    expect(eleccionesDeLaEscena(e)).toEqual({ "u~x_media": { variable: "E2_sex", forma: "lista", grupos: null } });
  });

  it("cambiar la pregunta de comparar suelta la forma y los grupos guardados", () => {
    const e = escena([entrada("x_media", { comparar_forma: "lista", comparar_grupos: ["1", "2"] })]);
    expect(ponerComparar(e, "M3_edu").encuadre.bloques[0]).toMatchObject({ comparar_forma: null, comparar_grupos: null });
    expect(ponerComparar(e, "E2_sex").encuadre.bloques[0]).toMatchObject({ comparar_forma: "lista", comparar_grupos: ["1", "2"] });
  });
});

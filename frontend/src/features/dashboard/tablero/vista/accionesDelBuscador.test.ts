/**
 * El buscador "Preguntar" (contrato de escenas, 4.1): lo que ofrece, lo que ve desactivado con su causa y cómo se
 * busca. Escribir no pide nada: las acciones se arman sin el motor.
 */
import { describe, expect, it } from "vitest";

import { ESCENAS_VIVAS, FUENTE_VIVA, TABLERO_VIVO } from "../arnes/vivoDelArnes";
import { rotuloPropioDelFiltro } from "../modelo/bases";
import { conComparar, conFiltro, conTraido, preguntasEnVivo, SIN_VIVO, type ContextoEnVivo } from "../modelo/consultasEnVivo";
import type { Escena, Tablero } from "../modelo/tipos";
import { accionesDelBuscador, buscarAcciones, CAUSA_BASE, LARGO_EN_DOS_LINEAS, primeraActiva, siguienteActiva, textosDistintos, type AccionDelBuscador } from "./accionesDelBuscador";

const preguntas = new Map(preguntasEnVivo(FUENTE_VIVA.variables, (v) => rotuloPropioDelFiltro(TABLERO_VIVO, v) ?? "").map((p) => [p.variable, p]));
const ctxDe = (t: Tablero = TABLERO_VIVO, activa: string | null = null): ContextoEnVivo => ({
  tablero: t,
  recorrido: t.recorridos[0],
  activa,
  preguntas,
  nombreDe: (b) => preguntas.get(b.consulta?.variables[0] ?? "")?.nombre ?? b.id,
});
const escena = (id: string): Escena => ESCENAS_VIVAS.find((e) => e.id === id) as Escena;
const laboral = escena("s-laboral");
const textos = (l: readonly AccionDelBuscador[]) => l.map((a) => a.texto);

describe("lo que ofrece el buscador", () => {
  it('"mujer" ofrece "Sexo: Mujer" para filtrar', () => {
    const r = buscarAcciones(accionesDelBuscador(ctxDe(), laboral, SIN_VIVO), "mujer");
    expect(r.map((a) => [a.grupo, a.texto])).toEqual([["Filtrar", "Sexo: Mujer"]]);
    expect(r[0].causa).toBeNull();
  });

  it('"comparar nivel" ofrece comparar por Nivel educativo; "traer seguridad", el gráfico con su enunciado', () => {
    const acciones = accionesDelBuscador(ctxDe(), laboral, SIN_VIVO);
    expect(buscarAcciones(acciones, "comparar nivel").map((a) => [a.grupo, a.texto])).toEqual([["Comparar por", "Nivel educativo"]]);
    const traer = buscarAcciones(acciones, "traer seguridad");
    expect(traer.map((a) => [a.grupo, a.texto, a.detalle])).toEqual([["Traer un gráfico", "Seguridad", "Me siento seguro al caminar por mi barrio de noche."]]);
  });

  it("no ofrece comparar un gráfico por su propia pregunta ni traer lo que ya está en la escena", () => {
    const acciones = accionesDelBuscador(ctxDe(), laboral, SIN_VIVO);
    expect(acciones.some((a) => a.grupo === "Comparar por" && a.texto === "Situación laboral")).toBe(false);
    expect(acciones.some((a) => a.grupo === "Traer un gráfico" && a.texto === "Situación laboral")).toBe(false);
  });

  it("sin nada en vivo no hay acciones del guion; con algo en vivo, volver, guardar y quitar lo hecho", () => {
    expect(accionesDelBuscador(ctxDe(), laboral, SIN_VIVO).some((a) => a.grupo === "Guion")).toBe(false);
    const vivo = conComparar(conFiltro(SIN_VIVO, { variable: "E_sex", codigo: "2" }), "E_niv");
    const guion = accionesDelBuscador(ctxDe(), laboral, vivo).filter((a) => a.grupo === "Guion");
    expect(textos(guion)).toEqual(["Volver a la escena", "Guardar como escena", "Quitar el filtro Sexo: Mujer", "Quitar la comparación por nivel educativo"]);
  });

  it("comparar por la pregunta que filtra quita el filtro; si filtra la escena guardada, no se ofrece", () => {
    const vivo = conFiltro(SIN_VIVO, { variable: "E_sex", codigo: "2" });
    const a = accionesDelBuscador(ctxDe(), laboral, vivo).find((x) => x.clave === "comparar:E_sex")!;
    expect([a.texto, a.detalle, a.causa]).toEqual(["Sexo", "Mujer frente a las demás opciones, sin el filtro", null]);
    expect(a.hecho).toMatchObject({ estado: { filtro: [], comparar: "E_sex" } });
    // Al revés: filtrar por la pregunta que compara quita la comparación.
    expect(conFiltro(conComparar(SIN_VIVO, "E_sex"), { variable: "E_sex", codigo: "2" })).toMatchObject({ comparar: null, filtro: [{ variable: "E_sex", codigo: "2" }] });
    const guardada = { ...laboral, estado: { ...laboral.estado, filtro: [{ variable: "E_sex", codigo: "2" }] } };
    expect(accionesDelBuscador(ctxDe(), guardada, SIN_VIVO).some((x) => x.clave === "comparar:E_sex")).toBe(false);
  });

  it("una escena con clase no ofrece nada", () => {
    expect(accionesDelBuscador(ctxDe(), escena("s-portada"), SIN_VIVO)).toEqual([]);
  });

  it("los filtros que declara el tablero van delante", () => {
    const filtrar = accionesDelBuscador(ctxDe(), laboral, SIN_VIVO).filter((a) => a.grupo === "Filtrar");
    expect(filtrar[0].texto.startsWith("Distrito:")).toBe(true);
  });

  it("en modo estricto solo se filtra y compara por lo declarado", () => {
    const estricto: Tablero = { ...TABLERO_VIVO, proteccion: "estricta" };
    const acciones = accionesDelBuscador(ctxDe(estricto), laboral, SIN_VIVO);
    expect(acciones.filter((a) => a.grupo === "Filtrar").every((a) => a.texto.startsWith("Distrito:"))).toBe(true);
    expect(textos(acciones.filter((a) => a.grupo === "Comparar por"))).toEqual(["Distrito"]);
  });
});

describe("lo que queda fuera se ve con su causa", () => {
  it("con un filtro y la comparación, filtrar por otra pregunta pasa el tope", () => {
    const vivo = conComparar(conFiltro(SIN_VIVO, { variable: "E_sex", codigo: "2" }), "E_niv");
    const [a] = buscarAcciones(accionesDelBuscador(ctxDe(), laboral, vivo), "villa aurora");
    expect(a.causa).toBe("Para filtrar quita un filtro o la comparación: una cifra admite dos preguntas entre filtros y comparación");
  });

  it("con dos filtros, comparar por otra pregunta pasa el tope", () => {
    const vivo = conFiltro(conFiltro(SIN_VIVO, { variable: "E_sex", codigo: "2" }), { variable: "E_dist", codigo: "1" });
    const [a] = buscarAcciones(accionesDelBuscador(ctxDe(), laboral, vivo), "comparar nivel");
    expect(a.causa).toBe("Para comparar quita un filtro: una cifra admite dos preguntas entre filtros y comparación");
  });

  it("un bloque de una hija de repeats que no es la activa no se compara", () => {
    const otraBase: Tablero = { ...TABLERO_VIVO, paginas: TABLERO_VIVO.paginas.map((p) => ({ ...p, base_datos: "hija" })) };
    const [a] = buscarAcciones(accionesDelBuscador({ ...ctxDe(otraBase, "madre"), sinCruce: new Set(["hija"]) }, laboral, SIN_VIVO), "comparar nivel");
    expect(a.causa).toBe(CAUSA_BASE);
  });

  it("un bloque de otra base que no es hija de repeats se compara con su configuración", () => {
    const otraBase: Tablero = { ...TABLERO_VIVO, paginas: TABLERO_VIVO.paginas.map((p) => ({ ...p, base_datos: "docentes" })) };
    const [a] = buscarAcciones(accionesDelBuscador({ ...ctxDe(otraBase, "estudiantes"), sinCruce: new Set(["hija"]) }, laboral, SIN_VIVO), "comparar nivel");
    expect(a.causa).toBeNull();
  });

  it("con cuatro gráficos no se trae un quinto", () => {
    let vivo = SIN_VIVO;
    for (const v of ["S_seg", "C_vec", "M_ser"]) vivo = conTraido(vivo, v);
    const [a] = buscarAcciones(accionesDelBuscador(ctxDe(), laboral, vivo), "traer principal problema");
    expect(a.causa).toBe("Una escena muestra hasta cuatro gráficos");
  });
});

describe("la búsqueda y el cursor", () => {
  it("sin escribir: pocas de cada grupo", () => {
    const r = buscarAcciones(accionesDelBuscador(ctxDe(), laboral, SIN_VIVO), "");
    expect(r.filter((a) => a.grupo === "Filtrar")).toHaveLength(12);
    expect(r.filter((a) => a.grupo === "Traer un gráfico").length).toBeLessThanOrEqual(4);
  });

  it("sin tildes ni mayúsculas", () => {
    expect(textos(buscarAcciones(accionesDelBuscador(ctxDe(), laboral, SIN_VIVO), "SAN ANDRES"))).toEqual(["Distrito: San Andrés"]);
  });

  it("el cursor salta las desactivadas", () => {
    const l = [
      { clave: "a", causa: null },
      { clave: "b", causa: "no" },
      { clave: "c", causa: null },
    ] as AccionDelBuscador[];
    expect(primeraActiva(l)).toBe(0);
    expect(siguienteActiva(l, 0, 1)).toBe(2);
    expect(siguienteActiva(l, 2, 1)).toBe(0);
    expect(siguienteActiva(l, 0, -1)).toBe(2);
  });
});

describe("nombres de pregunta en el buscador (revisión del 2026-11-23)", () => {
  // Sin rótulos propios: el buscador cae al enunciado, como en un estudio recién cargado.
  const sinRotulos = new Map(preguntasEnVivo(FUENTE_VIVA.variables, () => "").map((p) => [p.variable, p]));
  const ctxSinRotulos: ContextoEnVivo = { ...ctxDe(), preguntas: sinRotulos, nombreDe: (b) => sinRotulos.get(b.consulta?.variables[0] ?? "")?.nombre ?? b.id };

  it("sin rótulo propio, comparar y traer muestran el enunciado completo, no su recorte a media frase", () => {
    const acciones = accionesDelBuscador(ctxSinRotulos, laboral, SIN_VIVO);
    const comparar = textos(acciones.filter((a) => a.grupo === "Comparar por"));
    expect(comparar).toContain("Nivel educativo alcanzado");
    expect(comparar).toContain("Distrito de residencia");
    const traer = acciones.filter((a) => a.grupo === "Traer un gráfico");
    expect(traer.map((a) => a.texto)).toContain("Los servicios municipales atienden las necesidades de mi barrio.");
    // El texto ya es el enunciado: no se repite debajo.
    expect(traer.every((a) => a.detalle === undefined)).toBe(true);
  });

  it("dos enunciados largos que se verían iguales en dos líneas se distinguen; los demás quedan enteros", () => {
    const comun = "En comparación con el año pasado, ¿cree que los mensajes que circulan en redes sociales sobre las personas refugiadas";
    const a = `${comun} han aumentado en su distrito?`;
    const b = `${comun} han cambiado en el país?`;
    const corto = "¿En qué distrito vive actualmente?";
    expect(comun.length).toBeGreaterThan(LARGO_EN_DOS_LINEAS);
    const r = textosDistintos([a, b, corto]);
    expect(new Set(r).size).toBe(3);
    expect(r[0]).not.toBe(r[1]);
    expect(r[0]).toMatch(/distrito\?$/);
    expect(r[1]).toMatch(/país\?$/);
    expect(r[2]).toBe(corto);
    // Un enunciado largo que no choca con otro va entero (la hoja lo corta al final de la segunda línea).
    expect(textosDistintos([a, corto])).toEqual([a, corto]);
  });
});

import { describe, expect, it } from "vitest";
import { contextosDePagina, listasConLasComparadas, type ListaDePregunta, type ListasDePreguntas } from "./contratoVista";
import { tableroVacio } from "./normalizar";
import type { Bloque } from "./tipos";

const acuerdo: ListaDePregunta = { lista: "acuerdo", escala: true, opciones: ["1", "2", "3", "8"], noSustantivas: ["8"] };
const deDocentes: ListasDePreguntas = { q1: acuerdo };
const deEstudiantes: ListasDePreguntas = { q1: acuerdo, q7: acuerdo };

function comparado(id: string, variable: string, bases: string[]): Bloque {
  return {
    id,
    tipo: "escala",
    posicion: { col: 0, fila: 0, ancho: 6, alto: 8 },
    consulta: { medida: "frecuencia", variables: [], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null, comparar_bases: bases.map((b) => ({ base_datos: b, variable })) },
    aspecto: {},
    interaccion: {},
    animacion: {},
  } as unknown as Bloque;
}

describe("listas de un bloque que compara bases", () => {
  it("toma la lista de la pregunta comparada de su base cuando la base de la página no la tiene", () => {
    const l = listasConLasComparadas(deDocentes, comparado("b1", "q7", ["Estudiantes", "Posgrado"]), { Docentes: deDocentes, Estudiantes: deEstudiantes });
    expect(l?.q7).toEqual(acuerdo);
    expect(l?.q7?.noSustantivas).toEqual(["8"]);
  });

  it("no reemplaza la lista de la base de la página ni toca un bloque que no compara", () => {
    const propia: ListaDePregunta = { ...acuerdo, lista: "propia" };
    expect(listasConLasComparadas({ q1: propia }, comparado("b1", "q1", ["Estudiantes"]), { Estudiantes: deEstudiantes })?.q1).toBe(propia);
    const suelto = { ...comparado("b2", "q7", []), consulta: { ...comparado("b2", "q7", []).consulta!, comparar_bases: undefined } } as unknown as Bloque;
    expect(listasConLasComparadas(deDocentes, suelto, { Estudiantes: deEstudiantes })).toBe(deDocentes);
  });

  it("dos bloques con las mismas bases y otra pregunta no comparten el contexto", () => {
    const tablero = tableroVacio();
    const contexto = contextosDePagina({ tablero, filtro: [], modo: "lamina", movimientoReducido: true, bases: { activa: "Docentes", varias: true, listas: { Docentes: deDocentes, Estudiantes: deEstudiantes } } });
    expect(contexto(comparado("b1", "q1", ["Estudiantes"])).listas?.q7).toBeUndefined();
    expect(contexto(comparado("b2", "q7", ["Estudiantes"])).listas?.q7).toEqual(acuerdo);
  });
});

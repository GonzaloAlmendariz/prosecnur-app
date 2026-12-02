import { describe, expect, it } from "vitest";

import { normalizarConfigTelefonica, type DefinicionEstandar, type StatusDelBarrido } from "../../../api/materialTelefonica";
import {
  agregarOperador,
  agruparPorClase,
  avisoDeDefinicion,
  claseDelDestino,
  completarConEstandar,
  definirStatus,
  idDeColumna,
  moverDeClase,
  porCompletarConEstandar,
  quitarOperador,
  renombrarOperador,
} from "./modeloOrigen";

const CATALOGO: StatusDelBarrido[] = [
  { codigo: "no_barrido", status: "No barrido", clase: "pendiente", definicion: "Casos sin contactar, sin intentos de llamada." },
  { codigo: "efectivo", status: "Efectivo", clase: "efectiva", definicion: "Encuestas realizadas." },
  { codigo: "rechazo", status: "Rechazo", clase: "rechazo", definicion: "" },
  { codigo: "apagado", status: "Apagado", clase: "no_contacto", definicion: "" },
  { codigo: "colgo_corto", status: "Colgó / Cortó la llamada", clase: "pendiente", definicion: "Colgó a la mitad." },
];

describe("status del barrido por clase", () => {
  it("agrupa en las cinco clases con el número de orden de la lista completa", () => {
    const g = agruparPorClase(CATALOGO);
    expect(g.pendiente.map((s) => [s.orden, s.status])).toEqual([[1, "No barrido"], [5, "Colgó / Cortó la llamada"]]);
    expect(g.efectiva.map((s) => s.orden)).toEqual([2]);
    expect(g.invalido).toEqual([]);
  });

  it("mover de clase cambia sólo la clase y conserva el orden del catálogo", () => {
    const nuevo = moverDeClase(CATALOGO, "colgo_corto", "rechazo");
    expect(nuevo?.map((s) => s.codigo)).toEqual(CATALOGO.map((s) => s.codigo));
    expect(nuevo?.find((s) => s.codigo === "colgo_corto")?.clase).toBe("rechazo");
    expect(nuevo?.filter((s, i) => s.clase !== CATALOGO[i].clase)).toHaveLength(1);
  });

  it("mover de clase conserva la definición de cada status", () => {
    const nuevo = moverDeClase(CATALOGO, "apagado", "rechazo");
    expect(nuevo?.map((s) => s.definicion)).toEqual(CATALOGO.map((s) => s.definicion));
    // Lo que agrega la vista (el orden) no viaja al PUT.
    const conOrden = agruparPorClase(CATALOGO).pendiente;
    expect(Object.keys(moverDeClase(conOrden, "no_barrido", "efectiva")?.[0] ?? {}).sort()).toEqual(["clase", "codigo", "definicion", "status"]);
  });

  it("no hay nada que guardar si la clase es la misma o el código no existe", () => {
    expect(moverDeClase(CATALOGO, "efectivo", "efectiva")).toBeNull();
    expect(moverDeClase(CATALOGO, "no_existe", "rechazo")).toBeNull();
  });

  it("el destino es la columna o la clase de la tarjeta sobre la que se suelta", () => {
    expect(claseDelDestino(idDeColumna("invalido"), CATALOGO)).toBe("invalido");
    expect(claseDelDestino("apagado", CATALOGO)).toBe("no_contacto");
    expect(claseDelDestino("clase:otra", CATALOGO)).toBeNull();
    expect(claseDelDestino("nadie", CATALOGO)).toBeNull();
  });

  it("lee el catálogo con su clase como lo serializa R y una clase desconocida cae en pendiente", () => {
    const c = normalizarConfigTelefonica({ status: [{ codigo: ["efectivo"], status: ["Efectivo"], clase: ["efectiva"] }, { codigo: "x", status: "X", clase: "rara" }] });
    expect(c.status).toEqual([{ codigo: "efectivo", status: "Efectivo", clase: "efectiva", definicion: "" }, { codigo: "x", status: "X", clase: "pendiente", definicion: "" }]);
  });
});

describe("definición de cada status", () => {
  const ESTANDAR: DefinicionEstandar[] = [
    { codigo: "no_barrido", status: "No barrido", definicion: "Estándar de no barrido." },
    { codigo: "rechazo", status: "Rechazo", definicion: "Personas que reportan no querer participar de la encuesta." },
    { codigo: "otro", status: "Apagado", definicion: "Misma etiqueta, otro código." },
  ];

  it("definir guarda el texto recortado y deja las demás intactas", () => {
    const r = definirStatus(CATALOGO, "apagado", "  Celular apagado.  ");
    expect(r && "catalogo" in r ? r.catalogo.map((s) => s.definicion) : null)
      .toEqual(["Casos sin contactar, sin intentos de llamada.", "Encuestas realizadas.", "", "Celular apagado.", "Colgó a la mitad."]);
  });

  it("definir no guarda el mismo texto ni un código desconocido; vaciar sí es un cambio", () => {
    expect(definirStatus(CATALOGO, "efectivo", " Encuestas realizadas. ")).toBeNull();
    expect(definirStatus(CATALOGO, "nadie", "Algo")).toBeNull();
    const r = definirStatus(CATALOGO, "efectivo", "   ");
    expect(r && "catalogo" in r ? r.catalogo[1].definicion : null).toBe("");
  });

  it("más de 300 caracteres es un error con cuántos sobran", () => {
    expect(definirStatus(CATALOGO, "apagado", "x".repeat(301))).toEqual({ error: "Sobra 1 carácter: la definición admite hasta 300." });
    expect(avisoDeDefinicion(` ${"x".repeat(300)} `)).toBeNull();
    expect(avisoDeDefinicion("x".repeat(302))).toBe("Sobran 2 caracteres: la definición admite hasta 300.");
  });

  it("completar empareja por código, solo llena las vacías y no pisa lo escrito", () => {
    expect(porCompletarConEstandar(CATALOGO, ESTANDAR)).toBe(1);
    const nuevo = completarConEstandar(CATALOGO, ESTANDAR);
    expect(nuevo?.map((s) => [s.codigo, s.definicion])).toEqual([
      ["no_barrido", "Casos sin contactar, sin intentos de llamada."],
      ["efectivo", "Encuestas realizadas."],
      ["rechazo", "Personas que reportan no querer participar de la encuesta."],
      // "Apagado" tiene una estándar con su etiqueta pero otro código: se queda vacía.
      ["apagado", ""],
      ["colgo_corto", "Colgó a la mitad."],
    ]);
  });

  it("sin vacías con estándar no hay nada que completar", () => {
    const lleno = completarConEstandar(CATALOGO, ESTANDAR) ?? [];
    expect(porCompletarConEstandar(lleno, ESTANDAR)).toBe(0);
    expect(completarConEstandar(lleno, ESTANDAR)).toBeNull();
    expect(completarConEstandar(CATALOGO, [])).toBeNull();
  });
});

describe("lista de operadores", () => {
  const LISTA = ["Ana Torres", "Luis Rojas"];

  it("agrega al final y rechaza vacío o repetido sin distinguir mayúsculas", () => {
    expect(agregarOperador(LISTA, "  Rosa Díaz ")).toEqual({ lista: ["Ana Torres", "Luis Rojas", "Rosa Díaz"] });
    expect(agregarOperador(LISTA, "  ")).toEqual({ error: "Falta el nombre del operador." });
    expect(agregarOperador(LISTA, "ana torres")).toEqual({ error: '"ana torres" ya está en la lista.' });
  });

  it("renombra en su lugar y no choca consigo mismo", () => {
    expect(renombrarOperador(LISTA, "Luis Rojas", "Luis Rojas P.")).toEqual({ lista: ["Ana Torres", "Luis Rojas P."] });
    expect(renombrarOperador(LISTA, "Luis Rojas", "LUIS ROJAS")).toEqual({ lista: ["Ana Torres", "LUIS ROJAS"] });
    expect(renombrarOperador(LISTA, "Luis Rojas", "Ana Torres")).toEqual({ error: '"Ana Torres" ya está en la lista.' });
  });

  it("quitar saca sólo a ese operador", () => {
    expect(quitarOperador(LISTA, "Ana Torres")).toEqual(["Luis Rojas"]);
  });
});

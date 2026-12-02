import { describe, expect, it } from "vitest";

import { normalizarConfigTelefonica, type DefinicionEstandar, type StatusDelBarrido } from "../../../api/materialTelefonica";
import {
  agregarOperador,
  agruparPorClase,
  aplicarOperaciones,
  mismoCatalogo,
  TABLERO_INICIAL,
  tableroDeStatus,
  type EstadoDelTablero,
  type OperacionDeStatus,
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

describe("guardado en cola del tablero de status", () => {
  const ESTANDAR: DefinicionEstandar[] = [{ codigo: "apagado", status: "Apagado", definicion: "Números con el celular apagado." }];
  const definir = (codigo: string, texto: string): OperacionDeStatus => ({ tipo: "definicion", codigo, texto });

  it("aplica las operaciones en orden, cada una idempotente, y copia los cuatro campos", () => {
    const ops: OperacionDeStatus[] = [
      { tipo: "clase", codigo: "rechazo", clase: "invalido" },
      definir("efectivo", "  Encuesta completa.  "),
      { tipo: "estandar", estandar: ESTANDAR },
    ];
    const una = aplicarOperaciones(CATALOGO, ops);
    expect(una.find((s) => s.codigo === "rechazo")?.clase).toBe("invalido");
    expect(una.find((s) => s.codigo === "efectivo")?.definicion).toBe("Encuesta completa.");
    expect(una.find((s) => s.codigo === "apagado")?.definicion).toBe("Números con el celular apagado.");
    expect(mismoCatalogo(aplicarOperaciones(una, ops), una)).toBe(true);
    expect(mismoCatalogo(aplicarOperaciones(CATALOGO, []), CATALOGO)).toBe(true);
    expect(mismoCatalogo(una, CATALOGO)).toBe(false);
  });

  it("una definición demasiado larga en la cola no cambia el catálogo", () => {
    expect(mismoCatalogo(aplicarOperaciones(CATALOGO, [definir("efectivo", "x".repeat(301))]), CATALOGO)).toBe(true);
  });

  it("enviar saca de la cola solo las operaciones que salieron; lo que llegó después espera", () => {
    const uno = definir("apagado", "Uno");
    let e: EstadoDelTablero = tableroDeStatus(TABLERO_INICIAL, { tipo: "encolar", operacion: uno });
    const salieron = e.cola;
    // Un cambio llega entre que el efecto lee la cola y el reducer procesa el envío.
    const tarde: OperacionDeStatus = { tipo: "clase", codigo: "rechazo", clase: "invalido" };
    e = tableroDeStatus(e, { tipo: "encolar", operacion: tarde });
    e = tableroDeStatus(e, { tipo: "enviar", operaciones: salieron });
    expect(e.enVuelo).toEqual([uno]);
    expect(e.cola).toEqual([tarde]);
    // Con uno en vuelo no sale otro.
    expect(tableroDeStatus(e, { tipo: "enviar", operaciones: e.cola })).toBe(e);
    e = tableroDeStatus(e, { tipo: "guardado" });
    e = tableroDeStatus(e, { tipo: "enviar", operaciones: e.cola });
    expect(e.enVuelo).toEqual([tarde]);
    expect(e.cola).toEqual([]);
  });

  it("un PUT rechazado conserva cada definición con su causa, deja la cola y abre la última si no hay editor", () => {
    let e: EstadoDelTablero = tableroDeStatus(TABLERO_INICIAL, { tipo: "encolar", operacion: definir("apagado", "Uno") });
    e = tableroDeStatus(e, { tipo: "encolar", operacion: definir("efectivo", "Dos") });
    e = tableroDeStatus(e, { tipo: "enviar", operaciones: e.cola });
    const espera = definir("rechazo", "Tres");
    e = tableroDeStatus(e, { tipo: "encolar", operacion: espera });
    e = tableroDeStatus(e, { tipo: "rechazado", causa: "Revisión vieja." });
    expect(e).toEqual({
      abierto: "efectivo",
      enVuelo: null,
      cola: [espera],
      rechazos: { apagado: { texto: "Uno", causa: "Revisión vieja." }, efectivo: { texto: "Dos", causa: "Revisión vieja." } },
    });
    // Volver a confirmar o descartar suelta ese rechazo; abrir otro status no lo toca.
    expect(tableroDeStatus(e, { tipo: "encolar", operacion: definir("efectivo", "Dos.") }).rechazos).not.toHaveProperty("efectivo");
    expect(tableroDeStatus(e, { tipo: "descartar", codigo: "apagado" }).rechazos).not.toHaveProperty("apagado");
    expect(tableroDeStatus(e, { tipo: "abrir", codigo: "rechazo" }).rechazos).toEqual(e.rechazos);
  });

  it("con otro editor abierto, el rechazo no lo cierra; una definición más nueva en la cola gana a la rechazada", () => {
    let e: EstadoDelTablero = tableroDeStatus(TABLERO_INICIAL, { tipo: "encolar", operacion: definir("apagado", "Uno") });
    e = tableroDeStatus(e, { tipo: "enviar", operaciones: e.cola });
    e = tableroDeStatus(e, { tipo: "encolar", operacion: definir("apagado", "Uno corregido") });
    e = tableroDeStatus(e, { tipo: "abrir", codigo: "rechazo" });
    e = tableroDeStatus(e, { tipo: "rechazado", causa: "x" });
    expect(e.abierto).toBe("rechazo");
    expect(e.rechazos).toEqual({});
    expect(e.cola).toEqual([definir("apagado", "Uno corregido")]);
  });

  it("un cambio de clase rechazado vuelve sin abrir editor", () => {
    let e = tableroDeStatus(TABLERO_INICIAL, { tipo: "encolar", operacion: { tipo: "clase", codigo: "rechazo", clase: "invalido" } });
    e = tableroDeStatus(tableroDeStatus(e, { tipo: "enviar", operaciones: e.cola }), { tipo: "rechazado", causa: "x" });
    expect(e).toEqual(TABLERO_INICIAL);
  });
});

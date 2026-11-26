/**
 * El hilo de pasos: qué suma un paso y qué lo reemplaza, atrás, rehacer, retomar y volver al guion, el tope y las
 * coherencias (diseño del gráfico en foco, sección 2, con las correcciones de la guía del prototipo).
 */
import { describe, expect, it } from "vitest";

import { conComparar, conFiltro, conResaltada, conTraido, SIN_VIVO } from "./consultasEnVivo";
import {
  alGuion,
  alternarAncla,
  coherente,
  condicionesDelPaso,
  crearHilo,
  disposicionAlLado,
  enElGuion,
  enRelacion,
  esElGuion,
  ESCENA_COMPLETA,
  irAlPaso,
  mismoPaso,
  nivelDelHilo,
  pasoActual,
  pasoAtras,
  PASO_DEL_GUION,
  pasosDelHilo,
  poner,
  puedeRehacer,
  puedeRetomar,
  reabrir,
  rehacer,
  respuestas,
  retomar,
  rotuloDelCambio,
  TOPE_DE_PASOS,
  vecinoDeFoco,
  type Condiciones,
  type Hilo,
  type NombresDelHilo,
  type Paso,
} from "./exploracion";

const foco = (clave: string): Paso["disposicion"] => ({ tipo: "foco", clave });
const paso = (cambios: Partial<Paso> = {}): Paso => ({ ...PASO_DEL_GUION, ...cambios });
const con = (c: Partial<Condiciones>, disposicion: Paso["disposicion"] = ESCENA_COMPLETA, comparacion: Paso["comparacion"] = null): Paso => ({ disposicion, condiciones: { ...SIN_VIVO, ...c }, comparacion });
const varios = (...pasos: Paso[]): Hilo => pasos.reduce(poner, crearHilo("s1"));
const MUJER = { variable: "sexo", codigo: "2" };
const HOMBRE = { variable: "sexo", codigo: "1" };
const TARJETA = { bloque: "b", lado: null, variable: "seg", codigo: "4", segmento: null } as const;
const relacion = (codigo: string): Paso["disposicion"] => ({ tipo: "relacion", origen: "u~a", variable: "seg", codigo, destino: "u~b" });

describe("qué suma un paso", () => {
  it.each<[string, Paso, Paso]>([
    ["poner un gráfico en foco", paso(), paso({ disposicion: foco("u~a") })],
    ["cambiar de gráfico en foco", paso({ disposicion: foco("u~a") }), paso({ disposicion: foco("u~b") })],
    ["volver a la escena completa con cambios", con({ filtro: [MUJER] }, foco("u~a")), con({ filtro: [MUJER] })],
    ["dos a la vista", paso({ disposicion: foco("u~a") }), paso({ disposicion: { tipo: "dos", a: "u~a", b: "u~b" } })],
    ["poner un filtro", paso({ disposicion: foco("u~a") }), con({ filtro: [MUJER] }, foco("u~a"))],
    ["un segundo filtro", con({ filtro: [MUJER] }), con({ filtro: [MUJER, { variable: "dis", codigo: "a" }] })],
    ["quitar un filtro de dos", con({ filtro: [MUJER, { variable: "dis", codigo: "a" }] }), con({ filtro: [MUJER] })],
    ["comparar", paso({ disposicion: foco("u~a") }), con({ comparar: "sexo" }, foco("u~a"))],
    ["abrir la tarjeta", paso({ disposicion: foco("u~b") }), con({ tarjeta: TARJETA }, foco("u~b"), { por: "sexo", otra: null })],
    ["la tarjeta de otra opción", con({ tarjeta: TARJETA }, foco("u~b"), { por: "sexo", otra: null }), con({ tarjeta: { ...TARJETA, codigo: "5" } }, foco("u~b"), { por: "sexo", otra: null })],
    ["traer un gráfico", con({ filtro: [MUJER] }), conTraidoDe({ filtro: [MUJER] })],
    ["frente al total", con({ filtro: [MUJER] }), con({ filtro: [MUJER], conTotal: true })],
    ["otra opción de la fuente de una relación", con({ filtro: [{ variable: "seg", codigo: "4" }] }, relacion("4")), con({ filtro: [{ variable: "seg", codigo: "1" }] }, relacion("1"))],
  ])("%s", (_n, antes, despues) => {
    const previo = esElGuion(antes) ? crearHilo("s1") : poner(crearHilo("s1"), con({ resaltada: { bloque: "z", variable: "z", codigo: "z" } }));
    const h = poner(previo, antes);
    const n = h.pasos.length;
    const r = poner(h, despues);
    expect(r.pasos).toHaveLength(n + 1);
    expect(r.cursor).toBe(n);
    expect(mismoPaso(pasoActual(r), despues)).toBe(true);
  });
});

function conTraidoDe(c: Partial<Condiciones>): Paso {
  return con(conTraido({ ...SIN_VIVO, ...c }, "viv"));
}

describe("qué reemplaza al último paso", () => {
  it.each<[string, Paso, Paso]>([
    ["otra categoría de la misma pregunta", con({ filtro: [MUJER] }, foco("u~a")), con({ filtro: [HOMBRE] }, foco("u~a"))],
    ["otra categoría con el total puesto", con({ filtro: [MUJER], conTotal: true }, foco("u~a")), con({ filtro: [HOMBRE], conTotal: true }, foco("u~a"))],
    ["otra pregunta con que comparar", con({ comparar: "sexo" }, foco("u~a")), con({ comparar: "nivel" }, foco("u~a"))],
    ["otro grupo en la misma tarjeta", con({ tarjeta: TARJETA }, foco("u~b"), { por: "sexo", otra: null }), con({ tarjeta: TARJETA }, foco("u~b"), { por: "dis", otra: null })],
    ["otra respuesta en la misma tarjeta", con({ tarjeta: TARJETA }, foco("u~b"), { por: "sexo", otra: null }), con({ tarjeta: TARJETA }, foco("u~b"), { por: "sexo", otra: "5" })],
    ["otra opción resaltada en el mismo gráfico", con({ resaltada: { bloque: "b", variable: "seg", codigo: "4" } }), con({ resaltada: { bloque: "b", variable: "seg", codigo: "5" } })],
  ])("%s", (_n, antes, despues) => {
    const h = varios(paso({ disposicion: foco("u~c") }), antes);
    const r = poner(h, despues);
    expect(r.pasos).toHaveLength(h.pasos.length);
    expect(mismoPaso(pasoActual(r), despues)).toBe(true);
    // Atrás va al paso anterior, no a la categoría de antes.
    expect(mismoPaso(pasoActual(pasoAtras(r)), paso({ disposicion: foco("u~c") }))).toBe(true);
  });

  it("desde el guion nada se reemplaza: siempre suma", () => {
    expect(poner(crearHilo("s1"), con({ filtro: [MUJER] })).pasos).toHaveLength(2);
  });
});

describe("cambios que no son un paso nuevo", () => {
  it("el mismo estado no cambia el hilo, aunque los filtros estén en otro orden", () => {
    const dis = { variable: "dis", codigo: "a" };
    const h = varios(con({ filtro: [MUJER, dis] }));
    expect(poner(h, con({ filtro: [dis, MUJER], tarjeta: null, resaltada: null }))).toBe(h);
  });

  it("un cambio que da el paso anterior cuenta como paso atrás; se puede rehacer", () => {
    const h = varios(paso({ disposicion: foco("u~a") }), con({ comparar: "sexo" }, foco("u~a")));
    const r = poner(h, paso({ disposicion: foco("u~a") }));
    expect(r.cursor).toBe(1);
    expect(r.pasos).toHaveLength(3);
    expect(puedeRehacer(r)).toBe(true);
    expect(rehacer(r).cursor).toBe(2);
  });

  it("un cambio que da el guion vuelve al guion sin borrar el hilo", () => {
    const h = varios(paso({ disposicion: foco("u~a") }), con({ filtro: [MUJER] }, foco("u~a")), con({ filtro: [MUJER] }));
    const r = poner(h, paso());
    expect(enElGuion(r)).toBe(true);
    expect(r.pasos).toHaveLength(4);
    expect(retomar(r).cursor).toBe(3);
  });

  it("quitar lo único hecho es volver al guion, con lo hecho retomable", () => {
    const v = conResaltada(conFiltro(SIN_VIVO, MUJER), { bloque: "b", variable: "v", codigo: "1" });
    const h = varios(con(v));
    const r = poner(h, con(conComparar(SIN_VIVO, null)));
    expect(enElGuion(r)).toBe(true);
    expect(puedeRetomar(r)).toBe(true);
  });
});

describe("atrás, rehacer, retomar y volver al guion", () => {
  const A = paso({ disposicion: foco("u~a") });
  const B = con({ comparar: "sexo" }, foco("u~a"));
  const C = con({ filtro: [MUJER] }, foco("u~a"));
  const h = varios(A, B, C);

  it("tras N pasos y N atrás se está en el guion, y rehacer los devuelve en orden", () => {
    let x: Hilo = h;
    for (let i = 0; i < 3; i += 1) x = pasoAtras(x);
    expect(enElGuion(x)).toBe(true);
    expect(pasoActual(x)).toBe(PASO_DEL_GUION);
    expect(pasoAtras(x)).toBe(x);
    x = rehacer(rehacer(x));
    expect(mismoPaso(pasoActual(x), B)).toBe(true);
    expect(rehacer(rehacer(x)).cursor).toBe(3);
  });

  it("hacer algo distinto tras ir atrás borra lo que seguía", () => {
    const x = poner(pasoAtras(h), con({ comparar: "nivel", filtro: [MUJER] }, foco("u~b")));
    expect(x.pasos).toHaveLength(4);
    expect(puedeRehacer(x)).toBe(false);
  });

  it("volver al guion deja retomar justo el paso que se veía", () => {
    const x = alGuion(pasoAtras(h));
    expect(x.cursor).toBe(0);
    expect(mismoPaso(pasoActual(retomar(x)), B)).toBe(true);
    expect(retomar(h)).toBe(h);
  });

  it("llegar al guion paso a paso deja retomar el último", () => {
    const x = pasoAtras(pasoAtras(pasoAtras(h)));
    expect(mismoPaso(pasoActual(retomar(x)), C)).toBe(true);
  });

  it("un paso del hilo se alcanza directo, y rehacer sigue disponible", () => {
    const x = irAlPaso(h, 1);
    expect(mismoPaso(pasoActual(x), A)).toBe(true);
    expect(puedeRehacer(x)).toBe(true);
    expect(irAlPaso(h, 9)).toBe(h);
    expect(irAlPaso(h, 0)).toEqual(alGuion(h));
  });

  it("guarda hasta veinte pasos y olvida el más antiguo, nunca el guion", () => {
    let x = crearHilo("s1");
    for (let i = 0; i < 30; i += 1) x = poner(x, paso({ disposicion: foco(`u~${i}`) }));
    expect(x.pasos).toHaveLength(TOPE_DE_PASOS + 1);
    expect(x.pasos[0]).toBe(PASO_DEL_GUION);
    expect(pasoActual(x).disposicion).toEqual(foco("u~29"));
    expect(x.cursor).toBe(TOPE_DE_PASOS);
  });

  it("el nivel sale del paso que se ve", () => {
    expect(nivelDelHilo(crearHilo("s1"))).toBe("guion");
    expect(nivelDelHilo(h)).toBe("foco");
    expect(nivelDelHilo(varios(con({ filtro: [MUJER] })))).toBe("escena");
    expect(nivelDelHilo(varios(paso({ disposicion: { tipo: "dos", a: "a", b: "b" } })))).toBe("dos");
    expect(nivelDelHilo(varios(con({ filtro: [{ variable: "seg", codigo: "4" }] }, relacion("4"))))).toBe("dos");
  });

  it("respuestas: el último paso visto de cada escena explorada", () => {
    expect(respuestas([h, crearHilo("s2"), alGuion(pasoAtras(h))]).map((r) => r.paso)).toEqual([h.pasos[3], h.pasos[2]]);
  });

  it("respuestas: lo anclado queda aunque después se haga otra cosa, sin repetir el último", () => {
    const anclado = alternarAncla(h, h.pasos[2]);
    expect(respuestas([anclado]).map((r) => [r.paso, r.anclada])).toEqual([[h.pasos[2], true], [h.pasos[3], false]]);
    // El último, anclado, se lista una vez.
    expect(respuestas([alternarAncla(h, h.pasos[3])]).map((r) => r.anclada)).toEqual([true]);
    const otro = poner(pasoAtras(pasoAtras(anclado)), con({ filtro: [HOMBRE] }));
    expect(respuestas([otro])[0]).toMatchObject({ anclada: true, paso: h.pasos[2] });
    expect(alternarAncla(anclado, h.pasos[2]).anclados).toEqual([]);
  });

  it("reabrir: va al paso si sigue en el hilo y, si no, lo suma", () => {
    expect(reabrir(alGuion(h), h.pasos[1]).cursor).toBe(1);
    const nuevo = reabrir(alGuion(h), con({ filtro: [HOMBRE] }, foco("u~z")));
    expect(nuevo.pasos).toHaveLength(h.pasos.length + 1);
    expect(nuevo.cursor).toBe(h.pasos.length);
  });
});

describe("coherencias", () => {
  const e = { claves: ["u~a", "u~b"], claveDeLaTarjeta: (t: { bloque: string; lado: "a" | "b" | null }) => `${t.lado ?? "u"}~${t.bloque}` };

  it("una relación sin el filtro de su fuente es dos a la vista; con otro código, lo sigue", () => {
    expect(coherente(paso({ disposicion: relacion("4") }), e).disposicion).toEqual({ tipo: "dos", a: "u~a", b: "u~b" });
    expect(coherente(con({ filtro: [{ variable: "seg", codigo: "1" }] }, relacion("4")), e).disposicion).toEqual(relacion("1"));
  });

  it("la tarjeta de un gráfico que no está a la vista no se queda; sin filtro no queda el total", () => {
    expect(coherente(con({ tarjeta: { ...TARJETA, bloque: "c" } }, { tipo: "dos", a: "u~a", b: "u~b" }), { ...e, claves: ["u~a", "u~b", "u~c"] }).condiciones.tarjeta).toBeFalsy();
    expect(coherente(con({ tarjeta: { ...TARJETA, bloque: "a" } }, { tipo: "dos", a: "u~a", b: "u~b" }), e).condiciones.tarjeta).toBeTruthy();
    expect(coherente(con({ conTotal: true }), { ...e, conFiltro: false }).condiciones.conTotal).toBeUndefined();
    expect(coherente(con({ conTotal: true, filtro: [MUJER] }), { ...e, conFiltro: true }).condiciones.conTotal).toBe(true);
  });

  it("al lado: de uno a dos; de dos, reemplaza al segundo; en una relación, al destino", () => {
    expect(disposicionAlLado(foco("u~a"), "u~b")).toEqual({ tipo: "dos", a: "u~a", b: "u~b" });
    expect(disposicionAlLado({ tipo: "dos", a: "u~a", b: "u~b" }, "u~c")).toEqual({ tipo: "dos", a: "u~a", b: "u~c" });
    expect(disposicionAlLado(relacion("4"), "u~c")).toEqual({ ...relacion("4"), destino: "u~c" });
    expect(disposicionAlLado(relacion("4"), "u~a")).toEqual(relacion("4"));
  });

  it("una relación lleva su filtro primero y quita el de la anterior, la comparación y la tarjeta", () => {
    const r = enRelacion({ ...SIN_VIVO, filtro: [MUJER, { variable: "seg", codigo: "4" }], comparar: "nivel", tarjeta: TARJETA }, relacion("4"), { origen: "u~b", variable: "pro", codigo: "1", destino: "u~a" }, (c) => ({ ...c, tarjeta: null }));
    expect(r.condiciones).toMatchObject({ filtro: [{ variable: "pro", codigo: "1" }, MUJER], comparar: null, tarjeta: null });
    expect(r.disposicion).toEqual({ tipo: "relacion", origen: "u~b", variable: "pro", codigo: "1", destino: "u~a" });
  });

  it("un gráfico que ya no está devuelve la escena completa", () => {
    expect(coherente(paso({ disposicion: foco("u~z") }), e).disposicion).toEqual(ESCENA_COMPLETA);
    expect(coherente(paso({ disposicion: { tipo: "dos", a: "u~a", b: "u~z" } }), e).disposicion).toEqual(ESCENA_COMPLETA);
  });

  it("la tarjeta de otro gráfico no se queda en foco, ni su grupo; la del mismo, sí", () => {
    const x = coherente(con({ tarjeta: TARJETA }, foco("u~a"), { por: "sexo", otra: null }), e);
    expect(x.condiciones.tarjeta ?? null).toBeNull();
    expect(x.comparacion).toBeNull();
    const y = coherente(con({ tarjeta: TARJETA }, foco("u~b"), { por: "sexo", otra: null }), e);
    expect(y.condiciones.tarjeta).toEqual(TARJETA);
    expect(y.comparacion).toEqual({ por: "sexo", otra: null });
  });

  it("el vecino del gráfico en foco, hasta los extremos", () => {
    expect(vecinoDeFoco(["a", "b", "c"], "b", 1)).toBe("c");
    expect(vecinoDeFoco(["a", "b", "c"], "a", -1)).toBeNull();
    expect(vecinoDeFoco(["a"], "z", 1)).toBeNull();
  });
});

describe("rótulos del hilo", () => {
  const n: NombresDelHilo = {
    grafico: (c) => ({ "u~a": "Seguridad de noche", "u~b": "Principal problema" })[c] ?? c,
    pregunta: (v) => ({ sexo: "Sexo", dis: "Distrito", seg: "Seguridad de noche", viv: "Principal problema" })[v] ?? v,
    opcion: (v, c) => (v === "sexo" ? (c === "2" ? "Mujer" : "Hombre") : c === "4" ? "De acuerdo" : c),
    grupo: (por) => (por === "total" ? null : por === "sexo" ? "Sexo" : "Distrito"),
  };
  it.each<[string, Paso, Paso]>([
    ["Seguridad de noche", paso(), paso({ disposicion: foco("u~a") })],
    ["Sexo: Mujer", paso({ disposicion: foco("u~a") }), con({ filtro: [MUJER] }, foco("u~a"))],
    ["Sin sexo", con({ filtro: [MUJER] }, foco("u~a")), paso({ disposicion: foco("u~a") })],
    ["Por sexo", paso(), con({ comparar: "sexo" })],
    ["Sin comparar", con({ comparar: "sexo" }, foco("u~a")), paso({ disposicion: foco("u~a") })],
    ["De acuerdo, por sexo", paso({ disposicion: foco("u~b") }), con({ tarjeta: TARJETA }, foco("u~b"), { por: "sexo", otra: null })],
    ["De acuerdo, con el total", paso({ disposicion: foco("u~b") }), con({ tarjeta: TARJETA }, foco("u~b"), { por: "total", otra: null })],
    ["Sin la tarjeta", con({ tarjeta: TARJETA }, foco("u~b"), { por: "total", otra: null }), paso({ disposicion: foco("u~b") })],
    ["Sin la tarjeta", paso(), con({ cerrada: true })],
    ["Con principal problema", paso(), conTraidoDe({})],
    ["Con principal problema", paso({ disposicion: foco("u~a") }), paso({ disposicion: { tipo: "dos", a: "u~a", b: "u~b" } })],
    ['Entre "De acuerdo"', paso({ disposicion: { tipo: "dos", a: "u~a", b: "u~b" } }), con({ filtro: [{ variable: "seg", codigo: "4" }] }, relacion("4"))],
    ["De acuerdo, resaltada", paso(), con({ resaltada: { bloque: "b", variable: "seg", codigo: "4" } })],
    ["Sin resaltar", con({ resaltada: { bloque: "b", variable: "seg", codigo: "4" }, filtro: [MUJER] }), con({ filtro: [MUJER] })],
    ["Frente al total", con({ filtro: [MUJER] }), con({ filtro: [MUJER], conTotal: true })],
    ["Escena completa", con({ filtro: [MUJER] }, foco("u~a")), con({ filtro: [MUJER] })],
  ])("%s", (texto, antes, despues) => {
    expect(rotuloDelCambio(antes, despues, n)).toBe(texto);
  });

  it("el hilo muestra los pasos hasta el que se ve", () => {
    const h = varios(paso({ disposicion: foco("u~a") }), con({ comparar: "sexo" }, foco("u~a")), con({ filtro: [MUJER], comparar: "sexo" }, foco("u~a")));
    expect(pasosDelHilo(pasoAtras(h), n)).toEqual([
      { indice: 1, texto: "Seguridad de noche", actual: false },
      { indice: 2, texto: "Por sexo", actual: true },
    ]);
  });
});

describe("gráficos traídos en los rótulos", () => {
  const nombres: NombresDelHilo = { grafico: () => "gráfico", pregunta: (v) => ({ x: "Edad", y: "Ingreso" })[v] ?? v, opcion: (_, c) => c, grupo: () => null };
  const traido = (variable: string, disposicion: Paso["disposicion"] = ESCENA_COMPLETA): Paso => con({ traidos: [{ id: "envivo_1", variable }] }, disposicion);
  it("12. cada paso nombra el gráfico que tenía, aunque otro reutilice su lugar", () => {
    expect(rotuloDelCambio(paso(), traido("x"), nombres)).toBe("Con edad");
    expect(rotuloDelCambio(traido("x"), paso(), nombres)).toBe("Sin edad");
    expect(rotuloDelCambio(traido("x"), traido("y"), nombres)).toBe("Con ingreso");
    expect(rotuloDelCambio(traido("y"), traido("y", foco("u~envivo_1")), nombres)).toBe("Ingreso");
  });
});

describe("lo que un paso tiene puesto", () => {
  const n: NombresDelHilo = { grafico: (k) => k, pregunta: (v) => `P ${v}`, opcion: (_v, c) => `op ${c}`, grupo: (por) => (por === "total" ? null : `P ${por}`) };
  it("filtros, comparación, tarjeta y total; el filtro de una relación lo dice su título", () => {
    expect(condicionesDelPaso(con({ filtro: [MUJER], comparar: "nivel", conTotal: true }), n)).toEqual(["P sexo: op 2", "Por p nivel", "Frente al total"]);
    expect(condicionesDelPaso(con({ tarjeta: TARJETA }, ESCENA_COMPLETA, { por: "total", otra: null }), n)).toEqual(["op 4, con el total"]);
    expect(condicionesDelPaso(con({ filtro: [{ variable: "seg", codigo: "4" }, MUJER] }, relacion("4")), n)).toEqual(["P sexo: op 2"]);
  });
});

describe("el reparto entre gráfico y tabla en el hilo", () => {
  const n: NombresDelHilo = { grafico: (k) => k, pregunta: (v) => `P ${v}`, opcion: (_v, c) => `op ${c}`, grupo: () => null };
  const comparando = (reparto?: "grafico" | "ambos" | "tabla") => con({ comparar: "sexo", ...(reparto ? { reparto } : {}) }, foco("u~a"));
  it("es un paso con su nombre, se deshace y otro reparto reemplaza al anterior", () => {
    const h = varios(comparando(), comparando("tabla"));
    expect(pasosDelHilo(h, n).map((p) => p.texto)).toEqual(["Por p sexo", "Solo tabla"]);
    const otro = poner(h, comparando("grafico"));
    expect(otro.pasos).toHaveLength(h.pasos.length);
    expect(rotuloDelCambio(comparando("tabla"), comparando("ambos"), n)).toBe("Gráfico y tabla");
    expect(pasoActual(pasoAtras(h)).condiciones.reparto ?? null).toBeNull();
  });
  it("se conserva al comparar por otra pregunta y se dice en lo que el paso tiene puesto", () => {
    const c = con({ comparar: "nivel", reparto: "tabla" }, foco("u~a"));
    expect(condicionesDelPaso(c, n)).toEqual(["Por p nivel", "Solo tabla"]);
    expect(mismoPaso(comparando("tabla"), comparando())).toBe(false);
  });
});

describe("un solo gráfico es el paso inverso de dos gráficos", () => {
  const A = con({ filtro: [MUJER] }, foco("u~a"));
  it("con un gráfico traído al lado, vuelve al foco de antes sin sumar un paso", () => {
    const traido = conTraido({ ...SIN_VIVO, filtro: [MUJER] }, "lab");
    const dos: Paso = { disposicion: { tipo: "dos", a: "u~a", b: `u~${traido.traidos[0].id}` }, condiciones: traido, comparacion: null };
    const h = varios(A, dos);
    const uno = poner(h, { ...dos, disposicion: foco("u~a") });
    expect(uno.cursor).toBe(1);
    expect(mismoPaso(pasoActual(uno), A)).toBe(true);
    // El hilo no repite el gráfico: "Sexo > Con situación laboral > Sexo" era el defecto.
    expect(pasosDelHilo(uno, { grafico: (k) => k, pregunta: (v) => v, opcion: (_v, c) => c, grupo: () => null }).map((p) => p.texto)).toEqual(["sexo: 2"]);
  });

  it("con el mismo gráfico comparado, vuelve al foco sin la comparación del gemelo", () => {
    const gemelo: Paso = { disposicion: { tipo: "gemelo", clave: "u~a" }, condiciones: { ...SIN_VIVO, filtro: [MUJER], comparar: "nivel" }, comparacion: null };
    const uno = poner(varios(A, gemelo), { ...gemelo, disposicion: foco("u~a") });
    expect(uno.cursor).toBe(1);
    expect(mismoPaso(pasoActual(uno), A)).toBe(true);
  });

  it("si con los dos a la vista se cambió otra cosa, volver a uno es un paso nuevo", () => {
    const dos: Paso = con({ filtro: [MUJER, { variable: "dis", codigo: "a" }] }, { tipo: "dos", a: "u~a", b: "u~b" });
    const h = varios(A, con({ filtro: [MUJER] }, { tipo: "dos", a: "u~a", b: "u~b" }), dos);
    const uno = poner(h, { ...dos, disposicion: foco("u~a") });
    expect(uno.pasos).toHaveLength(h.pasos.length + 1);
  });

  it("en foco sobre el otro gráfico de los dos no es el inverso", () => {
    const dos: Paso = con({ filtro: [MUJER] }, { tipo: "dos", a: "u~a", b: "u~b" });
    const uno = poner(varios(A, dos), con({ filtro: [MUJER] }, foco("u~b")));
    expect(uno.cursor).toBe(3);
  });
});

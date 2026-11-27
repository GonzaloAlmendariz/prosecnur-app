import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { normalizarTablero, tableroVacio } from "../features/dashboard/tablero/modelo/normalizar";
import { pasoNuevo } from "../features/dashboard/tablero/modelo/operacionesDeRecorridos";
import type { Bloque, Recorrido, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import {
  AVISO_BLOQUE_FUERA_DEL_PAQUETE,
  enunciadosDelIndice,
  fichaDelTablero,
  leerRecorridoDeDireccion,
  nombreDelRecorrido,
  recorridosDelVisor,
  resolverRecorrido,
  soltarReferenciasAusentes,
  textoDeEscenas,
} from "./recorridosDelVisor";
import { escribirDireccion, leerDireccion } from "./VisorApp";

const recorrido = (id: string, pasos: string[], nombre = "Resumen"): Recorrido => ({
  id,
  nombre,
  estilo: "editorial",
  patron: { logo: "ninguno", estudio: false, fecha: false, numero: true, margen: "normal" },
  publicar: true, graficos: [],
  pasos: pasos.map((p) => pasoNuevo(p, "portada")),
});
const conRecorridos = (recorridos: Recorrido[]): Tablero => ({ ...tableroVacio(), recorridos });

describe("dirección del visor con un recorrido", () => {
  it("sin recorrido, la dirección es la de siempre (página y filtro)", () => {
    expect(escribirDireccion("p1", [{ variable: "E2_sex", codigo: "1" }])).toBe("?pagina=p1&filtro=E2_sex%3A1");
    expect(leerDireccion("?pagina=p1&filtro=E2_sex:1").recorrido).toBeNull();
  });

  it("el recorrido, la escena y la presentación van en la dirección y se leen igual", () => {
    const q = escribirDireccion("p1", [], { recorrido: "r1", escena: "s3", presentar: true });
    expect(q).toBe("?pagina=p1&recorrido=r1&escena=s3&presentar=1");
    expect(leerDireccion(q)).toEqual({ pagina: "p1", filtro: [], recorrido: { recorrido: "r1", escena: "s3", presentar: true } });
    expect(leerRecorridoDeDireccion("?recorrido=r1")).toEqual({ recorrido: "r1", escena: null, presentar: false });
    expect(leerRecorridoDeDireccion("?recorrido=")).toBeNull();
  });

  it("lamina= se lee como alias de escena= y nunca se escribe; si vienen las dos, manda escena=", () => {
    expect(leerRecorridoDeDireccion("?recorrido=r1&lamina=s3")).toEqual({ recorrido: "r1", escena: "s3", presentar: false });
    expect(leerRecorridoDeDireccion("?recorrido=r1&lamina=s3&escena=s5")).toEqual({ recorrido: "r1", escena: "s5", presentar: false });
    const q = escribirDireccion("p1", [], { recorrido: "r1", escena: "s3", presentar: false });
    expect(q).not.toContain("lamina");
    expect(q).toContain("escena=s3");
  });

  it("un enlace a un recorrido o una escena que ya no están abre el primero que haya", () => {
    const t = conRecorridos([recorrido("r1", ["a", "b"]), recorrido("r2", ["c", "d", "e"])]);
    expect(resolverRecorrido(t, { recorrido: "r2", escena: "e", presentar: false })).toMatchObject({ indice: 2, direccion: { recorrido: "r2", escena: "e" } });
    expect(resolverRecorrido(t, { recorrido: "r2", escena: "z", presentar: false })).toMatchObject({ indice: 0, direccion: { escena: "c" } });
    expect(resolverRecorrido(t, { recorrido: "otro", escena: null, presentar: true })).toMatchObject({ indice: 0, direccion: { recorrido: "r1", escena: "a", presentar: true } });
  });

  it("un paquete sin recorridos (o con recorridos sin escenas) no abre ninguno", () => {
    expect(resolverRecorrido(conRecorridos([]), { recorrido: "r1", escena: null, presentar: false })).toBeNull();
    expect(recorridosDelVisor(conRecorridos([recorrido("r1", [])]))).toEqual([]);
  });
});

describe("textos y datos de las escenas", () => {
  it("número de escenas con concordancia y nombre de respaldo", () => {
    expect(textoDeEscenas(1)).toBe("1 escena");
    expect(textoDeEscenas(5)).toBe("5 escenas");
    expect(nombreDelRecorrido({ nombre: "  " })).toBe("Recorrido sin nombre");
  });

  it("la ficha técnica sale del bloque Ficha técnica del tablero, si tiene uno", () => {
    const ficha: Bloque = { id: "f", tipo: "ficha_tecnica", posicion: { col: 0, fila: 0, ancho: 4, alto: 4 }, consulta: null, aspecto: {}, interaccion: {}, animacion: {} };
    const sin: Tablero = { ...tableroVacio(), paginas: [{ id: "p1", nombre: "", icono: "", base_datos: null, filtro: null, bloques: [] }] };
    expect(fichaDelTablero(sin)).toBeNull();
    const con: Tablero = { ...sin, paginas: [...sin.paginas, { id: "p2", nombre: "", icono: "", base_datos: null, filtro: null, bloques: [ficha] }] };
    expect(fichaDelTablero(con)?.pagina.id).toBe("p2");
  });

  it("los enunciados salen del índice; un enunciado vacío no se usa", () => {
    const indice = { resumen: { categorias: [{ variable: "E2_sex", etiqueta: "Sexo de la persona", categorias: [] }, { variable: "M3", etiqueta: " ", categorias: [] }] } };
    expect(enunciadosDelIndice(indice as never)).toEqual({ E2_sex: "Sexo de la persona" });
  });
});

describe("enunciados de las preguntas que no son filtro", () => {
  const lis = (variable: string, etiqueta: string | null | undefined, base_datos: string | null = null) => ({ variable, etiqueta, base_datos });
  const indice = (categorias: unknown[], listas: unknown[]) => ({ resumen: { categorias }, listas }) as never;

  it("una pregunta que solo está en listas se nombra con su enunciado", () => {
    expect(enunciadosDelIndice(indice([], [lis("sexo", " Sexo de la persona ")]))).toEqual({ sexo: "Sexo de la persona" });
  });

  it("si está en las dos fuentes manda la del filtro declarado", () => {
    const i = indice([{ variable: "sexo", etiqueta: "Sexo (filtro)", categorias: [] }], [lis("sexo", "Sexo de la lista")]);
    expect(enunciadosDelIndice(i)).toEqual({ sexo: "Sexo (filtro)" });
  });

  it("una etiqueta nula, vacía o ausente no se usa y no rompe", () => {
    const i = indice([], [lis("a", null), lis("b", "  "), lis("c", undefined), { variable: "d" }, lis("e", "Enunciado de e")]);
    expect(enunciadosDelIndice(i)).toEqual({ e: "Enunciado de e" });
    expect(enunciadosDelIndice({ resumen: { categorias: [] } } as never)).toEqual({});
  });

  it("con varias bases se toma la entrada de la base indicada", () => {
    const i = indice([], [lis("sexo", "Sexo base 1", "b1"), lis("sexo", "Sexo base 2", "b2")]);
    expect(enunciadosDelIndice(i, "b2")).toEqual({ sexo: "Sexo base 2" });
    expect(enunciadosDelIndice(i, "b1")).toEqual({ sexo: "Sexo base 1" });
  });
});

describe("referencias que el paquete no trae", () => {
  it("suelta el bloque, la página o el ítem que faltan y anota la escena; lo que está queda igual", () => {
    const crudo = {
      paginas: [{ id: "p1", bloques: [{ id: "b1", consulta: { items: [{ id: "i1" }] } }] }],
      recorridos: [
        {
          id: "r1",
          pasos: [
            { id: "ok", pagina: "p1", foco: "b1", item: "i1" },
            { id: "sin_bloque", pagina: "p1", foco: "borrado", item: "i1" },
            { id: "sin_pagina", pagina: "p9", foco: null },
            { id: "sin_item", pagina: "p1", foco: "b1", item: "i9" },
          ],
        },
      ],
    };
    const { crudo: limpio, ausentes } = soltarReferenciasAusentes(crudo);
    expect([...ausentes]).toEqual(["r1/sin_bloque", "r1/sin_pagina", "r1/sin_item"]);
    const pasos = (limpio as typeof crudo).recorridos[0].pasos;
    expect(pasos[0]).toBe(crudo.recorridos[0].pasos[0]);
    expect(pasos[1]).toMatchObject({ foco: null, item: null, pagina: "p1" });
    expect(pasos[2]).toMatchObject({ pagina: null });
    expect(pasos[3]).toMatchObject({ foco: "b1", item: null });
  });
});

describe("escenas en el paquete", () => {
  const entrada = (bloque: string, item: string | null = null) => ({ bloque, lado: null, filtro: [], forma: item ? "cifra" : null, item, tramo: null });
  const escena = (id: string, encuadre: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
    id,
    clase: null,
    composicion: "uno-ancho",
    encuadre,
    elementos: [
      { id: "x1", tipo: "cifra", bloque: "b1" },
      { id: "x2", tipo: "cita", texto: "Una frase", autor: "", lugar: null },
    ],
    ...extra,
  });

  it("una escena con un bloque o una página que el paquete no trae queda sin bloques; un gráfico propio del recorrido sí está", () => {
    const crudo = {
      paginas: [{ id: "p1", bloques: [{ id: "b1", consulta: { items: [{ id: "i1" }] } }] }],
      recorridos: [
        {
          id: "r1",
          graficos: [{ id: "g1" }],
          pasos: [
            escena("ok", { pagina: "p1", bloques: [entrada("b1", "i1")], principal: null }),
            escena("propio", { pagina: null, bloques: [entrada("g1")], principal: null }),
            escena("sin_bloque", { pagina: "p1", bloques: [entrada("borrado")], principal: null }),
            escena("sin_pagina", { pagina: "p9", bloques: [entrada("b1")], principal: null }),
            escena("portada", { pagina: "p9", bloques: [], principal: null }, { clase: "portada", composicion: null, elementos: [] }),
          ],
        },
      ],
    };
    const { crudo: limpio, ausentes } = soltarReferenciasAusentes(crudo);
    expect([...ausentes]).toEqual(["r1/sin_bloque", "r1/sin_pagina", "r1/portada"]);
    const pasos = (limpio as { recorridos: { pasos: Record<string, unknown>[] }[] }).recorridos[0].pasos;
    expect(pasos[0]).toBe(crudo.recorridos[0].pasos[0]);
    expect(pasos[1]).toBe(crudo.recorridos[0].pasos[1]);
    expect(pasos[2]).toMatchObject({ clase: null, composicion: "pagina", encuadre: { pagina: "p1", bloques: [] }, elementos: [{ id: "x2" }] });
    expect(pasos[3]).toMatchObject({ clase: "texto", composicion: null, encuadre: { pagina: null, bloques: [] } });
    expect(pasos[4]).toMatchObject({ clase: "portada", encuadre: { pagina: null } });
  });

  it("el tablero.json de un paquete con escenas y sin nota del expositor se abre con sus escenas", () => {
    const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
    const doc = JSON.parse(readFileSync(path.join(raiz, "api/tests/testthat/fixtures/tablero/documento-v1-completo.json"), "utf8")) as {
      recorridos: { pasos: Record<string, unknown>[] }[];
    };
    for (const r of doc.recorridos) for (const p of r.pasos) delete p.nota;
    const { crudo, ausentes } = soltarReferenciasAusentes(doc);
    expect(ausentes.size).toBe(0);
    const t = normalizarTablero(crudo);
    expect(t.recorridos[0].pasos).toHaveLength(19);
    expect(t.recorridos[0].pasos.every((p) => p.nota === "")).toBe(true);
    expect(t.recorridos[0].pasos.find((p) => p.id === "e_tres_principal")).toMatchObject({ maqueta: "grafico", foco: "b_confianza" });
  });
});

describe("aviso de un bloque que el paquete no trae", () => {
  it("habla de la escena, que es lo que el visor dibuja", () => {
    expect(AVISO_BLOQUE_FUERA_DEL_PAQUETE.titulo).toBe("Bloque no publicado");
    expect(AVISO_BLOQUE_FUERA_DEL_PAQUETE.detalle).toBe("La escena muestra un bloque que el paquete del tablero no trae.");
  });
});

import { describe, expect, it } from "vitest";
import { tableroVacio } from "../features/dashboard/tablero/modelo/normalizar";
import { pasoNuevo } from "../features/dashboard/tablero/modelo/operacionesDeRecorridos";
import type { Bloque, Recorrido, Tablero } from "../features/dashboard/tablero/modelo/tipos";
import {
  enunciadosDelIndice,
  fichaDelTablero,
  leerRecorridoDeDireccion,
  nombreDelRecorrido,
  recorridosDelVisor,
  resolverRecorrido,
  soltarReferenciasAusentes,
  textoDeLaminas,
} from "./recorridosDelVisor";
import { escribirDireccion, leerDireccion } from "./VisorApp";

const recorrido = (id: string, pasos: string[], nombre = "Resumen"): Recorrido => ({
  id,
  nombre,
  estilo: "editorial",
  patron: { logo: "ninguno", estudio: false, fecha: false, numero: true, margen: "normal" },
  pasos: pasos.map((p) => pasoNuevo(p, "portada")),
});
const conRecorridos = (recorridos: Recorrido[]): Tablero => ({ ...tableroVacio(), recorridos });

describe("dirección del visor con un recorrido", () => {
  it("sin recorrido, la dirección es la de siempre (página y filtro)", () => {
    expect(escribirDireccion("p1", [{ variable: "E2_sex", codigo: "1" }])).toBe("?pagina=p1&filtro=E2_sex%3A1");
    expect(leerDireccion("?pagina=p1&filtro=E2_sex:1").recorrido).toBeNull();
  });

  it("el recorrido, la lámina y la presentación van en la dirección y se leen igual", () => {
    const q = escribirDireccion("p1", [], { recorrido: "r1", lamina: "s3", presentar: true });
    expect(q).toBe("?pagina=p1&recorrido=r1&lamina=s3&presentar=1");
    expect(leerDireccion(q)).toEqual({ pagina: "p1", filtro: [], recorrido: { recorrido: "r1", lamina: "s3", presentar: true } });
    expect(leerRecorridoDeDireccion("?recorrido=r1")).toEqual({ recorrido: "r1", lamina: null, presentar: false });
    expect(leerRecorridoDeDireccion("?recorrido=")).toBeNull();
  });

  it("un enlace a un recorrido o una lámina que ya no están abre el primero que haya", () => {
    const t = conRecorridos([recorrido("r1", ["a", "b"]), recorrido("r2", ["c", "d", "e"])]);
    expect(resolverRecorrido(t, { recorrido: "r2", lamina: "e", presentar: false })).toMatchObject({ indice: 2, direccion: { recorrido: "r2", lamina: "e" } });
    expect(resolverRecorrido(t, { recorrido: "r2", lamina: "z", presentar: false })).toMatchObject({ indice: 0, direccion: { lamina: "c" } });
    expect(resolverRecorrido(t, { recorrido: "otro", lamina: null, presentar: true })).toMatchObject({ indice: 0, direccion: { recorrido: "r1", lamina: "a", presentar: true } });
  });

  it("un paquete sin recorridos (o con recorridos sin láminas) no abre ninguno", () => {
    expect(resolverRecorrido(conRecorridos([]), { recorrido: "r1", lamina: null, presentar: false })).toBeNull();
    expect(recorridosDelVisor(conRecorridos([recorrido("r1", [])]))).toEqual([]);
  });
});

describe("textos y datos de las láminas", () => {
  it("número de láminas con concordancia y nombre de respaldo", () => {
    expect(textoDeLaminas(1)).toBe("1 lámina");
    expect(textoDeLaminas(5)).toBe("5 láminas");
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

describe("referencias que el paquete no trae", () => {
  it("suelta el bloque, la página o el ítem que faltan y anota la lámina; lo que está queda igual", () => {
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

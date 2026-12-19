import { describe, expect, it } from "vitest";

import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { tableroParaR } from "./escenas";
import { escenaSinBloques } from "./escenasSinBloques";
import { validarEscena } from "./validarEscena";
import {
  NOMBRES_DE_COMPOSICION,
  ponerFiltroDeGrafico,
  agregarElemento,
  agregarGraficoPropio,
  alternarBloque,
  borrarEscena,
  cambiarElemento,
  composicionDePartida,
  composicionesPara,
  duplicarEscena,
  editarEscena,
  escenaDelPaso,
  insertarEscenaNueva,
  moverEscena,
  ponerBloqueDeLado,
  ponerClase,
  ponerComparar,
  ponerComposicion,
  ponerDiferencias,
  ponerFiltro,
  ponerMovimiento,
  ponerPagina,
  ponerResaltada,
  ponerTexto,
  quitarBloque,
  quitarDiferencias,
  quitarElemento,
  quitarGraficoPropio,
  recomponer,
  usarVistaGeneral,
} from "./operacionesDeEscenas";
import type { Escena, Tablero } from "./tipos";

const t0 = tableroDePrueba();
const R = "r_gerencia";
const fija = () => 0.5;
const escenas = (t: Tablero): Escena[] => tableroParaR(t).recorridos[0].pasos;
const escena = (t: Tablero, id: string): Escena => escenas(t).find((e) => e.id === id) as Escena;
const r0 = t0.recorridos[0];
const esPropio = (id: string) => r0.graficos.some((g) => g.id === id);

/** Un cambio de un solo campo por escena: lo que cambia y cómo se comprueba. */
const CAMBIOS: ((e: Escena) => Escena)[] = [
  (e) => ponerTexto(e, { titular: `${e.titular} editado` }),
  (e) => ponerTexto(e, { lectura: "Párrafo nuevo de la lectura." }),
  (e) => ponerTexto(e, { nota: "Nota nueva." }),
  (e) => ponerMovimiento(e, { segundos: 9 }),
  (e) => ponerTexto(e, { apoyo: "Apoyo nuevo." }),
];

describe("ida y vuelta: editar una escena no pierde nada de las demás ni de ella misma", () => {
  for (const [i, original] of escenas(t0).entries()) {
    it(`${original.id}: se toca un campo y lo demás queda idéntico`, () => {
      const cambio = CAMBIOS[i % CAMBIOS.length];
      const r = editarEscena(t0, R, original.id, cambio);
      expect(r.causa).toBeNull();
      const antes = tableroParaR(t0);
      const despues = tableroParaR(r.documento);
      // Solo cambia esa escena, y solo en el campo tocado.
      expect(despues.recorridos[0].pasos.map((e) => e.id)).toEqual(antes.recorridos[0].pasos.map((e) => e.id));
      for (const [k, e] of despues.recorridos[0].pasos.entries()) {
        if (e.id === original.id) expect(e).toEqual(cambio(original));
        else expect(e).toEqual(antes.recorridos[0].pasos[k]);
      }
      expect({ ...despues, recorridos: [] }).toEqual({ ...antes, recorridos: [] });
      expect(despues.recorridos[0].graficos).toEqual(antes.recorridos[0].graficos);
    });
  }

  it("recomponer deja igual cada escena válida del fixture (no inventa cambios)", () => {
    for (const e of escenas(t0)) expect(recomponer(e)).toEqual(e);
  });

  it("sin cambio real devuelve el mismo documento (no deja un paso de deshacer vacío)", () => {
    expect(editarEscena(t0, R, "e_uno_texto", (e) => ponerTexto(e, { titular: e.titular })).documento).toBe(t0);
  });
});

describe("guion: añadir, duplicar, borrar y reordenar", () => {
  it("una escena nueva va después de la elegida con lo elegido en el menú, y nada que no se eligió (I5)", () => {
    const r = insertarEscenaNueva(t0, R, "e_uno_texto", () => "Titular de partida", { tipo: "graficos", pagina: "p_panorama", bloques: ["b_cifras"] }, fija);
    const lista = escenas(r.documento);
    const i = lista.findIndex((e) => e.id === r.id);
    expect(lista[i - 1].id).toBe("e_uno_texto");
    expect(lista[i]).toMatchObject({ clase: null, composicion: "uno-texto", titular: "Titular de partida", encuadre: { pagina: "p_panorama", bloques: [{ bloque: "b_cifras" }] } });
    // Dos bloques marcados: lado a lado; una escena sin gráfico de su clase, sin título.
    const dos = insertarEscenaNueva(t0, R, null, () => "T", { tipo: "graficos", pagina: "p_panorama", bloques: ["b_cifras", "b_sexo"] }, fija);
    expect(escenas(dos.documento).find((e) => e.id === dos.id)).toMatchObject({ composicion: "dos-lado" });
    const sep = insertarEscenaNueva(t0, R, null, () => "T", { tipo: "clase", clase: "separador" }, fija);
    expect(escenas(sep.documento).find((e) => e.id === sep.id)).toMatchObject({ clase: "separador", titular: "", encuadre: { bloques: [] } });
  });

  it("duplicar copia la escena entera después de ella con otro id", () => {
    const r = duplicarEscena(t0, R, "e_comparacion_bloques", fija);
    const lista = escenas(r.documento);
    const i = lista.findIndex((e) => e.id === r.id);
    expect(lista[i - 1].id).toBe("e_comparacion_bloques");
    expect({ ...lista[i], id: "x" }).toEqual({ ...escena(t0, "e_comparacion_bloques"), id: "x" });
  });

  it("borrar quita la escena, elige la siguiente y se lleva el gráfico propio que nadie más usa", () => {
    const r = borrarEscena(t0, R, "e_propio");
    expect(escenas(r.documento).some((e) => e.id === "e_propio")).toBe(false);
    expect(r.elegida).toBe("e_dos_lado");
    // g_trabajo sigue: e_dos_sobre también lo muestra.
    expect(r.documento.recorridos[0].graficos.map((g) => g.id)).toEqual(["g_trabajo"]);
    const sinNinguna = borrarEscena(r.documento, R, "e_dos_sobre");
    expect(sinNinguna.documento.recorridos[0].graficos).toEqual([]);
  });

  it("mover la deja en la posición pedida", () => {
    const t = moverEscena(t0, R, "e_cierre", 0);
    expect(escenas(t)[0].id).toBe("e_cierre");
  });
});

describe("Encuadre", () => {
  const uno = escena(t0, "e_uno_texto");

  it("encender un bloque lo suma y recompone a la composición de partida de su número", () => {
    const { escena: e } = alternarBloque(uno, "b_sexo");
    expect(e.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_confianza", "b_sexo"]);
    expect(e.composicion).toBe("dos-lado");
    // Las anotaciones y la cifra siguen ancladas a su bloque.
    expect(e.elementos.map((x) => x.id)).toEqual(["x1", "x2", "x3"]);
  });

  it("el quinto bloque no entra: vuelve como pedido y la vista general lo enciende con los demás", () => {
    const cuatro = escena(t0, "e_cuatro_rejilla");
    const r = alternarBloque(cuatro, "b_mapa");
    expect(r.escena).toBe(cuatro);
    expect(r.pedido).toBe("b_mapa");
    const g = usarVistaGeneral(cuatro, "b_mapa", esPropio);
    expect(g.composicion).toBe("pagina");
    expect(g.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_cifras", "b_sexo", "b_confianza", "b_informacion", "b_mapa"]);
  });

  it("el último bloque no se apaga fuera de la vista general", () => {
    expect(alternarBloque(uno, "b_confianza").escena).toBe(uno);
  });

  it("apagar un bloque quita los elementos anclados a él", () => {
    const dos = alternarBloque(uno, "b_sexo").escena;
    const e = alternarBloque(dos, "b_confianza").escena;
    expect(e.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_sexo"]);
    expect(e.elementos).toEqual([]);
    expect(e.composicion).toBe("uno-texto");
  });

  it("sin encuadre la escena pasa a ser de texto; elegir una página vuelve a sus bloques", () => {
    const sin = ponerPagina(uno, null, null, esPropio);
    expect(sin).toMatchObject({ clase: "texto", composicion: null, encuadre: { bloques: [] } });
    expect(sin.elementos).toEqual([]);
    const otra = ponerPagina(sin, "p_comparaciones", "b_empleo", esPropio);
    expect(otra).toMatchObject({ clase: null, composicion: "uno-texto", encuadre: { pagina: "p_comparaciones", bloques: [{ bloque: "b_empleo" }] } });
  });
});

describe("Composición: las que corresponden al número de bloques", () => {
  const ofrecidas = (id: string) => composicionesPara(escena(t0, id), esPropio);

  it("uno, dos, tres y cuatro bloques, y la vista general con página", () => {
    expect(ofrecidas("e_uno_texto")).toEqual(["uno-texto", "uno-ancho", "pagina"]);
    expect(ofrecidas("e_dos_lado")).toEqual(["dos-lado", "dos-sobre", "dos-principal", "pagina"]);
    expect(ofrecidas("e_tres_fila")).toEqual(["tres-principal", "tres-fila", "pagina"]);
    expect(ofrecidas("e_cuatro_rejilla")).toEqual(["cuatro-rejilla", "cuatro-principal", "pagina"]);
  });

  it("Comparación no se ofrece (R7); una ya guardada se muestra como Dos lado a lado, en su lugar", () => {
    expect(ofrecidas("e_comparacion_filtros")).toEqual(["comparacion", "uno-texto", "uno-ancho", "pagina"]);
    expect(ofrecidas("e_comparacion_bloques")).toEqual(["comparacion", "dos-sobre", "dos-principal", "pagina"]);
    expect(NOMBRES_DE_COMPOSICION.comparacion).toBe(NOMBRES_DE_COMPOSICION["dos-lado"]);
    expect(Object.values(NOMBRES_DE_COMPOSICION)).not.toContain("Comparación");
    expect(ofrecidas("e_dos_sobre")).toEqual(["dos-lado", "dos-sobre", "dos-principal"]);
    expect(ofrecidas("e_portada")).toEqual([]);
  });

  it("composición de partida por número", () => {
    expect([1, 2, 3, 4].map((n) => composicionDePartida(n, false))).toEqual(["uno-texto", "dos-lado", "tres-principal", "cuatro-rejilla"]);
    expect(composicionDePartida(5, true)).toBe("pagina");
  });

  it("a comparación: el mismo bloque en los dos lados con el filtro de cada uno; de vuelta, una vez y sin lados", () => {
    const uno = escena(t0, "e_uno_texto");
    const c = ponerComposicion(uno, "comparacion", [[{ variable: "E2_sex", codigo: "1" }], [{ variable: "E2_sex", codigo: "2" }]]);
    expect(c.encuadre.bloques).toEqual([
      expect.objectContaining({ bloque: "b_confianza", lado: "a", filtro: [{ variable: "E2_sex", codigo: "1" }] }),
      expect.objectContaining({ bloque: "b_confianza", lado: "b", filtro: [{ variable: "E2_sex", codigo: "2" }] }),
    ]);
    expect(c.elementos.every((el) => el.tipo !== "cifra" && el.tipo !== "anotacion" ? true : el.lado === "a")).toBe(true);
    const de = ponerComposicion(c, "uno-ancho");
    expect(de.encuadre.bloques).toEqual([expect.objectContaining({ bloque: "b_confianza", lado: null, filtro: [] })]);
    expect(de.elementos.every((el) => (el.tipo === "cifra" || el.tipo === "anotacion" ? el.lado === null : true))).toBe(true);
  });

  it("un filtro en un gráfico de Dos lado a lado lo guarda como lado propio; sin filtros vuelve a Dos lado a lado", () => {
    const dos = escena(t0, "e_dos_lado");
    const [a, b] = dos.encuadre.bloques.map((x) => x.bloque);
    const sexo = { variable: "E2_sex", codigo: "1" };
    const con = ponerFiltroDeGrafico(dos, b, null, [sexo]);
    expect(con.composicion).toBe("comparacion");
    expect(con.encuadre.bloques).toEqual([
      expect.objectContaining({ bloque: a, lado: "a", filtro: [] }),
      expect.objectContaining({ bloque: b, lado: "b", filtro: [sexo] }),
    ]);
    expect(validarEscena(con, t0, r0)).toBeNull();
    const sin = ponerFiltroDeGrafico(con, b, "b", []);
    expect(sin.composicion).toBe("dos-lado");
    expect(sin.encuadre.bloques.map((x) => [x.bloque, x.lado, x.filtro])).toEqual([[a, null, []], [b, null, []]]);
    // Fuera de dos lado a lado no hay filtro por gráfico.
    expect(ponerFiltroDeGrafico(escena(t0, "e_uno_texto"), "b_confianza", null, [sexo])).toEqual(escena(t0, "e_uno_texto"));
  });

  it("a una clase: deja sus bloques y sus elementos anclados", () => {
    const e = ponerClase(escena(t0, "e_uno_texto"), "separador");
    expect(e).toMatchObject({ clase: "separador", composicion: null, encuadre: { bloques: [] }, elementos: [] });
  });
});

describe("cada grupo del panel escribe lo que dice", () => {
  const editar = (id: string, f: (e: Escena) => Escena) => {
    const r = editarEscena(t0, R, id, f);
    expect(r.causa).toBeNull();
    return escena(r.documento, id);
  };

  it("Texto: titular, apoyo, puntos, alinear y lectura", () => {
    const e = editar("e_texto", (x) => ponerTexto(x, { titular: "Hallazgos", apoyo: "Bajada", puntos: ["Uno", "Dos"], alinear: "centro", lectura: "Lectura" }));
    expect(e).toMatchObject({ titular: "Hallazgos", apoyo: "Bajada", puntos: ["Uno", "Dos"], alinear: "centro", lectura: "Lectura" });
  });

  it("Elementos: cifra de una agrupación declarada, cita, imagen de un logo y forma; se cambian y se quitan", () => {
    const logo = t0.identidad.logos[0].id;
    let e = escena(t0, "e_dos_lado");
    e = agregarElemento(e, { tipo: "cifra", bloque: "b_sexo", lado: null, codigo: null }).escena;
    e = agregarElemento(e, { tipo: "cita" }).escena;
    e = agregarElemento(e, { tipo: "imagen", imagen: logo, alt: "Logo" }).escena;
    e = agregarElemento(e, { tipo: "forma", figura: "flecha" }).escena;
    e = cambiarElemento(e, "x_cita1", { texto: "De noche no salimos.", autor: "Vecina" });
    const d = editar("e_dos_lado", () => e);
    expect(d.elementos.map((x) => x.tipo)).toEqual(["cifra", "cita", "imagen", "forma"]);
    expect(d.elementos[1]).toMatchObject({ texto: "De noche no salimos.", autor: "Vecina" });
    expect(d.elementos[2]).toMatchObject({ imagen: logo, caja: { x: expect.any(Number) } });
    expect(editar("e_dos_lado", () => quitarElemento(d, "x_forma1")).elementos.map((x) => x.tipo)).toEqual(["cifra", "cita", "imagen"]);
    const agrupacion = editar("e_uno_texto", (x) => cambiarElemento(x, "x1", { codigo: "desfavorable", vista: "pictograma" }));
    expect(agrupacion.elementos[0]).toMatchObject({ tipo: "cifra", codigo: "desfavorable", vista: "pictograma" });
  });

  it("Elementos: con doce no entra otro", () => {
    let e = escena(t0, "e_dos_lado");
    for (let i = 0; i < 12; i += 1) e = agregarElemento(e, { tipo: "cita" }).escena;
    expect(e.elementos.length).toBe(12);
    expect(agregarElemento(e, { tipo: "cita" })).toEqual({ escena: e, id: null });
  });

  it("Estado: filtro declarado, opción resaltada y comparar por", () => {
    const e = editar("e_dos_principal", (x) => ponerResaltada(ponerFiltro(x, [{ variable: "E2_sex", codigo: "2" }]), "1"));
    expect(e.estado).toEqual({ filtro: [{ variable: "E2_sex", codigo: "2" }], resaltada: "1", comparar: null, diferencias: escena(t0, "e_dos_principal").estado.diferencias });
  });

  it("Movimiento: llegada, por partes y segundos (de 2 a 120)", () => {
    const e = editar("e_tres_fila", (x) => ponerMovimiento(x, { llegada: "fundido", por_partes: false, segundos: 500 }));
    expect(e.movimiento).toEqual({ llegada: "fundido", por_partes: false, segundos: 120 });
  });

  it("Encuadre: un gráfico propio nuevo entra al recorrido y a la escena; quitarlo lo saca de los dos", () => {
    const consulta = { medida: "frecuencia" as const, variables: ["A7_trust"], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null };
    const r = agregarGraficoPropio(t0, R, "e_uno_texto", { tipo: "barras", consulta, titulo: "Confianza" }, fija);
    expect(r.causa).toBeNull();
    expect(r.id).not.toBeNull();
    const e = escena(r.documento, "e_uno_texto");
    expect(e.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_confianza", r.id]);
    expect(e.composicion).toBe("dos-lado");
    expect(r.documento.recorridos[0].graficos.map((g) => g.id)).toContain(r.id);
    const q = quitarGraficoPropio(r.documento, R, "e_uno_texto", r.id as string);
    expect(escena(q.documento, "e_uno_texto").encuadre.bloques.map((x) => x.bloque)).toEqual(["b_confianza"]);
    expect(q.documento.recorridos[0].graficos.map((g) => g.id)).toEqual(["g_trabajo"]);
  });

  it("escena de paso nuevo: la escena se lee de la lámina", () => {
    expect(escenaDelPaso(t0, r0, r0.pasos[2]).id).toBe("e_uno_texto");
  });
});

// Test 14 de 21.7: una operación que cambia el encuadre suelta la tarjeta de diferencias si su bloque o su lado ya no
// está; sin eso, el motor rechaza la escena (y `editarEscena` deja el documento como estaba, con la causa).
describe("la tarjeta de diferencias sigue al encuadre (contrato E3, 21.5)", () => {
  const SIMPLE = "e_dos_principal"; // tarjeta en b_confianza, con b_sexo al lado
  const LADOS = "e_comparacion_bloques"; // tarjeta en b_informacion, lado b
  const editar = (id: string, f: (e: Escena) => Escena) => {
    const r = editarEscena(t0, R, id, f);
    expect(r.causa).toBeNull();
    return escena(r.documento, id);
  };
  const DIF = { bloque: "b_confianza", lado: null, variable: "A7_trust", codigo: "1", por: "E2_sex", otra: null };

  it("el documento de prueba trae las dos tarjetas", () => {
    expect(escena(t0, SIMPLE).estado.diferencias).toEqual(DIF);
    expect(escena(t0, LADOS).estado.diferencias).toMatchObject({ bloque: "b_informacion", lado: "b" });
  });

  it("quitar el bloque de la tarjeta la suelta; quitar otro bloque la conserva", () => {
    const sin = editar(SIMPLE, (e) => quitarBloque(e, "b_confianza"));
    expect(sin.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_sexo"]);
    expect(sin.estado.diferencias).toBeNull();
    expect(editar(SIMPLE, (e) => quitarBloque(e, "b_sexo")).estado.diferencias).toEqual(DIF);
  });

  it("borrar el bloque del tablero la suelta en la escena recompuesta", () => {
    expect(escenaSinBloques(escena(t0, SIMPLE), new Set(["b_confianza"]))?.estado.diferencias).toBeNull();
    expect(escenaSinBloques(escena(t0, SIMPLE), new Set(["b_sexo"]))?.estado.diferencias).toEqual(DIF);
  });

  it("pasar a una comparación o salir de ella la suelta: cambia el corte de la cifra", () => {
    expect(editar(SIMPLE, (e) => ponerComposicion(e, "comparacion")).estado.diferencias).toBeNull();
    expect(editar(LADOS, (e) => ponerComposicion(e, "dos-lado")).estado.diferencias).toBeNull();
  });

  it("otra composición con el mismo bloque la conserva", () => {
    expect(editar(SIMPLE, (e) => ponerComposicion(e, "dos-lado")).estado.diferencias).toEqual(DIF);
  });

  it("cambiar el bloque de su lado la suelta; cambiar el otro lado la conserva", () => {
    expect(editar(LADOS, (e) => ponerBloqueDeLado(e, "b", "b_confianza")).estado.diferencias).toBeNull();
    expect(editar(LADOS, (e) => ponerBloqueDeLado(e, "a", "b_confianza")).estado.diferencias).toMatchObject({ bloque: "b_informacion", lado: "b" });
  });

  it("una escena de clase no lleva tarjeta", () => {
    expect(editar(SIMPLE, (e) => ponerClase(e, "texto")).estado.diferencias).toBeNull();
  });

  it("comparar por una pregunta suelta la tarjeta, y poner la tarjeta suelta comparar (decisión D1)", () => {
    const comparada = editar(SIMPLE, (e) => ponerComparar(e, "M3_edu"));
    expect(comparada.estado).toMatchObject({ comparar: "M3_edu", diferencias: null });
    expect(editar(SIMPLE, (e) => ponerComparar(e, null)).estado.diferencias).toEqual(DIF);
    const devuelta = editar(SIMPLE, (e) => ponerDiferencias(ponerComparar(e, "M3_edu"), DIF));
    expect(devuelta.estado).toMatchObject({ comparar: null, diferencias: DIF });
    expect(editar(SIMPLE, quitarDiferencias).estado.diferencias).toBeNull();
  });

  it("una tarjeta sobre un bloque que no está: el motor la rechaza con la causa en llano, y recomponer la suelta", () => {
    const mala = ponerDiferencias(escena(t0, SIMPLE), { ...DIF, bloque: "b_mapa" });
    expect(validarEscena(mala, t0, r0)?.mensaje).toBe("La tarjeta de diferencias sale de un gráfico que no está en la escena.");
    expect(recomponer(mala).estado.diferencias).toBeNull();
  });
});

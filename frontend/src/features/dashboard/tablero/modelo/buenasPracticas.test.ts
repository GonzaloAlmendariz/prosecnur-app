import { describe, expect, it } from "vitest";

import { escenasDelRecorrido } from "../escenas/entradas";
import { tableroDePrueba } from "../recorridos/recorridosDePrueba";
import { baseDeLectura } from "./bases";
import { avisosDeLaEscena, cuentaDelGuion, revisarGuion, type AvisoDeGuion } from "./buenasPracticas";
import { entradaDe, escenaEnBlanco, pasoConEscena, recomponer } from "./operacionesDeEscenas";
import type { Escena, Tablero } from "./tipos";

const t0 = tableroDePrueba();
const R = t0.recorridos[0].id;
const pagina = escenasDelRecorrido(t0, t0.recorridos[0]).find((e) => e.id === "e_uno_texto")!.encuadre.pagina;

/** El tablero de prueba con el primer recorrido reemplazado por estas escenas. */
function conEscenas(escenas: Escena[], t: Tablero = t0): Tablero {
  return { ...t, recorridos: t.recorridos.map((r, i) => (i === 0 ? { ...r, pasos: escenas.map((e) => pasoConEscena(t, e)) } : r)) };
}
const grafico = (id: string, cambios: Partial<Escena> = {}, bloques = ["b_confianza"]) =>
  recomponer(escenaEnBlanco(id, { encuadre: { pagina, bloques: bloques.map((b) => entradaDe(b)), principal: null }, titular: `Titular de ${id}`, ...cambios }));
const portada = escenaEnBlanco("p", { clase: "portada", titular: "Estudio" });
const cierre = escenaEnBlanco("c", { clase: "cierre", titular: "Ficha técnica" });
const revisar = (t: Tablero) => revisarGuion(t, t.recorridos[0]);
const codigos = (avisos: readonly AvisoDeGuion[]) => avisos.map((a) => a.codigo);
const aplicar = (t: Tablero, a: AvisoDeGuion | undefined) => {
  expect(a?.arreglo).toBeTruthy();
  return a!.arreglo!.aplicar(t);
};

describe("revisión del guion: estructura", () => {
  it("un recorrido bien armado no tiene avisos (verde por conformidad: las demás pruebas lo ponen rojo)", () => {
    expect(revisar(conEscenas([portada, grafico("a"), grafico("b", { titular: "Otro titular" }, ["b_sexo"]), cierre]))).toEqual([]);
  });

  it("sin portada, lo dice y el arreglo la pone primera con el título del estudio", () => {
    const t = conEscenas([grafico("a"), grafico("b", {}, ["b_sexo"]), cierre]);
    const a = revisar(t).find((x) => x.codigo === "sin_portada");
    expect(a?.escena).toBeNull();
    const arreglado = aplicar(t, a);
    const primera = escenasDelRecorrido(arreglado, arreglado.recorridos[0])[0];
    expect(primera.clase).toBe("portada");
    expect(primera.titular).toBe(t.identidad.titulo);
    expect(codigos(revisar(arreglado))).not.toContain("sin_portada");
  });

  it("sin cierre, el arreglo agrega la ficha técnica al final", () => {
    const t = conEscenas([portada, grafico("a"), grafico("b", {}, ["b_sexo"])]);
    const arreglado = aplicar(t, revisar(t).find((x) => x.codigo === "sin_cierre"));
    const escenas = escenasDelRecorrido(arreglado, arreglado.recorridos[0]);
    expect(escenas[escenas.length - 1].clase).toBe("cierre");
    expect(codigos(revisar(arreglado))).not.toContain("sin_cierre");
  });

  it("una racha de más de 7 escenas con datos pide un separador a la mitad", () => {
    const racha = Array.from({ length: 9 }, (_, i) => grafico(`g${i}`, { titular: `Titular ${i}` }, [i % 2 ? "b_sexo" : "b_confianza"]));
    const t = conEscenas([portada, ...racha, cierre]);
    const a = revisar(t).find((x) => x.codigo === "sin_separadores");
    expect(a?.texto).toBe("Las escenas 2 a 10 van seguidas sin separador. Uno cada 5 a 7 escenas marca dónde empieza cada tema.");
    const arreglado = aplicar(t, a);
    expect(escenasDelRecorrido(arreglado, arreglado.recorridos[0])[5].clase).toBe("separador");
    expect(codigos(revisar(arreglado))).not.toContain("sin_separadores");
    // Con siete seguidas no hace falta.
    expect(codigos(revisar(conEscenas([portada, ...racha.slice(0, 7), cierre])))).not.toContain("sin_separadores");
  });

  it("más de 20 escenas con datos sugiere partir el recorrido", () => {
    const muchas = Array.from({ length: 21 }, (_, i) => grafico(`g${i}`, { titular: `Titular ${i}` }, [i % 2 ? "b_sexo" : "b_confianza"]));
    expect(revisar(conEscenas([portada, ...muchas, cierre])).find((x) => x.codigo === "recorrido_largo")?.texto).toMatch(/^El recorrido tiene 21 escenas con datos\./);
  });
});

describe("revisión del guion: una idea por escena y ritmo", () => {
  it("titular sin escribir, largo o repetido", () => {
    const largo = "La confianza en la municipalidad distrital cae en los tres distritos del sur de la ciudad este año";
    const t = conEscenas([portada, grafico("a", { titular: "" }), grafico("b", { titular: largo }, ["b_sexo"]), grafico("c", { titular: largo.toUpperCase() }, ["b_informacion"]), cierre]);
    const avisos = revisar(t);
    expect(avisosDeLaEscena(avisos, "a").map((x) => [x.codigo, x.gravedad])).toEqual([["sin_titular", "aviso"]]);
    expect(codigos(avisosDeLaEscena(avisos, "b"))).toEqual(["titular_largo"]);
    expect(avisosDeLaEscena(avisos, "c").find((x) => x.codigo === "titular_repetido")?.texto).toBe("El titular repite el de la escena 3: dos escenas con el mismo titular parecen la misma.");
  });

  it("puntos que no se ven, un punto largo y mucho texto en pantalla", () => {
    const punto = "Cada punto con seis palabras justas";
    const largo = Array.from({ length: 60 }, () => "palabra").join(" ");
    const texto = escenaEnBlanco("x", { clase: "texto", titular: "Hallazgos", puntos: [punto, largo, punto, punto, punto] });
    const t = conEscenas([portada, texto, grafico("a"), cierre]);
    const x = avisosDeLaEscena(revisar(t), "x");
    expect(codigos(x)).toEqual(["puntos_ocultos", "punto_largo", "mucho_texto"]);
    expect(x[0].texto).toBe("La escena tiene 5 puntos y muestra solo 3: 2 puntos no se ven.");
    expect(x[1].texto).toBe("El punto 2 tiene 60 palabras: un punto se lee mejor en una o dos líneas.");
    // Una escena con gráfico no dibuja sus puntos: no cuentan.
    expect(avisosDeLaEscena(revisar(conEscenas([portada, grafico("a", { puntos: [largo, largo, largo, largo] }), cierre])), "a")).toEqual([]);
  });

  it("la duración declarada que no alcanza para leer se arregla con los segundos de la lectura", () => {
    const apoyo = Array.from({ length: 40 }, () => "palabra").join(" ");
    const t = conEscenas([portada, grafico("a", { apoyo, movimiento: { llegada: null, por_partes: null, segundos: 5 } }), cierre]);
    const a = revisar(t).find((x) => x.codigo === "tiempo_corto");
    expect(a?.texto).toBe("En la reproducción automática la escena dura 5 s y leerla toma unos 16 s.");
    const arreglado = aplicar(t, a);
    expect(escenasDelRecorrido(arreglado, arreglado.recorridos[0])[1].movimiento.segundos).toBe(16);
    expect(codigos(revisar(arreglado))).not.toContain("tiempo_corto");
  });

  it("dos escenas seguidas con lo mismo a la vista: el arreglo borra la segunda", () => {
    const t = conEscenas([portada, grafico("a"), grafico("b", { titular: "Otro" }), cierre]);
    const a = revisar(t).find((x) => x.codigo === "escena_repetida");
    expect(a?.escena).toBe("b");
    const arreglado = aplicar(t, a);
    expect(arreglado.recorridos[0].pasos.map((p) => p.id)).toEqual(["p", "a", "c"]);
    // Con otra forma de "Ver como" no es la misma escena.
    const otraForma = grafico("b", { titular: "Otro", encuadre: { pagina, bloques: [{ ...entradaDe("b_confianza"), comparar_forma: "tabla" }], principal: null } });
    expect(codigos(revisar(conEscenas([portada, grafico("a"), otraForma, cierre])))).not.toContain("escena_repetida");
  });

  it("cuatro gráficos en rejilla, sin uno principal, sugiere partirla; más de tres anotaciones también se dicen", () => {
    const t = conEscenas([portada, grafico("a", {}, ["b_cifras", "b_sexo", "b_confianza", "b_informacion"]), cierre]);
    expect(codigos(avisosDeLaEscena(revisar(t), "a"))).toContain("muchos_graficos");
    const anotada = escenasDelRecorrido(t0, t0.recorridos[0]).find((e) => e.id === "e_uno_texto")!;
    const ancla = anotada.elementos.find((el) => el.tipo === "anotacion")!;
    const cuatro = { ...anotada, elementos: [1, 2, 3, 4].map((k) => ({ ...ancla, id: `n${k}` })) };
    expect(codigos(avisosDeLaEscena(revisar(conEscenas([portada, cuatro, cierre])), cuatro.id))).toContain("muchas_anotaciones");
  });
});

describe("revisión del guion: accesibilidad", () => {
  it("una imagen sin texto alternativo es un aviso", () => {
    const img = escenaEnBlanco("i", { clase: "imagen", titular: "El distrito", elementos: [{ id: "x1", tipo: "imagen", imagen: "logo", alt: " ", caja: null }] });
    const t = conEscenas([portada, img, grafico("a"), cierre]);
    expect(avisosDeLaEscena(revisar(t), "i").map((x) => [x.codigo, x.gravedad])).toEqual([["imagen_sin_alt", "aviso"]]);
  });

  it("los colores propios de una lista que se confunden con deuteranopía se dicen con el nombre de sus opciones", () => {
    const pag = t0.paginas.find((p) => p.bloques.some((b) => b.id === "b_sexo"))!;
    const bloque = pag.bloques.find((b) => b.id === "b_sexo")!;
    const variable = bloque.consulta!.variables[0];
    const base = baseDeLectura(t0, pag, bloque);
    // Ocre y mostaza: a la vista común se distinguen (ΔE 18); con deuteranopía, no.
    const t = conEscenas([portada, grafico("a", {}, ["b_sexo"]), cierre], { ...t0, paletas: { ...t0.paletas, [base]: { sexo: { "1": "#c8742b", "2": "#2a9d8f", "3": "#b0921a" } } } });
    const datos = { listas: { [variable]: { lista: "sexo", escala: false, opciones: ["1", "2", "3"] } }, categorias: { [variable]: { "1": "Hombre", "2": "Mujer", "3": "Otro" } } };
    const a = revisarGuion(t, t.recorridos[0], datos).filter((x) => x.codigo === "colores_confundidos");
    expect(a.map((x) => x.texto)).toEqual(['Los colores de "Hombre" y "Otro" se confunden con deuteranopía: quien la tiene no los distingue en el gráfico.']);
    // En una lista ordenada, dos vecinas parecidas no cuentan: su orden las distingue.
    const ordenada = { [variable]: { lista: "sexo", escala: true, opciones: ["1", "3", "2"] } };
    expect(revisarGuion(t, t.recorridos[0], { ...datos, listas: ordenada }).filter((x) => x.codigo === "colores_confundidos")).toEqual([]);
    // Sin colores propios, no se revisa nada (los de la casa tienen su propia prueba).
    expect(revisarGuion(conEscenas([portada, grafico("a", {}, ["b_sexo"]), cierre]), t0.recorridos[0], datos).filter((x) => x.codigo === "colores_confundidos")).toEqual([]);
  });
});

describe("cuenta del guion", () => {
  it("concuerda en número", () => {
    const a = (gravedad: AvisoDeGuion["gravedad"]): AvisoDeGuion => ({ id: gravedad, codigo: "sin_titular", gravedad, escena: null, texto: "", arreglo: null });
    expect(cuentaDelGuion([])).toBe("");
    expect(cuentaDelGuion([a("aviso")])).toBe("1 aviso");
    expect(cuentaDelGuion([a("aviso"), a("sugerencia"), a("sugerencia")])).toBe("1 aviso y 2 sugerencias");
  });
});

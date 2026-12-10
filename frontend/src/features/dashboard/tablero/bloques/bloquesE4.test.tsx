// @vitest-environment happy-dom
/**
 * Bloques de la etapa E4 con resultados de la forma del motor: el cruce (una
 * celda por opción y segmento, con la base de cada segmento en `denominador`),
 * partes por pregunta y el promedio. Reglas de cifras: base menor que 5 sin
 * cifra; de 5 a 29 conteos sin proporción (en un mapa de calor o un radar, la
 * celda o el vértice no se dibuja y se dice la causa); toda cifra declara su
 * base; nada se calcula en el navegador.
 */
import { act, type JSX } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BloqueProps, CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Resultado } from "../modelo/tipos";
import { CorteBloque } from "./CorteBloque";
import { Cruce } from "./Cruce";
import { Dispersion, puntosDeDispersion } from "./Dispersion";
import { FichaTecnica } from "./FichaTecnica";
import { Hallazgo, partesDeLaFrase } from "./Hallazgo";
import { Imagen } from "./Imagen";
import { ladosDeCifrasFinales, Lineas, marcasDelEje } from "./Lineas";
import { MapaCalor, textoDeLoQueFalta } from "./MapaCalor";
import { bloqueDePrueba, contextoDePrueba } from "./pruebaDeBloques";
import { Radar, tramosDelContorno } from "./Radar";
import { componenteDe, tieneVista } from "./registro";
import { BloqueSinVista } from "./BloqueMarco";
import { parrafos, Texto } from "./Texto";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const ctx = (extra: Partial<ContextoDeBloque> = {}): ContextoDeBloque => ({ ...contextoDePrueba([], { M3_edu: "Nivel educativo" }), ...extra });
const pintar = (C: (p: BloqueProps) => JSX.Element, b: Bloque, r: Resultado | null, contexto = ctx(), extra: Partial<BloqueProps> = {}) =>
  act(() => root.render(<C bloque={b} carga={{ estado: "listo", resultado: r } as CargaDeBloque} contexto={contexto} resaltado={null} {...extra} />));
const texto = () => host.textContent ?? "";
const pie = () => host.querySelector(".tb-bloque-pie")?.textContent ?? "";

type C = [codigo: string, etiqueta: string, seg: string, segEt: string, valor: number | null, n: number | null, estado: string, den: number | null];
const celdasCruce = (cs: C[]) =>
  cs.map(([codigo, etiqueta, seg, segEt, valor, n, estado, den]) => ({ codigo, etiqueta, segmento_codigo: seg, segmento_etiqueta: segEt, valor, n, denominador: den, estado }));
const res = (o: Record<string, unknown>): Resultado => {
  const r = normalizarResultado({ medida: "cruce", variables: ["A7"], cruce: "M3_edu", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario", proporciones_suman_uno: null, base: 1283, avisos: [], celdas: [], ...o });
  if (!r) throw new Error("vacío");
  return r;
};

// Cruce de acnur_acg: una pregunta de sí y no por nivel educativo; Primaria con 22 casos (conteos) y otra con 3.
const cruce = res({
  celdas: celdasCruce([
    ["1", "Sí", "2", "Secundaria", 0.431, 250, "publicable", 580],
    ["2", "No", "2", "Secundaria", 0.569, 330, "publicable", 580],
    ["1", "Sí", "1", "Primaria o menos", null, 15, "base_insuficiente", 22],
    ["2", "No", "1", "Primaria o menos", null, 7, "base_insuficiente", 22],
    ["1", "Sí", "9", "Otro", null, null, "suprimida", 3],
    ["2", "No", "9", "Otro", null, null, "suprimida", 3],
  ]),
});
const bCruce = bloqueDePrueba("cruce", { medida: "cruce", variables: ["A7"], cruce: "M3_edu" }, { titulo: "Confía, por nivel" });

describe("Cruce", () => {
  it("apiladas: tramos por segmento con su porcentaje, conteos sin proporción y la causa de un segmento sin cifra", () => {
    pintar(Cruce, bCruce, cruce);
    const filas = [...host.querySelectorAll(".tb-cruce-fila")];
    expect(filas).toHaveLength(3);
    expect(filas[0].querySelector(".tb-cruce-rot")?.textContent).toBe("Secundaria580 casos");
    expect(filas[0].querySelectorAll(".tb-tramos-tacto > span")).toHaveLength(2);
    expect(filas[0].querySelector<HTMLElement>(".tb-tramos-tacto > span")?.style.flexBasis).toBe("43.100%");
    expect(filas[1].querySelector(".tb-tramos")).toBeNull();
    expect(filas[1].querySelector(".tb-escala-conteo")?.textContent).toContain("15");
    // Una celda oculta no trae su base: la pista dice "Sin cifra" y la causa va al pie.
    expect(filas[2].querySelector(".tb-escala-pista.is-vacia")?.textContent).toBe("Sin cifra");
    expect(texto()).toContain("Sin cifra: respuestas con menos de 5 casos o que permitirían deducir una que los tiene.");
    expect(pie()).toContain("Base: 1,283 casos");
    // Tabla equivalente para el lector de pantalla, con la base de cada segmento.
    expect(host.querySelector(".tb-solo-lector table caption")?.textContent).toBe("Cifras del cruce");
    expect(host.querySelector(".tb-solo-lector table")?.textContent).toContain(`43.1${E}%`);
  });

  it("agrupadas: una barra por segmento dentro de cada opción", () => {
    pintar(Cruce, { ...bCruce, aspecto: { ...bCruce.aspecto, modo_cruce: "agrupadas" } }, cruce);
    const grupos = [...host.querySelectorAll(".tb-agrupada")];
    expect(grupos.map((g) => g.querySelector(".tb-agrupada-rot")?.textContent)).toEqual(["Sí", "No"]);
    expect(grupos[0].querySelectorAll(".tb-agrupada-fila")).toHaveLength(3);
    expect(grupos[0].querySelectorAll("small")[1]?.textContent).toBe("15 casos");
  });

  it("sin segmento dice qué falta", () => {
    pintar(Cruce, { ...bCruce, consulta: { ...bCruce.consulta!, cruce: null } }, cruce);
    expect(texto()).toContain("Sin segmento");
  });
});

// Mapa de calor y líneas: dos preguntas, cada una su cruce, con el porcentaje de "Sí" como cifra comparada.
const parte = (v: string, cs: C[]) => ({ clave: v, resultado: { medida: "cruce", variables: [v], cruce: "M3_edu", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario", proporciones_suman_uno: null, base: 1283, avisos: [], celdas: celdasCruce(cs) } });
const dos = res({
  variables: ["A1", "A7"],
  partes: [
    parte("A1", [["1", "Sí", "1", "Primaria", 0.8, 160, "publicable", 200], ["1", "Sí", "2", "Secundaria", 0.76, 440, "publicable", 580], ["1", "Sí", "3", "Superior", null, 12, "base_insuficiente", 20]]),
    parte("A7", [["1", "Sí", "1", "Primaria", 0.42, 84, "publicable", 200], ["1", "Sí", "2", "Secundaria", null, null, "suprimida", 580], ["1", "Sí", "3", "Superior", 0.43, 9, "base_insuficiente", 20]]),
  ],
});
const varias = (tipo: "mapa_calor" | "lineas" | "dispersion") =>
  bloqueDePrueba(tipo, { medida: "cruce", variables: ["A1", "A7"], cruce: "M3_edu" }, { titulo: "Acuerdo por nivel", codigo: "1", enunciados: { A1: "Huyen por violencia", A7: "Respetan las normas" } });

describe("Mapa de calor", () => {
  it("sin columnas o sin cifra elegida dice qué falta también en la Vista previa; con la elección hecha dibuja (R6)", () => {
    const lector = ctx({ modo: "lector" });
    pintar(MapaCalor, { ...varias("mapa_calor"), consulta: { ...varias("mapa_calor").consulta!, cruce: null } }, null, lector);
    expect(texto()).toContain("Mapa sin columnas");
    expect(texto()).toContain("El bloque no tiene la pregunta que forma las columnas.");
    // Sin cifra elegida parte de la primera opción y lo dice en el pie (`cifraDePartida`): nunca un mapa vacío.
    const sinCifra = { ...varias("mapa_calor"), aspecto: { titulo: "Acuerdo por nivel" } };
    pintar(MapaCalor, sinCifra, dos, lector);
    expect(texto()).not.toContain("Mapa sin cifra");
    expect(host.querySelector(".tb-calor")).not.toBeNull();
    expect(texto()).toContain("Primera opción de la lista: Sí, en porcentaje");
    pintar(MapaCalor, varias("mapa_calor"), dos, lector);
    expect(host.querySelectorAll(".tb-calor-celda").length).toBe(6);
  });

  it("pinta las cifras publicadas y deja en blanco, con su causa, la oculta y la de base de 5 a 29", () => {
    pintar(MapaCalor, varias("mapa_calor"), dos);
    const celdas = [...host.querySelectorAll(".tb-calor-celda")];
    expect(celdas).toHaveLength(6);
    expect(celdas[0].textContent).toBe("80");
    expect(celdas.filter((c) => c.classList.contains("is-vacia"))).toHaveLength(3);
    expect(celdas[2].textContent).toBe("12");
    expect(celdas[2].getAttribute("style") ?? "").not.toContain("--tb-calor");
    expect(texto()).toContain("Celdas en blanco: menos de 5 casos, base de 5 a 29 casos");
    expect(pie()).toBe('Porcentaje de "Sí", por Nivel educativo. Base: 1,283 casos.');
    expect(host.querySelector(".tb-calor")?.getAttribute("aria-hidden")).toBe("true");
    expect(host.querySelector(".tb-solo-lector table")).not.toBeNull();
  });

  it("lleva la leyenda de su escala de color: de 0 % a 100 % con la rampa entre ambos", () => {
    pintar(MapaCalor, varias("mapa_calor"), dos);
    const leyenda = host.querySelector("ul.tb-calor-leyenda[aria-label='Escala de color']");
    expect(leyenda).not.toBeNull();
    expect([...(leyenda?.querySelectorAll("span") ?? [])].map((s) => s.textContent)).toEqual([`0${E}%`, `100${E}%`]);
    expect(leyenda?.querySelector("i.tb-calor-rampa[aria-hidden='true']")).not.toBeNull();
  });

  it("en promedio, la leyenda y el pie dicen la escala; sin rótulo de las columnas no se nombra la pregunta", () => {
    const promedio = bloqueDePrueba("mapa_calor", { medida: "promedio", variables: ["A1"], cruce: "M3_edu" }, { titulo: "Acuerdo por nivel" });
    const deA1 = parte("A1", [["promedio", "Promedio", "1", "Primaria", 3.4, 160, "publicable", 200]]);
    const deEscala = res({ medida: "promedio", variables: ["A1"], partes: [{ ...deA1, resultado: { ...deA1.resultado, medida: "promedio", codigos: ["1", "2", "3", "4", "5"] } }] });
    pintar(MapaCalor, promedio, deEscala, contextoDePrueba());
    expect(pie()).toMatch(/^Promedio, en la escala de 1 a 5\./);
    const leyenda = host.querySelector("ul.tb-calor-leyenda");
    expect([...(leyenda?.querySelectorAll("span") ?? [])].map((s) => s.textContent)).toEqual(["1", "5"]);
  });

  it("sin cifra elegida parte de la primera opción y lo dice en el pie; sin ninguna opción, dice qué falta", () => {
    pintar(MapaCalor, { ...varias("mapa_calor"), aspecto: {} }, dos);
    expect(texto()).toContain("Primera opción de la lista: Sí, en porcentaje, por Nivel educativo.");
    expect(textoDeLoQueFalta("cifra", "lector").titulo).toBe("Mapa sin cifra");
    expect(textoDeLoQueFalta("cifra", "lector").detalle).not.toContain("en el panel");
    expect(textoDeLoQueFalta("cifra", "editor").detalle).toBe("Elige en el panel la opción, la agrupación o el promedio que se compara.");
  });
});

describe("Líneas", () => {
  it("una línea por pregunta a lo largo del segmento; se corta donde no hay cifra y lo dice", () => {
    pintar(Lineas, varias("lineas"), dos);
    expect([...host.querySelectorAll(".tb-lineas-x > span > b")].map((s) => s.textContent)).toEqual(["Primaria", "Secundaria", "Superior"]);
    // La base de cada categoría va debajo de su nombre.
    expect([...host.querySelectorAll(".tb-lineas-x > span > small")].map((s) => s.textContent)).toEqual(["200 casos", "580 casos", "20 casos"]);
    expect(host.querySelectorAll(".tb-lineas-punto")).toHaveLength(3);
    expect(texto()).toContain("La línea se corta donde la cifra no se publica");
    expect(host.querySelector(".tb-lineas svg text")).toBeNull();
  });

  it("dos cifras finales casi a la misma altura no se pisan: una sube y la otra baja", () => {
    const l = ladosDeCifrasFinales([{ clave: "A1", y: 20 }, { clave: "A3", y: 52 }, { clave: "A5", y: 54 }]);
    expect(l.get("A1")).toBeUndefined();
    expect(l.get("A3")).toBe("arriba");
    expect(l.get("A5")).toBe("abajo");
  });

  it("las marcas del eje encierran las cifras publicadas", () => {
    const e = marcasDelEje([0.42, 0.8], { tipo: "proporcion", min: 0, max: 1 });
    expect(e.lo).toBeLessThanOrEqual(0.42);
    expect(e.hi).toBeGreaterThanOrEqual(0.8);
  });
});

describe("Dispersión", () => {
  it("ubica las categorías con cifra en los dos ejes y nombra las que quedan fuera", () => {
    const [p1, p2] = dos.partes;
    expect(puntosDeDispersion(p1, p2, { tipo: "codigo", codigo: "1" })).toEqual({ dentro: [{ etiqueta: "Primaria", x: 0.8, y: 0.42, base: 200 }], fuera: ["Secundaria", "Superior"] });
    pintar(Dispersion, varias("dispersion"), dos);
    expect(host.querySelectorAll(".tb-dispersion-punto")).toHaveLength(1);
    expect(texto()).toContain("Fuera del gráfico: Secundaria y Superior.");
  });
});

describe("Radar", () => {
  const parteSola = (v: string, valor: number | null, estado = "publicable", n: number | null = 600) => ({
    clave: v,
    resultado: { medida: "frecuencia", variables: [v], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 1283, avisos: [], celdas: [{ codigo: "fav", etiqueta: "De acuerdo", segmento_codigo: null, segmento_etiqueta: null, valor, n, denominador: 1283, estado }] },
  });
  const r = res({ medida: "frecuencia", cruce: null, variables: ["A1", "A2", "A3", "A4"], partes: [parteSola("A1", 0.77), parteSola("A2", 0.84), parteSola("A3", null, "base_insuficiente", 20), parteSola("A4", 0.18)] });
  const b = bloqueDePrueba("radar", { variables: ["A1", "A2", "A3", "A4"] }, { titulo: "Actitudes", codigo: "fav" });

  it("un eje por pregunta; el vértice sin cifra no se dibuja y la lista dice la causa", () => {
    pintar(Radar, b, r);
    expect(host.querySelectorAll(".tb-radar-rot")).toHaveLength(4);
    expect(host.querySelectorAll(".tb-radar-punto")).toHaveLength(3);
    expect(host.querySelector("polygon.tb-radar-serie")).toBeNull();
    expect(host.querySelectorAll("polyline.tb-radar-serie").length).toBeGreaterThan(0);
    const valores = [...host.querySelectorAll(".tb-radar-valores li b")].map((x) => x.textContent);
    expect(valores).toEqual([`77${E}%`, `84${E}%`, "20 casos, sin porcentaje", `18${E}%`]);
    expect(host.querySelector(".tb-radar-dibujo svg text")).toBeNull();
  });

  it("dos enunciados que empiezan igual no comparten rótulo de eje", () => {
    const enunciados = {
      A1: "Las personas refugiadas suelen huir de su país debido a violencia.",
      A2: "Las personas refugiadas pueden integrarse exitosamente en la sociedad.",
      A3: "Las personas refugiadas pueden hacer una contribución positiva a la economía.",
      A4: "La presencia de personas refugiadas puede enriquecer la vida social.",
    };
    pintar(Radar, { ...b, aspecto: { ...b.aspecto, enunciados } }, r);
    const ejes = [...host.querySelectorAll(".tb-radar-rot")].map((x) => x.textContent);
    expect(new Set(ejes).size).toBe(4);
  });

  it("con menos de tres preguntas pide completarlo", () => {
    pintar(Radar, { ...b, consulta: { ...b.consulta!, variables: ["A1", "A2"] } }, res({ medida: "frecuencia", cruce: null, partes: [parteSola("A1", 0.7), parteSola("A2", 0.8)] }));
    expect(texto()).toContain("El radar compara al menos 3 preguntas de la misma escala.");
  });

  it("el contorno se corta en el vértice que falta y da la vuelta", () => {
    expect(tramosDelContorno([0.7, 0.8, 0.9])).toEqual({ cerrado: true, tramos: [[0, 1, 2]] });
    expect(tramosDelContorno([0.7, null, 0.9, 0.5])).toEqual({ cerrado: false, tramos: [[2, 3, 0]] });
  });
});

describe("Hallazgo", () => {
  const r = res({ medida: "frecuencia", cruce: null, base: 22, corte: [{ variable: "M3_edu", codigo: "1" }], celdas: [{ codigo: "1", etiqueta: "Sí", segmento_codigo: null, segmento_etiqueta: null, valor: null, n: 19, denominador: 22, estado: "base_insuficiente" }] });
  const b = bloqueDePrueba("hallazgo", { variables: ["A7"] }, { titulo: "Hallazgo", codigo: "1", texto: "se declara satisfecho con la calidad de enseñanza." });

  it("la cifra viva en grande; con base de 5 a 29, el conteo y su aviso; la base al pie", () => {
    pintar(Hallazgo, b, r);
    expect(host.querySelector(".tb-hallazgo-cifra")?.textContent).toBe("19 de 22 casos");
    expect(texto()).toContain("se declara satisfecho con la calidad de enseñanza.");
    expect(texto()).toContain("22 casos: se muestran conteos, sin porcentajes");
  });

  it("la marca {cifra} pone la cifra dentro de la frase; sin cifra, la frase no se muestra sola", () => {
    expect(partesDeLaFrase("El {cifra} confía.")).toEqual({ antes: "El ", despues: " confía.", enLinea: true });
    const pub = res({ medida: "frecuencia", cruce: null, celdas: [{ codigo: "1", etiqueta: "Sí", segmento_codigo: null, segmento_etiqueta: null, valor: 0.436, n: 560, denominador: 1283, estado: "publicable" }] });
    pintar(Hallazgo, { ...b, aspecto: { ...b.aspecto, texto: "El {cifra} recuerda mensajes." } }, pub);
    expect(host.querySelector(".tb-hallazgo.is-en-linea")?.textContent).toBe(`El 43.6${E}% recuerda mensajes.`);
    expect(pie()).toContain("Base: 1,283 casos");
    const sin = res({ medida: "frecuencia", cruce: null, base: null, corte: [{ variable: "M3_edu", codigo: "9" }], celdas: [] });
    pintar(Hallazgo, b, sin);
    expect(texto()).toContain("Sin cifra con este filtro");
    expect(texto()).not.toContain("se declara satisfecho");
  });

  it("la cifra dice siempre de qué opción es; sin opción elegida, que es la respuesta más frecuente (R1)", () => {
    // Confía en las decisiones: la moda es "Ni de acuerdo ni en desacuerdo" (38.5 %), no la opción del título.
    const escala = res({
      medida: "frecuencia",
      cruce: null,
      base: 200,
      celdas: [
        { codigo: "3", etiqueta: "Ni de acuerdo ni en desacuerdo", segmento_codigo: null, segmento_etiqueta: null, valor: 0.385, n: 77, denominador: 200, estado: "publicable" },
        { codigo: "4", etiqueta: "De acuerdo", segmento_codigo: null, segmento_etiqueta: null, valor: 0.27, n: 54, denominador: 200, estado: "publicable" },
      ],
    });
    const sinOpcion = { ...b, aspecto: { titulo: "Confía en las decisiones del rectorado", texto: "confía en las decisiones del rectorado." } };
    pintar(Hallazgo, sinOpcion, escala);
    expect(host.querySelector(".tb-hallazgo-cifra")?.textContent).toBe(`38.5${E}%`);
    expect(host.querySelector(".tb-hallazgo-opcion")?.textContent).toBe("Respuesta más frecuente en el total: Ni de acuerdo ni en desacuerdo");
    // Con la cifra dentro de la frase, la opción va debajo.
    pintar(Hallazgo, { ...sinOpcion, aspecto: { ...sinOpcion.aspecto, texto: "El {cifra} confía." } }, escala);
    expect(host.querySelector(".tb-hallazgo-opcion")?.textContent).toBe("Respuesta más frecuente en el total: Ni de acuerdo ni en desacuerdo");
    // Con la opción elegida, su nombre.
    pintar(Hallazgo, { ...sinOpcion, aspecto: { ...sinOpcion.aspecto, codigo: "4" } }, escala);
    expect(host.querySelector(".tb-hallazgo-cifra")?.textContent).toBe(`27.0${E}%`);
    expect(host.querySelector(".tb-hallazgo-opcion")?.textContent).toBe("De acuerdo");
  });
});

describe("Texto, Ficha técnica, Filtro e Imagen", () => {
  it("Texto: párrafos separados por línea en blanco, sin cabecera si no tiene título", () => {
    expect(parrafos("Uno.\n\nDos.")).toEqual(["Uno.", "Dos."]);
    pintar(Texto, { ...bloqueDePrueba("texto", {}, { texto: "Las cifras corresponden a mujeres." }), consulta: null }, null);
    expect(host.querySelector(".tb-texto p")?.textContent).toBe("Las cifras corresponden a mujeres.");
    expect(host.querySelector("h3")).toBeNull();
    expect(host.querySelector("article")?.getAttribute("aria-label")).toBe("Texto");
  });

  it("Ficha técnica: lo que el motor manda null se omite; lo que falta solo en el editor; no responde al filtro", () => {
    const ficha = normalizarResultado({
      medida: "ficha", variables: [], cruce: null, corte: [], ponderado: false, escala: "ficha", orden_filas: "consulta", proporciones_suman_uno: null, base: 1283, avisos: [], celdas: [],
      ficha: { casos: 1283, base: "Monitoreo territorial", ponderado: false, ponderacion: { estado: "sin_config", modo: null, columna: null, n_efectivo: null, deff: null }, tipo: "territorial", campo: { inicio: "2026-03-02", fin: "2026-03-21" }, universo: null, minimo_casos: { suprimir: 5, insuficiente: 30 }, faltan: ["universo"] },
    });
    const b = { ...bloqueDePrueba("ficha_tecnica", {}, { titulo: "Ficha técnica" }), consulta: null };
    pintar(FichaTecnica, b, ficha);
    const filas = [...host.querySelectorAll(".tb-ficha-tecnica > div")].map((d) => [d.querySelector("dt")?.textContent, d.querySelector("dd")?.textContent]);
    expect(filas).toEqual([
      ["Base", "Monitoreo territorial"],
      ["Casos", "1,283 casos"],
      ["Tipo de estudio", "Territorial"],
      ["Trabajo de campo", "Del 2 de marzo de 2026 al 21 de marzo de 2026"],
      ["Ponderación", "Sin ponderar"],
    ]);
    expect(texto()).not.toContain("Universo");
    expect(texto()).not.toContain("Falta declarar");
    expect(pie()).toBe("Estudio completo.");
    pintar(FichaTecnica, b, ficha, ctx({ modo: "editor", filtro: [{ variable: "M3_edu", codigo: "1" }] }));
    expect(texto()).toContain("Falta declarar en la Ficha del estudio el universo.");
    expect(pie()).toBe("Estudio completo, sin el filtro de Nivel educativo.");
    // La pregunta del filtro sin rótulo propio toma el nombre de la barra; sin ninguno, no inventa "otra pregunta".
    pintar(FichaTecnica, b, ficha, ctx({ modo: "lector", filtro: [{ variable: "sexo", codigo: "1" }], rotulosDeFiltros: { sexo: "Sexo" } }));
    expect(pie()).toBe("Estudio completo, sin el filtro de Sexo.");
    pintar(FichaTecnica, b, ficha, ctx({ modo: "lector", filtro: [{ variable: "sexo", codigo: "1" }] }));
    expect(pie()).toBe("Estudio completo, sin el filtro activo.");
    // Un nombre técnico de base no se muestra; sin ficha, lo dice sin inventar.
    const tecnica = normalizarResultado({ medida: "ficha", escala: "ficha", celdas: [], avisos: [], corte: [], ficha: { casos: null, base: "base_1", ponderado: false, faltan: [] } });
    pintar(FichaTecnica, b, tecnica);
    expect(texto()).not.toContain("base_1");
    expect(texto()).not.toContain("Casos");
    pintar(FichaTecnica, b, null);
    expect(texto()).toContain("Ficha sin cargar");
  });

  it("Filtro: las categorías del filtro como fichas; elegir cambia el filtro del lector", () => {
    let filtro: unknown = null;
    const b = { ...bloqueDePrueba("corte", {}, { variable: "E2_sex" }), consulta: null };
    pintar(CorteBloque, b, null, ctx({ rotulos: { E2_sex: "Sexo" }, categorias: { E2_sex: { "1": "Hombre", "2": "Mujer" } } }), { alCambiarFiltro: (f) => (filtro = f) });
    const fichas = [...host.querySelectorAll<HTMLButtonElement>(".tb-ficha")];
    expect(fichas.map((f) => f.textContent)).toEqual(["Todos", "Hombre", "Mujer"]);
    act(() => fichas[2].click());
    expect(filtro).toEqual([{ variable: "E2_sex", codigo: "2" }]);
    // En el editor se ven, pero no filtran.
    pintar(CorteBloque, b, null, ctx({ modo: "editor", categorias: { E2_sex: { "1": "Hombre" } } }));
    expect(host.querySelector<HTMLButtonElement>(".tb-ficha")?.disabled).toBe(true);
  });

  it("Imagen: sin dirección no dibuja una imagen rota", () => {
    const b = { ...bloqueDePrueba("imagen", {}, { imagen: "logo_1", alt: "Logo del estudio" }), consulta: null };
    pintar(Imagen, b, null);
    expect(host.querySelector("img")).toBeNull();
    expect(texto()).toContain("Imagen sin cargar");
    pintar(Imagen, b, null, ctx({ imagenes: { logo_1: "recursos/logo_1.png" } }));
    expect(host.querySelector("img")?.getAttribute("alt")).toBe("Logo del estudio");
  });

  it("los diez tipos de E4 tienen vista propia", () => {
    for (const t of ["cruce", "mapa_calor", "radar", "lineas", "dispersion", "hallazgo", "texto", "ficha_tecnica", "corte", "imagen"] as const) {
      expect(componenteDe(t).name).not.toBe("BloqueSinVista");
    }
  });

  it("Comparar con (R7): no se ofrece en la biblioteca y, guardado, se titula por su tipo y dice en llano que no muestra nada", () => {
    expect(tieneVista("comparar")).toBe(false);
    // Guardado con una consulta de conteo, como en el tablero del estudio real: el título no es "Casos".
    const b = bloqueDePrueba("comparar", { medida: "conteo", variables: [] }, {});
    expect(componenteDe("comparar")).toBe(BloqueSinVista);
    pintar(BloqueSinVista, b, null, ctx({ modo: "lector" }));
    expect(host.querySelector(".tb-bloque-titulo")?.textContent).toBe("Comparar con");
    expect(texto()).toContain("Este control no muestra nada en el tablero");
    expect(texto()).not.toContain("sin vista en esta versión");
    expect(texto()).not.toContain("Quítalo");
    pintar(BloqueSinVista, b, null, ctx({ modo: "editor" }));
    expect(texto()).toContain("elige Comparar por");
  });
});

describe("estado de error con enlace a la causa", () => {
  it("dibuja el enlace cuando el origen lo trae", () => {
    act(() =>
      root.render(
        <Cruce bloque={bCruce} carga={{ estado: "error", mensaje: "La lista no está confirmada como escala.", enlace: { texto: "Ir a Datos", href: "/tablero?seccion=datos" } }} contexto={ctx()} resaltado={null} />,
      ),
    );
    expect(host.querySelector<HTMLAnchorElement>(".tb-estado-enlace")?.textContent).toBe("Ir a Datos");
  });
});

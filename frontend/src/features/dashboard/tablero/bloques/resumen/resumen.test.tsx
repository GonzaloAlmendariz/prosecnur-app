// @vitest-environment happy-dom
/**
 * Gráficos de resumen: Brecha entre grupos y Pregunta filtro y subpregunta, con resultados en la forma del motor
 * (`ejemplosDeResumen.ts`). Las cifras se escriben tal como llegan; con otro número de grupos el bloque pasa a su
 * alternativa o dice su causa.
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { altoMinimoDeResumen, CAPACIDAD_DE_RESUMENES, veredictoDeResumen } from "../../modelo/capacidadDeTipos";
import { CATALOGO_DE_RESUMENES, resumenDe } from "../../modelo/catalogo";
import type { ContextoDeBloque } from "../../modelo/contratoVista";
import { ESPACIO_PORCENTAJE } from "../../modelo/formato";
import { normalizarResultado } from "../../modelo/normalizar";
import type { Bloque, Resultado } from "../../modelo/tipos";
import { bloqueDePrueba, contextoDePrueba } from "../pruebaDeBloques";
import { componenteDe } from "../registro";
import { armarBrecha, causaDeFila, sentidoCorto, textoDePorcentaje, textoDePuntos } from "./brecha";
import {
  brechaCruda,
  CINCO_GRUPOS,
  coberturaCruda,
  CUATRO_GRUPOS,
  DOS_GRUPOS,
  fortalezasCrudo,
  lineasNivelCrudo,
  NIVELES,
  panoramaCrudo,
  panoramaVariosCrudo,
  PREGUNTAS,
  PUBLICOS,
  saltoCrudo,
} from "./ejemplosDeResumen";
import { armarCobertura, armarLineasNivel, causaSinTasa, textoDeCasos } from "./lineasYCobertura";
import { armarFortalezas, armarPanorama, notaDeIntermedias, rotuloDelPunto, textoDeBajo, textoDeIndicador, ubicarRotulo, type UbicacionDelRotulo } from "./indicadores";
import { armarSalto, notaFueraDelSalto, pieDelSalto } from "./salto";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(() => {
  document.body.innerHTML = "";
});

const norm = (x: unknown): Resultado => {
  const r = normalizarResultado(x);
  if (!r) throw new Error("resultado vacío");
  return r;
};

const bloqueBrecha = (): Bloque => bloqueDePrueba("mapa_calor", { medida: "cruce", variables: PREGUNTAS.map((p) => p[0]), cruce: "SEG", brecha: true });
const bloqueSalto = (cruce: string | null = null): Bloque =>
  bloqueDePrueba("barras", { medida: cruce ? "cruce" : "frecuencia", variables: ["P20"], cruce, salto: { subpregunta: "P21", habilita: ["1"] } });

function dibujar(bloque: Bloque, resultado: Resultado, contexto: ContextoDeBloque = contextoDePrueba()): HTMLElement {
  const host = document.createElement("div");
  document.body.append(host);
  const C = componenteDe(bloque.tipo);
  act(() => createRoot(host).render(<C bloque={bloque} carga={{ estado: "listo", resultado }} contexto={contexto} resaltado={null} />));
  return host;
}

const textos = (host: HTMLElement, selector: string): string[] => [...host.querySelectorAll(selector)].map((e) => e.textContent ?? "");

describe("catálogo y capacidad de los gráficos de resumen", () => {
  it("cada resumen se guarda con un tipo de la lista y se reconoce por su consulta", () => {
    expect(CATALOGO_DE_RESUMENES.brecha.tipo).toBe("mapa_calor");
    expect(CATALOGO_DE_RESUMENES.salto.tipo).toBe("barras");
    expect(resumenDe(bloqueBrecha())).toBe("brecha");
    expect(resumenDe(bloqueSalto())).toBe("salto");
    expect(resumenDe(bloqueDePrueba("mapa_calor", { medida: "cruce", cruce: "SEG" }))).toBeNull();
    expect(resumenDe({ consulta: null })).toBeNull();
  });

  it("brecha: de 2 a 4 grupos, si no pasa a mapa de calor; salto: hasta 3 grupos, sin alternativa", () => {
    expect(veredictoDeResumen("brecha", null, { grupos: 2 }).cabe).toBe(true);
    expect(veredictoDeResumen("brecha", null, { grupos: 4 }).cabe).toBe(true);
    expect(veredictoDeResumen("brecha", null, { grupos: 5 })).toEqual({ cabe: false, por: "grupos", causa: "De 2 a 4 grupos en una brecha entre grupos.", alternativa: "mapa_calor" });
    expect(veredictoDeResumen("brecha", null, { grupos: 1 }).cabe).toBe(false);
    expect(veredictoDeResumen("salto", null, { grupos: 4 })).toMatchObject({ cabe: false, alternativa: null });
    expect(veredictoDeResumen("salto", { ancho: 3, alto: 8 }).cabe).toBe(false);
    expect(veredictoDeResumen("salto", { ancho: 4, alto: 6 }).cabe).toBe(true);
    expect(CAPACIDAD_DE_RESUMENES.brecha.minAncho).toBe(4);
  });

  it("el alto mínimo crece con lo que se dibuja y nunca baja del de su catálogo", () => {
    expect(altoMinimoDeResumen("brecha", { preguntas: 12 })).toBe(15);
    expect(altoMinimoDeResumen("brecha", { preguntas: 0 })).toBe(CAPACIDAD_DE_RESUMENES.brecha.minAlto);
    expect(altoMinimoDeResumen("salto", { opciones: 9, grupos: 2 })).toBeGreaterThan(altoMinimoDeResumen("salto", { opciones: 9 }));
    expect(altoMinimoDeResumen("salto", {})).toBe(CAPACIDAD_DE_RESUMENES.salto.minAlto);
  });
});

describe("Brecha entre grupos", () => {
  it("las cifras se escriben tal como llegan, con signo en dos grupos y sin signo en tres o cuatro", () => {
    expect(textoDePorcentaje(42.8)).toBe(`42.8${ESPACIO_PORCENTAJE}%`);
    expect(textoDePorcentaje(0)).toBe(`0.0${ESPACIO_PORCENTAJE}%`);
    expect(textoDePuntos(16.6, "primero_menos_segundo")).toBe("+16.6");
    expect(textoDePuntos(-11.4, "primero_menos_segundo")).toBe("−11.4");
    expect(textoDePuntos(0, "primero_menos_segundo")).toBe("0.0");
    expect(textoDePuntos(8.2, "mayor_menos_menor")).toBe("8.2");
    expect(textoDePuntos(null, "mayor_menos_menor")).toBeNull();
  });

  it("una fila por pregunta en el orden del motor, con la fila del indicador y las bases de cada grupo", () => {
    const r = norm(brechaCruda(DOS_GRUPOS));
    const d = armarBrecha(bloqueBrecha(), r, { insuficiente: 30 }, (k) => k);
    if (d.tipo !== "dibujo") throw new Error(d.tipo);
    expect(d.filas.map((f) => f.clave)).toEqual(r.brecha?.orden[0].claves);
    expect(d.filas[0]).toMatchObject({ clave: "S1", porcentajes: [42.8, 26.2], puntos: 16.6 });
    expect(d.indicador).toBe("Satisfecho o muy satisfecho");
    expect(d.sentido).toBe("Mujer menos Hombre");
    // Las preguntas traen bases distintas para el mismo grupo: el rango.
    expect(d.grupos[0]).toMatchObject({ etiqueta: "Mujer", base: 640, baseHasta: 642, chica: false });
  });

  it("con aspecto.codigo, la fila de esa opción", () => {
    const r = norm(brechaCruda(DOS_GRUPOS));
    const d = armarBrecha({ ...bloqueBrecha(), aspecto: { codigo: "5" } }, r, { insuficiente: 30 }, (k) => k);
    if (d.tipo !== "dibujo") throw new Error(d.tipo);
    expect(d.indicador).toBe("Muy satisfecho");
    expect(d.filas.find((f) => f.clave === "S1")?.porcentajes).toEqual([18, 11]);
  });

  it("dibuja los puntos, la tabla y la diferencia que publicó el motor, aunque no sea la resta de lo que se ve", () => {
    const crudo = brechaCruda(DOS_GRUPOS);
    crudo.partes[0].resultado.brecha.filas[1].puntos = 99.9;
    const host = dibujar(bloqueBrecha(), norm(crudo));
    expect(host.querySelector(".tb-brecha")).not.toBeNull();
    expect(host.querySelectorAll(".tb-brecha-fila")).toHaveLength(12);
    expect(textos(host, ".tb-brecha-cifra.is-dif")).toContain("+99.9");
    expect(textos(host, ".tb-brecha-col.is-dif")).toEqual(["Diferencia en puntosMujer menos Hombre"]);
    // La raya y la columna del total, con la cifra que publicó el motor.
    expect(host.querySelectorAll(".tb-brecha-fila .tb-brecha-total")).toHaveLength(12);
    expect(textos(host, ".tb-brecha-col.is-total")).toEqual(["Total"]);
    expect(host.querySelector(".tb-solo-lector table")?.textContent).toContain("Total");
    expect(host.querySelector(".tb-bloque-pie")?.textContent).toContain("Diferencia en puntos: Mujer menos Hombre.");
    expect(host.querySelector(".tb-bloque-pie")?.textContent).toContain('Porcentaje de "Satisfecho o muy satisfecho".');
    // La tabla del lector de pantalla trae la misma cifra.
    expect(host.querySelector(".tb-solo-lector table")?.textContent).toContain("+99.9");
  });

  it("cuatro grupos: sin signo, el sentido en la cabecera y la trama en el grupo y en la diferencia de grupo chico", () => {
    const host = dibujar(bloqueBrecha(), norm(brechaCruda(CUATRO_GRUPOS)));
    const difs = textos(host, ".tb-brecha-fila .tb-brecha-cifra.is-dif");
    expect(difs.every((t) => /^\d+\.\d$/.test(t))).toBe(true);
    expect(textos(host, ".tb-brecha-col.is-dif")).toEqual(["Diferencia en puntosMayor menos menor"]);
    // Callao tiene de 22 a 24 casos: cada diferencia va con trama y su causa.
    expect(host.querySelectorAll(".tb-brecha-fila .tb-brecha-cifra.is-dif.is-trama")).toHaveLength(12);
    expect(host.querySelector(".tb-brecha-cifra.is-dif.is-trama")?.getAttribute("title")).toBe("Un grupo tiene menos de 30 casos.");
    expect(host.querySelector(".tb-brecha-leyenda .tb-comparado-chica-casos")?.textContent).toContain("24");
    expect(host.querySelector(".tb-comparado-nota-chica")?.textContent).toBe("Menos de 30 casos.");
  });

  it("cinco grupos: el motor no calcula la diferencia y el bloque pasa a mapa de calor con su causa en el editor", () => {
    const contexto = { ...contextoDePrueba(), modo: "editor" as const };
    const host = dibujar(bloqueBrecha(), norm(brechaCruda(CINCO_GRUPOS)), contexto);
    expect(host.querySelector(".tb-brecha")).toBeNull();
    expect(host.querySelector("[data-tipo='mapa_calor']")).not.toBeNull();
    // El mapa de calor lleva el indicador de la brecha: dibuja cifras, no pide elegirlo.
    expect(host.textContent).not.toContain("Mapa sin cifra");
    expect(host.textContent).toContain("42.8");
    expect(host.querySelector(".tb-bloque-sub")?.textContent).toBe("Se muestra en mapa de calor: de 2 a 4 grupos en una brecha entre grupos.");
  });

  it("una fila con un grupo de menos de 5 casos va sin diferencia y dice por qué", () => {
    const crudo = brechaCruda(DOS_GRUPOS);
    const fila = crudo.partes[0].resultado.brecha.filas[1];
    Object.assign(fila, { puntos: null, estado: "base_pequena_grupo" });
    const r = norm(crudo);
    const d = armarBrecha(bloqueBrecha(), r, { insuficiente: 30 }, (k) => k);
    if (d.tipo !== "dibujo") throw new Error(d.tipo);
    expect(d.filas.find((f) => f.clave === "S1")).toMatchObject({ puntos: null, estado: "base_pequena_grupo" });
    expect(causaDeFila("base_pequena_grupo", { suprimir: 5, insuficiente: 30 })).toBe("Sin diferencia: un grupo tiene menos de 5 casos.");
    const host = dibujar(bloqueBrecha(), r);
    expect(host.querySelector(".tb-solo-lector table")?.textContent).toContain("Sin diferencia: un grupo tiene menos de 5 casos.");
  });

  it("el pie dice qué grupo deja la brecha sin diferencia, también en una escena con base común (QA final, defecto 2)", () => {
    const crudo = brechaCruda(DOS_GRUPOS);
    for (const p of crudo.partes) for (const f of p.resultado.brecha.filas) Object.assign(f, { puntos: null, estado: "base_pequena_grupo" });
    const aviso = { codigo: "brecha_base_pequena_grupo", opciones: 20, mensaje: "En 20 filas un grupo tiene menos de 5 casos: van sin diferencia.", etiquetas: ["Otros"], umbral: 5 };
    const pie = (avisos: unknown[]) => {
      const host = dibujar(bloqueBrecha(), norm({ ...crudo, avisos }));
      const f = host.querySelector<HTMLElement>(".tb-bloque-pie");
      return { texto: f?.textContent ?? "", resto: f?.dataset.resto ?? "" };
    };
    const uno = pie([aviso]);
    expect(uno.texto).toContain("Otros tiene menos de 5 casos: la diferencia no se calcula.");
    // En la escena con base común el pie solo muestra lo que no es la base: el aviso va ahí.
    expect(uno.resto).toContain("Otros tiene menos de 5 casos: la diferencia no se calcula.");
    expect(pie([{ ...aviso, etiquetas: ["Otros", "Sin dato"] }]).texto).toContain("Otros y Sin dato tienen menos de 5 casos: la diferencia no se calcula.");
    // Un paquete anterior, sin los grupos: el umbral basta para decir la causa.
    expect(pie([{ ...aviso, etiquetas: [] }]).texto).toContain("Un grupo tiene menos de 5 casos: la diferencia no se calcula.");
  });

  it("varias preguntas sin agrupación ni opción elegida: no dibuja filas vacías, dice que falta el indicador (QA final)", () => {
    const crudo = brechaCruda(DOS_GRUPOS);
    for (const p of crudo.partes) p.resultado.brecha.filas = p.resultado.brecha.filas.filter((f) => f.tipo !== "agrupacion");
    crudo.brecha.orden = [];
    const r = norm(crudo);
    expect(armarBrecha(bloqueBrecha(), r, { insuficiente: 30 }, (k) => k).tipo).toBe("sin_indicador");
    const editor = dibujar(bloqueBrecha(), r, { ...contextoDePrueba(), modo: "editor" });
    expect(editor.querySelector(".tb-brecha")).toBeNull();
    expect(editor.textContent).toContain("Sin indicador");
    expect(editor.textContent).toContain("El indicador que se compara se elige en el panel.");
    // Quien lee no recibe instrucciones del editor.
    expect(dibujar(bloqueBrecha(), r).textContent).not.toContain("Elige en el panel");
    // Con la opción elegida, la fila de esa opción en cada pregunta.
    const d = armarBrecha({ ...bloqueBrecha(), aspecto: { codigo: "5" } }, r, { insuficiente: 30 }, (k) => k);
    expect(d.tipo).toBe("dibujo");
  });

  it("el sentido corto de la columna: el del motor con dos grupos y mayor menos menor con más", () => {
    expect(sentidoCorto("primero_menos_segundo", "Mujer menos Hombre")).toBe("Mujer menos Hombre");
    expect(sentidoCorto("mayor_menos_menor", "El grupo mayor menos el menor")).toBe("Mayor menos menor");
  });

  it("sin brecha en el resultado (un paquete anterior) lo dice en su marco", () => {
    const crudo = brechaCruda(DOS_GRUPOS);
    const sinBrecha = { ...crudo, brecha: undefined, partes: crudo.partes.map((p) => ({ ...p, resultado: { ...p.resultado, brecha: undefined } })) };
    const host = dibujar(bloqueBrecha(), norm(sinBrecha));
    expect(host.textContent).toContain("Sin diferencia entre grupos");
  });
});

describe("Pregunta filtro y subpregunta", () => {
  it("sin grupos: las dos preguntas, la base de la subpregunta escrita por el motor y los casos fuera del salto", () => {
    const r = norm(saltoCrudo(null));
    const d = armarSalto(r);
    if (!d) throw new Error("sin salto");
    expect(d.bases).toEqual([{ grupo: null, texto: 'Respondieron "Sí": 486 (39.2 % del total)', textoBase: "Base de la subpregunta: 483 que la respondieron" }]);
    expect(d.filtro.opciones.find((o) => o.habilita)?.etiqueta).toBe("Sí");
    expect(pieDelSalto(d)).toEqual(["Base de la filtro: 1,240 casos."]);
    expect(notaFueraDelSalto(d)).toBe('4 casos respondieron la subpregunta sin haber dicho "Sí": no se cuentan.');
    expect(notaFueraDelSalto({ ...d, fuera: 1 })).toBe('1 caso respondió la subpregunta sin haber dicho "Sí": no se cuenta.');
    expect(notaFueraDelSalto({ ...d, fuera: 0 })).toBeNull();
    const host = dibujar(bloqueSalto(), r);
    expect(textos(host, ".tb-salto-enunciado")).toEqual(["¿Usó la posta médica en los últimos 12 meses?", "¿Cuál fue el motivo de su última visita a la posta?"]);
    expect(textos(host, ".tb-salto-base")).toEqual(['Respondieron "Sí": 486 (39.2 % del total)Base de la subpregunta: 483 que la respondieron']);
    expect(host.querySelector(".tb-salto-op.is-habilita .tb-salto-cifra")?.textContent).toBe(`39.2${ESPACIO_PORCENTAJE}%`);
    expect(host.querySelector(".tb-bloque-pie")?.textContent).toContain("sin haber dicho \"Sí\": no se cuentan.");
  });

  it("con grupos: una base por grupo y una barra por grupo en cada respuesta de las dos preguntas", () => {
    const host = dibujar(bloqueSalto("SEXO"), norm(saltoCrudo(DOS_GRUPOS)));
    expect(textos(host, ".tb-salto-base")).toEqual([
      'MujerRespondieron "Sí": 258 (40.2 % del grupo)Base de la subpregunta: 255 que la respondieron',
      'HombreRespondieron "Sí": 226 (37.8 % del grupo)Base de la subpregunta: 223 que la respondieron',
    ]);
    expect(host.querySelectorAll(".is-filtro .tb-salto-op")).toHaveLength(3);
    expect(host.querySelectorAll(".is-filtro .tb-salto-op .tb-salto-barra")).toHaveLength(6);
    expect(host.querySelectorAll(".is-sub .tb-salto-op .tb-salto-barra")).toHaveLength(12);
  });

  it("con más de 3 grupos dice la causa en su marco", () => {
    const host = dibujar(bloqueSalto("SEXO"), norm(saltoCrudo(CUATRO_GRUPOS)));
    expect(host.querySelector(".tb-salto")).toBeNull();
    expect(host.textContent).toContain("Hasta 3 grupos en una pregunta filtro con su subpregunta.");
  });
});

const VARIABLES = PREGUNTAS.map((p) => p[0]);
const bloquePanorama = (n = 12): Bloque => bloqueDePrueba("escala", { medida: "frecuencia", variables: VARIABLES.slice(0, n), panorama: { referencia: 60 } });
const bloqueFortalezas = (n = 12): Bloque => bloqueDePrueba("escala", { medida: "frecuencia", variables: VARIABLES.slice(0, n), extremos: { n: 5 } });

describe("Panorama de públicos", () => {
  it("se reconoce por su consulta y dibuja un punto por pregunta con la mediana y el conteo del motor", () => {
    expect(resumenDe(bloquePanorama())).toBe("panorama");
    const crudo = panoramaCrudo();
    // El motor manda: una mediana que no es la de los puntos se escribe igual.
    crudo.panorama.mediana = 99.9;
    const r = norm(crudo);
    const d = armarPanorama(r, { insuficiente: 30 });
    expect(d?.puntos).toHaveLength(12);
    expect(textoDeBajo(d?.bajo ?? null, d?.preguntas ?? 0)).toBe(`${crudo.panorama.bajo} de 12`);
    const host = dibujar(bloquePanorama(), r);
    expect(host.querySelectorAll(".tb-panorama-punto")).toHaveLength(12);
    expect(textos(host, ".tb-panorama-cifra.is-mediana")).toEqual([`99.9${ESPACIO_PORCENTAJE}%`]);
    expect(textos(host, ".tb-panorama-cab > span").slice(-2)).toEqual(["Mediana", `Bajo 60${ESPACIO_PORCENTAJE}%`]);
    expect(host.querySelector(".tb-solo-lector table")?.textContent).toContain("Mediana");
    expect(host.querySelector(".tb-bloque-pie")?.textContent).toContain('Cada punto es una pregunta: porcentaje de "Satisfecho o muy satisfecho"');
  });

  it("un punto sin cifra publicada no se dibuja; sin ninguna, el bloque lo dice", () => {
    const crudo = panoramaCrudo();
    crudo.panorama.puntos[0] = { ...crudo.panorama.puntos[0], estado: "suprimida" };
    expect(dibujar(bloquePanorama(), norm(crudo)).querySelectorAll(".tb-panorama-punto")).toHaveLength(11);
    const vacio = panoramaCrudo();
    vacio.panorama.preguntas = 0;
    expect(dibujar(bloquePanorama(), norm(vacio)).textContent).toContain("Ninguna pregunta tiene su porcentaje publicado.");
  });

  it("cada punto nombra su pregunta y su cifra al señalarlo, también en la lámina de una escena (QA desde el disco, defecto 10)", () => {
    const r = norm(panoramaCrudo());
    for (const modo of ["lector", "lamina"] as const) {
      const host = dibujar(bloquePanorama(), r, { ...contextoDePrueba(), modo });
      const puntos = [...host.querySelectorAll(".tb-panorama-punto")];
      expect(puntos).toHaveLength(12);
      const d = armarPanorama(r, { insuficiente: 30 });
      expect(puntos.map((p) => p.querySelector(".tb-panorama-punto-rot")?.textContent)).toEqual(
        (d?.puntos ?? []).map((p) => `${p.etiqueta.replace(/\.$/, "")}: ${textoDeIndicador(p.valor)}`),
      );
      // La cifra va en su propia pieza, que no se recorta: lo que se acorta es la pregunta.
      expect(puntos.every((p) => p.querySelector(".tb-panorama-punto-rot > .tb-panorama-punto-cifra")?.textContent?.endsWith("%"))).toBe(true);
    }
  });

  it("el rótulo del punto: la pregunta sin su punto final, la cifra entera y el lado libre, sin cruzar la mediana (QA final, defecto 3)", () => {
    const largo = "Las personas refugiadas suelen huir de su país debido a violencia, conflictos o persecución.";
    expect(rotuloDelPunto(largo, 50.7, 40)).toEqual({ pregunta: largo.slice(0, -1), cifra: `50.7${ESPACIO_PORCENTAJE}%`, lado: "derecha", espacio: 49.3 });
    // A la izquierda de la mediana con más espacio de ese lado: hacia la izquierda.
    expect(rotuloDelPunto("P", 45, 70)).toMatchObject({ lado: "izquierda", espacio: 45 });
    // Pegado al borde: va hacia la mediana, con el espacio que le queda hasta ella.
    expect(rotuloDelPunto("P", 10, 40)).toMatchObject({ lado: "derecha", espacio: 30 });
    expect(rotuloDelPunto("P", 92, 60)).toMatchObject({ lado: "izquierda", espacio: 32 });
    // Mismo espacio a los dos lados: el que no tiene la mediana.
    expect(rotuloDelPunto("P", 30, 60)).toMatchObject({ lado: "izquierda", espacio: 30 });
    expect(rotuloDelPunto("P", 70, 40)).toMatchObject({ lado: "derecha", espacio: 30 });
    // Sin mediana, el lado con más espacio.
    expect(rotuloDelPunto("P", 20, null)).toMatchObject({ lado: "derecha", espacio: 80 });
    // En el dibujo, el lado y el espacio van al rótulo.
    const crudo = panoramaCrudo();
    crudo.panorama.puntos[0] = { ...crudo.panorama.puntos[0], etiqueta: largo };
    const host = dibujar(bloquePanorama(), norm(crudo));
    const rot = host.querySelector<HTMLElement>(".tb-panorama-punto-rot");
    expect(rot?.querySelector(".tb-panorama-punto-preg")?.textContent).toBe(largo.slice(0, -1));
    expect(rot?.dataset.lado).toMatch(/^(izquierda|derecha)$/);
    expect(rot?.style.getPropertyValue("--tb-rot-espacio")).not.toBe("");
  });

  describe("dónde va el rótulo del punto, con el ancho real de la franja (QA de cierre, defecto 1)", () => {
    // El caso del HTML publicado a 1366: cuatro afirmaciones (45, 52, 77 y 87 %), mediana 64.2 %, franja de 805 px.
    const valores = [45, 52, 77, 87];
    const puntos = (() => {
      const crudo = panoramaCrudo(60, PREGUNTAS.slice(0, 4));
      crudo.panorama.puntos = crudo.panorama.puntos.map((p, i) => ({ ...p, valor: valores[i] }));
      const r = norm(crudo);
      return (armarPanorama(r, { insuficiente: 30 })?.puntos ?? []).map((p) => ({ valor: p.valor ?? 0, dy: p.dy }));
    })();
    const medidas = { ancho: 805, alto: 99, punto: 11.5, pregunta: 330, cifra: 62, relleno: 16, altoRotulo: 23 };
    const caja = (u: UbicacionDelRotulo, i: number, m = medidas) => {
      const cx = (puntos[i].valor / 100) * m.ancho;
      const cy = m.alto * (0.5 + puntos[i].dy * 0.62);
      return { izq: cx + u.x, der: cx + u.x + u.ancho, arr: cy + u.y, aba: cy + u.y + m.altoRotulo };
    };
    const tapa = (u: UbicacionDelRotulo, i: number, m = medidas) => {
      const c = caja(u, i, m);
      return puntos.some((p, j) => {
        if (j === i) return false;
        const cx = (p.valor / 100) * m.ancho;
        const cy = m.alto * (0.5 + p.dy * 0.62);
        const r = m.punto / 2;
        return cx + r > c.izq && cx - r < c.der && cy + r > c.arr && cy - r < c.aba;
      });
    };

    it("el rótulo del 77 % no pasa el borde de la franja, deja la cifra entera y no tapa el punto del 87 %", () => {
      const u = ubicarRotulo(2, puntos, 64.2, medidas);
      const c = caja(u, 2);
      expect(c.izq).toBeGreaterThanOrEqual(0);
      expect(c.der).toBeLessThanOrEqual(medidas.ancho);
      expect(u.ancho).toBeGreaterThanOrEqual(medidas.cifra + medidas.relleno);
      expect(tapa(u, 2)).toBe(false);
    });

    it("ningún rótulo pasa el borde ni tapa otro punto, en una franja ancha y en una angosta", () => {
      for (const m of [medidas, { ...medidas, ancho: 560, alto: 86 }, { ...medidas, ancho: 300, alto: 70, pregunta: 520 }]) {
        puntos.forEach((_, i) => {
          const u = ubicarRotulo(i, puntos, 64.2, m);
          const c = caja(u, i, m);
          expect(c.izq).toBeGreaterThanOrEqual(0);
          expect(c.der).toBeLessThanOrEqual(m.ancho + 0.01);
          expect(u.ancho).toBeGreaterThanOrEqual(m.cifra + m.relleno);
          expect(tapa(u, i, m)).toBe(false);
        });
      }
    });

    it("con espacio a un lado va entero hacia ese lado; si no cabe la pregunta, arriba o abajo antes que cortarla", () => {
      // El 45 % tiene 350 px libres a su izquierda, sin la mediana: una pregunta de 250 px va entera.
      expect(ubicarRotulo(0, puntos, 64.2, { ...medidas, pregunta: 250 })).toMatchObject({ lado: "izquierda", entera: true });
      // Un punto solo, en medio de una franja alta: no cabe a ningún lado y va encima o debajo, entero.
      const solo = [{ valor: 50, dy: 0 }];
      const u = ubicarRotulo(0, solo, null, { ...medidas, ancho: 500, pregunta: 300 });
      expect(u.lado === "arriba" || u.lado === "abajo").toBe(true);
      expect(u.entera).toBe(true);
    });
  });

  it("con una sola pregunta dice la causa en su marco", () => {
    const host = dibujar(bloquePanorama(1), norm(panoramaCrudo(60, PREGUNTAS.slice(0, 1))));
    expect(host.textContent).toContain("De 2 a 12 preguntas en un panorama.");
  });
});

describe("Fortalezas y alertas", () => {
  it("dos columnas en el orden del motor, con la nota de las intermedias", () => {
    expect(resumenDe(bloqueFortalezas())).toBe("fortalezas");
    const crudo = fortalezasCrudo();
    const r = norm(crudo);
    const d = armarFortalezas(r, { insuficiente: 30 });
    expect(d?.altas.map((p) => p.clave)).toEqual(crudo.extremos.altas);
    expect(d?.bajas.map((p) => p.clave)).toEqual(crudo.extremos.bajas);
    const host = dibujar(bloqueFortalezas(), r);
    expect(textos(host, ".tb-fortalezas-titulo")).toEqual(["Más altas", "Más bajas"]);
    expect(host.querySelectorAll(".tb-fortalezas-item")).toHaveLength(10);
    expect(host.querySelector(".tb-bloque-pie")?.textContent).toContain("Las 2 preguntas intermedias no se muestran.");
    expect(notaDeIntermedias(1)).toBe("La pregunta intermedia no se muestra.");
    expect(notaDeIntermedias(0)).toBeNull();
  });

  it("con pocas preguntas no inventa intermedias ni repite una pregunta", () => {
    const host = dibujar(bloqueFortalezas(3), norm(fortalezasCrudo(5, PREGUNTAS.slice(0, 3))));
    expect(host.querySelectorAll(".tb-fortalezas-item")).toHaveLength(3);
    expect(host.querySelectorAll("[data-tono='bajo'] .tb-fortalezas-item")).toHaveLength(1);
    expect(host.querySelector(".tb-bloque-pie")?.textContent).not.toContain("intermedia");
  });
});

describe("Fortalezas y alertas: acabado", () => {
  it("la cifra dentro de la barra no va en un elemento de cursiva", () => {
    const host = dibujar(bloqueFortalezas(), norm(fortalezasCrudo()));
    expect(host.querySelectorAll("i.tb-fortalezas-relleno")).toHaveLength(0);
    expect(host.querySelectorAll("span.tb-fortalezas-relleno > b").length).toBeGreaterThan(0);
  });
});

describe("Panorama de varios públicos", () => {
  const bloqueVarios = (): Bloque =>
    bloqueDePrueba("escala", {
      medida: "frecuencia",
      variables: [],
      comparar_bases: PUBLICOS.map(([base, , k]) => ({ base_datos: base, variable: "S1", variables: PREGUNTAS.slice(0, k).map((p) => p[0]) })),
      panorama: { referencia: 60 },
    });

  it("una fila por público con su mediana y su conteo, los del motor, y no el dibujo de comparar bases", () => {
    const crudo = panoramaVariosCrudo();
    crudo.panorama.publicos[1].mediana = 88.8;
    const r = norm(crudo);
    expect(resumenDe(bloqueVarios())).toBe("panorama");
    const d = armarPanorama(r, { insuficiente: 30 });
    expect(d?.filas.map((f) => f.publico)).toEqual(PUBLICOS.map((p) => p[1]));
    const host = dibujar(bloqueVarios(), r);
    expect(host.querySelectorAll(".tb-panorama-fila")).toHaveLength(3);
    expect(textos(host, ".tb-panorama-rot > b")).toEqual(PUBLICOS.map((p) => p[1]));
    expect(textos(host, ".tb-panorama-cifra.is-mediana")[1]).toBe(`88.8${ESPACIO_PORCENTAJE}%`);
    expect(host.querySelectorAll(".tb-panorama-punto")).toHaveLength(PUBLICOS.reduce((a, p) => a + p[2], 0));
    expect(host.querySelector(".tb-panorama")?.getAttribute("data-qa-geometry-contract")).toBe("equal");
  });

  it("un punto de grupo chico va con trama y uno de base pequeña no se dibuja", () => {
    const crudo = panoramaVariosCrudo();
    crudo.panorama.publicos[0].puntos[0] = { ...crudo.panorama.publicos[0].puntos[0], estado: "grupo_chico", base: 12 };
    crudo.panorama.publicos[0].puntos[1] = { ...crudo.panorama.publicos[0].puntos[1], estado: "base_pequena_grupo", base: 3 };
    const host = dibujar(bloqueVarios(), norm(crudo));
    expect(host.querySelectorAll(".tb-panorama-punto.is-chica")).toHaveLength(1);
    expect(host.querySelectorAll(".tb-panorama-punto")).toHaveLength(PUBLICOS.reduce((a, p) => a + p[2], 0) - 1);
  });
});

describe("Total y línea por nivel", () => {
  const bloqueLineas = (): Bloque => bloqueDePrueba("lineas", { medida: "cruce", variables: ["P30"], cruce: "EDAD", lineas_nivel: { series: [] } });

  it("la barra del total y una línea por serie con las cifras del motor; el nivel chico con trama", () => {
    const crudo = lineasNivelCrudo();
    crudo.lineas_nivel.series[0].total = 77.7;
    const r = norm(crudo);
    expect(resumenDe(bloqueLineas())).toBe("lineas_nivel");
    const d = armarLineasNivel(r);
    expect(d?.niveles.map((n) => n.codigo)).toEqual(NIVELES.map((n) => n[0]));
    expect(d?.chicos).toBe(true);
    const host = dibujar(bloqueLineas(), r);
    expect(textos(host, ".tb-lnivel-total-cifra")[0]).toBe(`77.7${ESPACIO_PORCENTAJE}%`);
    expect(host.querySelectorAll(".tb-lnivel-total-fila")).toHaveLength(3);
    expect(host.querySelectorAll(".tb-linea")).toHaveLength(3);
    expect(host.querySelectorAll(".tb-lineas-punto.is-chica")).toHaveLength(3);
    expect(host.textContent).toContain("Con trama, un nivel de 5 a 29 casos.");
  });

  it("un nivel sin cifra corta la línea y la tabla dice por qué", () => {
    const niveles = NIVELES.map((n, i): [string, string, number] => (i === 1 ? [n[0], n[1], 3] : n));
    const host = dibujar(bloqueLineas(), norm(lineasNivelCrudo(1, niveles)));
    expect(host.querySelectorAll(".tb-linea")).toHaveLength(2);
    expect(host.querySelector("table")?.textContent).toContain("Menos de 5 casos");
    expect(host.textContent).toContain("La línea se corta donde la cifra no se publica");
  });

  it("capacidad: de 1 a 3 series y de 2 a 12 niveles", () => {
    expect(veredictoDeResumen("lineas_nivel", null, { series: 3, grupos: 4 }).cabe).toBe(true);
    expect(veredictoDeResumen("lineas_nivel", null, { series: 4, grupos: 4 }).cabe).toBe(false);
    expect(veredictoDeResumen("lineas_nivel", null, { series: 1, grupos: 1 }).cabe).toBe(false);
    expect(altoMinimoDeResumen("lineas_nivel", { series: 3 })).toBeGreaterThanOrEqual(CAPACIDAD_DE_RESUMENES.lineas_nivel.minAlto);
  });
});

describe("Cobertura y participación", () => {
  const bloqueCobertura = (): Bloque => bloqueDePrueba("barras", { medida: "conteo", variables: [], cobertura: true });

  it("una fila por público con casos sobre padrón, la tasa y la meta del motor; sin tasa, la causa", () => {
    const crudo = coberturaCruda();
    crudo.cobertura.publicos[0].tasa = 99.9;
    const r = norm(crudo);
    expect(resumenDe(bloqueCobertura())).toBe("cobertura");
    const d = armarCobertura(r);
    expect(d?.publicos.map((p) => textoDeCasos(p))).toEqual(["412 de 640", "52 de 80", "178", "45 de 40"]);
    const host = dibujar(bloqueCobertura(), r);
    expect(host.querySelectorAll(".tb-cobertura-fila")).toHaveLength(4);
    expect(textos(host, ".tb-cobertura-cifra")[0]).toBe(`99.9${ESPACIO_PORCENTAJE}%`);
    expect(textos(host, ".tb-cobertura-causa")).toEqual(["Sin padrón", "Más casos que padrón"]);
    expect(host.querySelectorAll(".tb-cobertura-meta")).toHaveLength(2);
    expect(host.querySelector(".tb-cobertura-filas")?.getAttribute("data-qa-geometry-contract")).toBe("equal");
  });

  it("sin padrón no hay tasa ni barra y cada fila lo dice", () => {
    const host = dibujar(bloqueCobertura(), norm(coberturaCruda(false)));
    expect(host.querySelectorAll(".tb-cobertura-relleno")).toHaveLength(0);
    expect(textos(host, ".tb-cobertura-causa")).toEqual(["Sin padrón", "Sin padrón", "Sin padrón", "Sin padrón"]);
    expect(host.querySelector(".tb-cobertura-leyenda")).toBeNull();
    const suprimido = norm(coberturaCruda()).cobertura?.publicos[0];
    if (suprimido) expect(causaSinTasa({ ...suprimido, tasa: null, estado: "suprimida" }, 5)).toBe("Menos de 5 casos");
  });
});

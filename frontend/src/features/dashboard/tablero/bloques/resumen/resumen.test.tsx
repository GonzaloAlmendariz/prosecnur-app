// @vitest-environment happy-dom
/**
 * Gráficos de resumen: Brecha entre grupos y Pregunta filtro y subpregunta, con resultados en la forma del motor
 * (`ejemplosDeResumen.ts`). Las cifras se escriben tal como llegan; con otro número de grupos el bloque pasa a su
 * alternativa o dice su causa.
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { CAPACIDAD_DE_RESUMENES, veredictoDeResumen } from "../../modelo/capacidadDeTipos";
import { CATALOGO_DE_RESUMENES, resumenDe } from "../../modelo/catalogo";
import type { ContextoDeBloque } from "../../modelo/contratoVista";
import { ESPACIO_PORCENTAJE } from "../../modelo/formato";
import { normalizarResultado } from "../../modelo/normalizar";
import type { Bloque, Resultado } from "../../modelo/tipos";
import { bloqueDePrueba, contextoDePrueba } from "../pruebaDeBloques";
import { componenteDe } from "../registro";
import { armarBrecha, textoDePorcentaje, textoDePuntos } from "./brecha";
import { brechaCruda, CINCO_GRUPOS, CUATRO_GRUPOS, DOS_GRUPOS, PREGUNTAS, saltoCrudo } from "./ejemplosDeResumen";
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
    expect(textos(host, ".tb-brecha-col.is-dif")).toEqual(["Diferencia en puntos"]);
    expect(host.querySelector(".tb-bloque-pie")?.textContent).toContain("Diferencia en puntos: Mujer menos Hombre.");
    expect(host.querySelector(".tb-bloque-pie")?.textContent).toContain('Porcentaje de "Satisfecho o muy satisfecho".');
    // La tabla del lector de pantalla trae la misma cifra.
    expect(host.querySelector(".tb-solo-lector table")?.textContent).toContain("+99.9");
  });

  it("cuatro grupos: sin signo, con trama en el grupo de base pequeña", () => {
    const host = dibujar(bloqueBrecha(), norm(brechaCruda(CUATRO_GRUPOS)));
    const difs = textos(host, ".tb-brecha-fila .tb-brecha-cifra.is-dif");
    expect(difs.every((t) => /^\d+\.\d$/.test(t))).toBe(true);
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
    expect(host.querySelector(".tb-bloque-sub")?.textContent).toBe("De 2 a 4 grupos en una brecha entre grupos. Se muestra en mapa de calor.");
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
    expect(d.bases).toEqual([{ grupo: null, texto: 'Solo quienes respondieron "Sí": 486 casos (39.2 % del total)' }]);
    expect(d.filtro.opciones.find((o) => o.habilita)?.etiqueta).toBe("Sí");
    expect(pieDelSalto(d)).toEqual(["Base de la filtro: 1,240 casos.", 'Base de la subpregunta: 486 casos que respondieron "Sí".']);
    expect(notaFueraDelSalto(d)).toBe('4 casos respondieron la subpregunta sin haber dicho "Sí": no se cuentan.');
    expect(notaFueraDelSalto({ ...d, fuera: 1 })).toBe('1 caso respondió la subpregunta sin haber dicho "Sí": no se cuenta.');
    expect(notaFueraDelSalto({ ...d, fuera: 0 })).toBeNull();
    const host = dibujar(bloqueSalto(), r);
    expect(textos(host, ".tb-salto-enunciado")).toEqual(["¿Usó la posta médica en los últimos 12 meses?", "¿Cuál fue el motivo de su última visita a la posta?"]);
    expect(textos(host, ".tb-salto-base")).toEqual(['Solo quienes respondieron "Sí": 486 casos (39.2 % del total)']);
    expect(host.querySelector(".tb-salto-op.is-habilita .tb-salto-cifra")?.textContent).toBe(`39.2${ESPACIO_PORCENTAJE}%`);
    expect(host.querySelector(".tb-bloque-pie")?.textContent).toContain("sin haber dicho \"Sí\": no se cuentan.");
  });

  it("con grupos: una base por grupo y una barra por grupo en cada respuesta de las dos preguntas", () => {
    const host = dibujar(bloqueSalto("SEXO"), norm(saltoCrudo(DOS_GRUPOS)));
    expect(textos(host, ".tb-salto-base")).toEqual(['MujerSolo quienes respondieron "Sí": 258 casos (40.2 % del grupo)', 'HombreSolo quienes respondieron "Sí": 226 casos (37.8 % del grupo)']);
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

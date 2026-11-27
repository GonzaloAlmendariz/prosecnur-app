// @vitest-environment happy-dom
/**
 * Tipo de gráfico de punta a punta, montado como en Diseño (inspector sobre los stores reales): la fila de tipos del
 * inspector, el panel con todos los tipos, sus límites, su teclado y el paso de completar un tipo.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PedidoResolver } from "../../../../../api/dashboardTablero";
import { bloqueDePrueba, resultadoDePrueba } from "../../bloques/pruebaDeBloques";
import { olvidarResultados } from "../../estado/useResultados";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { useTableroStore } from "../../estado/useTableroStore";
import { tableroVacio } from "../../modelo/normalizar";
import type { Bloque, FuenteDelTablero, RespuestaResolver, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { olvidarDistribuciones } from "../biblioteca/distribuciones";
import Inspector from "../inspector/Inspector";
import { usePestanaDelInspector } from "../inspector/usePestanaDelInspector";
import { abrirGaleriaDeTipos, reiniciarGaleria } from "./panelDeTipos";

const frecuencia = resultadoDePrueba("frecuencia", 1283, [
  ["1", "Hombre", 0.5004, 642, "publicable"],
  ["2", "Mujer", 0.4996, 641, "publicable"],
]);
const resolver = vi.hoisted(() => ({ fn: (_p: unknown): Promise<unknown> => new Promise(() => undefined) }));
vi.mock("../../../../../api/dashboardTablero", async (original) => ({
  ...(await original<typeof import("../../../../../api/dashboardTablero")>()),
  apiTableroGuardar: vi.fn(() => new Promise(() => undefined)),
  apiTableroResolver: vi.fn((p: PedidoResolver) => resolver.fn(p)),
}));

const opciones = (n: number) => Array.from({ length: n }, (_, i) => ({ codigo: String(i + 1), etiqueta: `Opción ${i + 1}` }));
const v = (variable: string, etiqueta: string, tipo: VariableDeFuente["tipo"], extra: Partial<VariableDeFuente> = {}): VariableDeFuente => ({
  variable, etiqueta, tipo, opciones: opciones(2), sirve_como_corte: false, categorias: [], seccion: null, seccion_raiz: { id: "g1", etiqueta: "Datos generales" },
  lista: null, ordinal: null, contexto: null, bateria: 1, ...extra,
});
const variables = [
  v("sexo", "¿Cuál es su sexo?", "unica"),
  v("distrito", "¿En qué distrito vive?", "unica", { opciones: opciones(8) }),
  v("medios", "¿Dónde vio los mensajes?", "multiple", { opciones: opciones(6) }),
  v("A1", "Huyen por violencia", "escala", { lista: "acuerdo" }),
  v("A2", "Vienen por razones económicas", "escala", { lista: "acuerdo" }),
  v("A3", "Pueden integrarse", "escala", { lista: "acuerdo" }),
];
const fuente: FuenteDelTablero = { base: "Base limpia", bases: ["Base limpia"], bases_estudio: [], por_base: {}, casos: { cuentan: 1283, con_peso: 1283 }, ponderado: false, avisos: [], variables };
const bloque = (tipo: Bloque["tipo"], variable: string, id: string, medida: "frecuencia" | "multiple" = "frecuencia"): Bloque => ({
  ...bloqueDePrueba(tipo, { medida, variables: [variable] }, { titulo: variables.find((x) => x.variable === variable)?.etiqueta ?? "" }, id),
  posicion: { col: 0, fila: 0, ancho: 4, alto: 6 },
});
const documento = (b: Bloque): Tablero => ({ ...tableroVacio(), paginas: [{ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: null, bloques: [b] }] });

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  resolver.fn = () => new Promise(() => undefined);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  useSeleccionStore.getState().reiniciar();
  usePestanaDelInspector.getState().reiniciar();
  reiniciarGaleria();
  olvidarResultados();
  olvidarDistribuciones();
});

function Zona() {
  const doc = useTableroStore((s) => s.documento)!;
  const f = useTableroStore((s) => s.fuente);
  return <Inspector tablero={doc} pagina={doc.paginas[0]} fuente={f} />;
}
function montar(b: Bloque) {
  const doc = documento(b);
  useTableroStore.setState({ documento: doc, guardado: doc, fuente, carga: "listo", cargaDeFuente: "listo" });
  useSeleccionStore.getState().seleccionar(b.id);
  act(() => root.render(<Zona />));
}
const panel = () => document.querySelector<HTMLElement>(".tablero-gal-panel");
const boton = (nombre: string, donde: ParentNode = host) => [...donde.querySelectorAll<HTMLButtonElement>("button")].find((x) => x.textContent?.trim() === nombre || x.getAttribute("aria-label") === nombre);
const tarjeta = (nombre: string) => [...(panel()?.querySelectorAll<HTMLElement>(".tablero-gal-tipo") ?? [])].find((t) => t.querySelector(".tablero-gal-tipo-nombre")?.textContent === nombre);
const abrir = () => act(() => boton("Todos los tipos")?.click());
const tecla = (key: string, sobre: Element | null = document.activeElement) => act(() => void sobre?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));
const tipoDe = (id: string) => useTableroStore.getState().documento?.paginas[0].bloques.find((b) => b.id === id);
const soltar = () => act(() => new Promise<void>((ok) => setTimeout(ok, 0)));

describe("tipo de gráfico en el inspector", () => {
  it("deja a la vista cuatro tipos con su pictograma, sin bloques ni cifras, y la entrada a todos", () => {
    montar(bloque("barras", "sexo", "b1"));
    const fila = [...host.querySelectorAll<HTMLElement>(".tablero-galeria > .tablero-galeria-tipo")];
    expect(fila.map((t) => t.textContent)).toEqual(["Barras", "Dona", "Ranking", "Escala"]);
    expect(fila[0].classList.contains("is-seleccionada")).toBe(true);
    expect(host.querySelector(".tablero-galeria .tb-bloque")).toBeNull();
    expect(boton("Todos los tipos")).toBeDefined();
    expect(panel(), "el panel no se abre solo").toBeNull();
  });

  it("un tipo de la fila cambia el bloque y conserva la pregunta", () => {
    montar(bloque("barras", "sexo", "b1"));
    act(() => boton("Dona")?.click());
    expect(tipoDe("b1")).toMatchObject({ tipo: "dona", consulta: { variables: ["sexo"] } });
  });

  it("con 2 opciones dice qué conviene en una frase, y la frase entera es el botón que cambia el tipo", () => {
    montar(bloque("barras", "sexo", "b1"));
    const conviene = host.querySelector<HTMLButtonElement>("button.tablero-galeria-conviene");
    expect(conviene?.textContent).toBe("Con 2 opciones se lee mejor en dona o en cifra.Cambiar a dona");
    act(() => conviene?.click());
    expect(tipoDe("b1")).toMatchObject({ tipo: "dona", consulta: { variables: ["sexo"] } });
    // Ya con el tipo que conviene, la frase se va.
    expect(host.querySelector(".tablero-galeria-conviene")).toBeNull();
  });

  it("con una pregunta que ya nace en el tipo que conviene no hay frase", () => {
    montar(bloque("barras", "distrito", "b1"));
    expect(host.querySelector(".tablero-galeria-conviene")).toBeNull();
  });

  it("con más de cinco opciones la dona no está en la fila", () => {
    montar(bloque("barras", "distrito", "b1"));
    expect([...host.querySelectorAll(".tablero-galeria-tipo")].map((t) => t.textContent)).not.toContain("Dona");
  });
});

describe("panel con todos los tipos", () => {
  it("lista los que se pueden elegir, marca el recomendado y separa los no disponibles con su causa a la vista", () => {
    montar(bloque("barras", "sexo", "b1"));
    abrir();
    const p = panel()!;
    // El sideover del kit: diálogo con nombre y descripción.
    expect(p.getAttribute("role")).toBe("dialog");
    expect(document.getElementById(p.getAttribute("aria-labelledby") ?? "")?.textContent).toBe("Tipo de gráfico");
    expect(document.getElementById(p.getAttribute("aria-describedby") ?? "")?.textContent).toBe("¿Cuál es su sexo?");
    const elegibles = [...(p.querySelector('[role="radiogroup"]')?.querySelectorAll<HTMLElement>(".tablero-gal-tipo") ?? [])];
    expect(elegibles.map((t) => t.querySelector(".tablero-gal-tipo-nombre")?.textContent)).toEqual(["Barras", "Columnas", "Lollipop", "Dona", "Torta", "Ranking", "Escala", "Cruce", "Brecha por opción", "Cifra destacada", "Hallazgo", "Tabla"]);
    // "Sexo" tiene 2 opciones: conviene la dona, y su tarjeta dice por qué.
    expect(tarjeta("Dona")?.querySelector(".tablero-gal-recomendado")?.textContent).toBe("Recomendado");
    expect(tarjeta("Dona")?.querySelector(".tablero-gal-tipo-nota")?.textContent).toBe("Con 2 opciones se lee mejor en dona o en cifra.");
    expect(p.querySelectorAll(".tablero-gal-recomendado")).toHaveLength(1);
    expect(tarjeta("Barras")?.querySelector('[role="radio"]')?.getAttribute("aria-checked")).toBe("true");
    expect([...p.querySelectorAll(".tablero-gal-sub")].map((h) => h.textContent)).toEqual(["Gráficos de resumen", "No disponibles"]);
    const radar = tarjeta("Radar");
    expect(radar?.dataset.estado).toBe("apagada");
    expect(radar?.querySelector("button"), "un tipo no disponible no es un control").toBeNull();
    expect(radar?.querySelector(".tablero-gal-tipo-causa")?.textContent).toBe("El radar compara preguntas de escala; se marcan en Datos, Preguntas.");
  });

  it("elegir un tipo cambia el bloque, conserva la pregunta y cierra el panel", () => {
    montar(bloque("barras", "sexo", "b1"));
    abrir();
    act(() => tarjeta("Dona")?.querySelector<HTMLButtonElement>('[role="radio"]')?.click());
    expect(tipoDe("b1")).toMatchObject({ tipo: "dona", consulta: { variables: ["sexo"] } });
    expect(panel()).toBeNull();
  });

  it("una dona con más de cinco opciones queda entre los no disponibles y dice el tope", () => {
    montar(bloque("barras", "distrito", "b1"));
    abrir();
    const dona = tarjeta("Dona");
    expect(dona?.dataset.estado).toBe("apagada");
    expect(dona?.closest('[role="list"]')).not.toBeNull();
    expect(dona?.querySelector(".tablero-gal-tipo-causa")?.textContent).toBe("Hasta 5 opciones en una dona.");
  });

  it("en una pregunta de varias opciones la dona se apaga porque sus opciones suman más de 100 %", () => {
    montar(bloque("multiple", "medios", "b1", "multiple"));
    abrir();
    expect(tarjeta("Dona")?.querySelector(".tablero-gal-tipo-causa")?.textContent).toBe("Las opciones suman más de 100 %.");
    expect(tarjeta("Múltiple")?.querySelector(".tablero-gal-recomendado")).not.toBeNull();
  });

  it("un tipo que agranda el bloque lo dice en su tarjeta, y entero a quien no ve", () => {
    // Barras de 4 por 3: la dona pide 6 filas, así que el bloque crece a su partida, 4 por 6 (E11).
    montar({ ...bloque("barras", "sexo", "b1"), posicion: { col: 0, fila: 0, ancho: 4, alto: 3 } });
    abrir();
    const dona = tarjeta("Dona");
    expect(dona?.querySelector(".tablero-gal-tipo-nota")?.textContent).toBe("Crece a 4 por 6");
    const radio = dona?.querySelector('[role="radio"]');
    expect(document.getElementById(radio?.getAttribute("aria-describedby") ?? "")?.textContent).toContain("El bloque crece a 4 por 6.");
  });

  it("se abre también cuando lo pide el menú del bloque, y Esc lo cierra", () => {
    montar(bloque("barras", "sexo", "b1"));
    act(() => abrirGaleriaDeTipos());
    expect(panel()).not.toBeNull();
    tecla("Escape", panel()!.querySelector('[role="radio"]'));
    expect(panel()).toBeNull();
  });

  it("la tecla T lo abre y, dentro del panel, lo cierra; dentro de un campo de texto es una letra", () => {
    montar(bloque("barras", "sexo", "b1"));
    tecla("t", document.body);
    expect(panel()).not.toBeNull();
    tecla("t", panel()!.querySelector('[role="radio"]'));
    expect(panel()).toBeNull();
    const campo = document.createElement("input");
    host.appendChild(campo);
    tecla("t", campo);
    expect(panel()).toBeNull();
  });

  it("las flechas recorren los tipos que se pueden elegir y el foco queda en uno solo", () => {
    montar(bloque("barras", "sexo", "b1"));
    abrir();
    const radios = [...panel()!.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
    expect(radios.filter((r) => r.tabIndex === 0)).toEqual([radios[0]]);
    act(() => radios[0].focus());
    tecla("ArrowRight");
    expect(document.activeElement).toBe(radios[1]);
    expect(radios.filter((r) => r.tabIndex === 0)).toEqual([radios[1]]);
    tecla("End");
    expect(document.activeElement).toBe(radios[radios.length - 1]);
    tecla("Home");
    expect(document.activeElement).toBe(radios[0]);
  });

  it("las miniaturas se dibujan con el bloque y sus cifras cuando llegan; antes, la silueta", async () => {
    let entregar: (r: RespuestaResolver) => void = () => undefined;
    const pedidos: PedidoResolver[] = [];
    resolver.fn = (p) => {
      pedidos.push(p as PedidoResolver);
      return new Promise((ok) => { entregar = ok as typeof entregar; });
    };
    montar(bloque("barras", "sexo", "b1"));
    abrir();
    expect(tarjeta("Dona")?.querySelector(".tablero-gal-mini")?.getAttribute("data-forma")).toBe("espera");
    // Barras, dona, ranking, escala, cifra, hallazgo y tabla dibujan la misma distribución: un solo bloque pedido.
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0].bloques).toEqual(["b1"]);
    expect(pedidos[0].consultas).toBeUndefined();
    entregar({ revision: 1, resultados: { b1: frecuencia }, consultas: {} });
    await soltar();
    const dona = tarjeta("Dona")?.querySelector(".tablero-gal-mini");
    expect(dona?.getAttribute("data-forma")).toBe("bloque");
    expect(dona?.querySelector('.tb-bloque[data-tipo="dona"]')).not.toBeNull();
    // Cruce todavía no tiene segmento: lleva su pictograma, no una cifra inventada.
    expect(tarjeta("Cruce")?.querySelector(".tablero-gal-mini")?.getAttribute("data-forma")).toBe("pictograma");
  });
});

describe("completar un tipo que pide más preguntas", () => {
  it("la tarjeta de Radar abre el paso; aplicar suma las preguntas de la misma escala y cambia el tipo", () => {
    montar(bloque("escala", "A1", "b1"));
    abrir();
    const radar = tarjeta("Radar");
    expect(radar?.dataset.estado).toBe("incompleta");
    expect(radar?.querySelector(".tablero-gal-tipo-falta")?.textContent).toBe("Faltan 2 preguntas");
    act(() => radar?.querySelector<HTMLButtonElement>('[role="radio"]')?.click());
    const paso = panel()!.querySelector<HTMLElement>(".tablero-completar")!;
    expect(paso.querySelector(".tablero-completar-tit")?.textContent).toBe("RadarPreguntas que se comparan");
    const interruptores = [...paso.querySelectorAll<HTMLButtonElement>('[role="switch"]')];
    expect(interruptores.map((s) => s.getAttribute("aria-checked"))).toEqual(["true", "true"]);
    expect(paso.querySelector('[role="status"]')?.textContent).toBe("2 elegidas");
    act(() => interruptores[1].click());
    expect(paso.querySelector('[role="status"]')?.textContent).toBe("1 elegida, falta 1");
    act(() => boton("Aplicar", paso)?.click());
    expect(tipoDe("b1")?.tipo, "sin las que faltan no se aplica").toBe("escala");
    act(() => interruptores[1].click());
    act(() => boton("Aplicar", paso)?.click());
    expect(tipoDe("b1")).toMatchObject({ tipo: "radar", consulta: { variables: ["A1", "A2", "A3"] } });
    expect(panel()).toBeNull();
  });

  it("Tipos de gráfico vuelve a la galería sin cambiar nada", () => {
    montar(bloque("escala", "A1", "b1"));
    abrir();
    act(() => tarjeta("Radar")?.querySelector<HTMLButtonElement>('[role="radio"]')?.click());
    act(() => boton("Tipos de gráfico", panel()!)?.click());
    expect(panel()!.querySelector(".tablero-completar")).toBeNull();
    expect(tarjeta("Radar")).toBeDefined();
    expect(tipoDe("b1")?.tipo).toBe("escala");
  });

  it("sin preguntas de la misma escala en el estudio, el tipo queda no disponible y dice por qué", () => {
    const sola = { ...fuente, variables: variables.filter((x) => x.variable !== "A2" && x.variable !== "A3") };
    const b = bloque("escala", "A1", "b1");
    const doc = documento(b);
    useTableroStore.setState({ documento: doc, guardado: doc, fuente: sola, carga: "listo", cargaDeFuente: "listo" });
    useSeleccionStore.getState().seleccionar(b.id);
    act(() => root.render(<Zona />));
    abrir();
    expect(tarjeta("Radar")?.querySelector(".tablero-gal-tipo-causa")?.textContent).toBe("El estudio no tiene otras preguntas de esta escala.");
  });
});

describe("gráficos de resumen en el panel", () => {
  it("en una pregunta de escala, Panorama abre su paso con las preguntas de la misma escala y la segunda ya encendida", () => {
    montar(bloque("escala", "A1", "b1"));
    abrir();
    expect(tarjeta("Panorama de públicos")?.dataset.estado).toBe("incompleta");
    act(() => tarjeta("Panorama de públicos")?.querySelector<HTMLButtonElement>("[role='radio']")?.click());
    const paso = panel()?.querySelector<HTMLElement>(".tablero-completar[data-resumen='panorama']");
    const encendidas = [...(paso?.querySelectorAll("[role='switch'][aria-checked='true']") ?? [])];
    expect(encendidas).toHaveLength(1);
    expect(paso?.querySelector("[role='status']")?.textContent).toBe("2 preguntas");
    act(() => boton("Aplicar", paso ?? undefined)?.click());
    expect(tipoDe("b1")?.consulta).toMatchObject({ medida: "frecuencia", variables: ["A1", "A2"], panorama: { referencia: 60 } });
  });

  const conGrupos = () => {
    const zona = v("zona", "¿En qué zona vive?", "unica", { categorias: [{ codigo: "1", etiqueta: "Norte", n: 600, menos_del_minimo: false }, { codigo: "2", etiqueta: "Sur", n: 683, menos_del_minimo: false }] });
    useTableroStore.setState({ fuente: { ...fuente, variables: [...variables, zona] } });
  };

  it("entran con su nombre de Gráficos; lo que falta los apaga con su causa", () => {
    montar(bloque("barras", "sexo", "b1"));
    abrir();
    const nombres = [...(panel()?.querySelectorAll<HTMLElement>('[data-qa-geometry-group^="tablero/galeria/resumenes"] .tablero-gal-tipo-nombre') ?? [])].map((t) => t.textContent);
    expect(nombres).toEqual(["Brecha entre grupos", "Pregunta filtro y subpregunta", "Panorama de públicos", "Fortalezas y alertas", "Total y línea por nivel", "Cobertura y participación", "Barras agrupadas", "Multiapiladas", "Puntos comparativos"]);
    // Panorama pide preguntas de escala; sexo es de una opción.
    expect(tarjeta("Panorama de públicos")?.querySelector(".tablero-gal-tipo-causa")?.textContent).toBe("Pide preguntas de escala.");
    // El estudio de prueba no tiene una pregunta con grupos.
    expect(tarjeta("Brecha entre grupos")?.dataset.estado).toBe("apagada");
    expect(tarjeta("Brecha entre grupos")?.querySelector(".tablero-gal-tipo-causa")?.textContent).toBe("El estudio no tiene una pregunta de 2 a 4 grupos.");
    expect(tarjeta("Puntos comparativos")?.querySelector(".tablero-gal-tipo-causa")?.textContent).toBe("Se arma en Recorridos, al comparar una cifra.");
    expect(tarjeta("Pregunta filtro y subpregunta")?.dataset.estado).toBe("incompleta");
  });

  it("Pregunta filtro y subpregunta abre su paso, que pide la subpregunta y la respuesta que la habilita", () => {
    montar(bloque("barras", "sexo", "b1"));
    abrir();
    act(() => tarjeta("Pregunta filtro y subpregunta")?.querySelector<HTMLButtonElement>("[role='radio']")?.click());
    const paso = panel()?.querySelector<HTMLElement>(".tablero-completar[data-resumen='salto']");
    expect(paso).not.toBeNull();
    expect(paso?.textContent).toContain("Subpregunta");
    expect(paso?.textContent).toContain("Respuesta que la habilita");
    expect(paso?.querySelector("[role='status']")?.textContent).toBe("Falta la subpregunta.");
    expect(boton("Aplicar", paso ?? undefined)?.getAttribute("aria-disabled")).toBe("true");
    act(() => boton("Tipos de gráfico", paso ?? undefined)?.click());
    expect(panel()?.querySelector(".tablero-completar")).toBeNull();
    expect(tipoDe("b1")?.consulta?.salto).toBeUndefined();
  });

  it("con una pregunta de grupos, Brecha entre grupos y Barras agrupadas piden los grupos", () => {
    montar(bloque("barras", "sexo", "b1"));
    conGrupos();
    abrir();
    expect(tarjeta("Brecha entre grupos")?.dataset.estado).toBe("incompleta");
    expect(tarjeta("Barras agrupadas")?.querySelector(".tablero-gal-tipo-nota")?.textContent).toBe("Pide los grupos");
    act(() => tarjeta("Brecha entre grupos")?.querySelector<HTMLButtonElement>("[role='radio']")?.click());
    const paso = panel()?.querySelector<HTMLElement>(".tablero-completar[data-resumen='brecha']");
    expect(paso?.textContent).toContain("Comparar por");
    expect(paso?.querySelector("[role='status']")?.textContent).toBe("Falta la pregunta de los grupos.");
  });

  it("Cobertura y participación no pide nada: su paso aplica y deja el bloque sin pregunta", () => {
    montar(bloque("barras", "sexo", "b1"));
    abrir();
    expect(tarjeta("Cobertura y participación")?.querySelector(".tablero-gal-tipo-nota")?.textContent).toBe("Usa las bases del estudio");
    act(() => tarjeta("Cobertura y participación")?.querySelector<HTMLButtonElement>("[role='radio']")?.click());
    const paso = panel()?.querySelector<HTMLElement>(".tablero-completar[data-resumen='cobertura']");
    expect(paso?.textContent).toContain("El bloque deja su pregunta y sus filtros.");
    expect(boton("Aplicar", paso ?? undefined)?.getAttribute("aria-disabled")).toBeNull();
    act(() => boton("Aplicar", paso ?? undefined)?.click());
    expect(tipoDe("b1")?.consulta).toMatchObject({ medida: "conteo", variables: [], cobertura: true });
  });

  it("Total y línea por nivel pide la pregunta de niveles y se apaga si el estudio no tiene una", () => {
    montar(bloque("barras", "sexo", "b1"));
    abrir();
    expect(tarjeta("Total y línea por nivel")?.dataset.estado).toBe("apagada");
    expect(tarjeta("Total y línea por nivel")?.querySelector(".tablero-gal-tipo-causa")?.textContent).toBe("El estudio no tiene una pregunta de 2 a 12 niveles.");
  });
});

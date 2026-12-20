import { beforeEach, describe, expect, it } from "vitest";
import { useToasterStore } from "../../../../../components/toasterStore";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { useTableroStore } from "../../estado/useTableroStore";
import { territorioDePagina } from "../../modelo/bases";
import { normalizarTablero } from "../../modelo/normalizar";
import { choca } from "../../modelo/rejilla";
import type { VariableDeFuente } from "../../modelo/tipos";
import { tableroDePrueba } from "../../recorridos/recorridosDePrueba";
import { useLlegadaAlBloque } from "../guion/llegadaAlBloque";
import { anadirPregunta, anadirSeccion, bloqueDeTipo, conPreguntas } from "./accionesBiblioteca";

const conTerritorio = normalizarTablero({
  schema: "tablero/v1",
  revision: 3,
  paginas: [],
  territorio: { variable: "M5_district", nivel: "distrito", ambitos: [{ codigo: "ate", ubigeo: "150103" }] },
});
/** El territorio de la base de la página donde cae el bloque (`territorioDePagina`). */
const TERRITORIO = territorioDePagina(conTerritorio, null);
const sinTerritorio = normalizarTablero({ schema: "tablero/v1", revision: 3, paginas: [] });

describe("bloque vacío desde la biblioteca", () => {
  it("el mapa de cobertura y las áreas ordenadas nacen con la pregunta territorial y se ven al añadirlos", () => {
    expect(bloqueDeTipo(conTerritorio, "mapa_cobertura", TERRITORIO).consulta).toMatchObject({ medida: "frecuencia", variables: ["M5_district"], cruce: null });
    expect(bloqueDeTipo(conTerritorio, "areas", TERRITORIO).consulta).toMatchObject({ medida: "frecuencia", variables: ["M5_district"] });
    // Con título propio: sin él se vería el nombre interno de la pregunta.
    // El título dice lo que el bloque muestra: el porcentaje de la muestra y, solo si el tablero publica los casos, los casos.
    expect(bloqueDeTipo(conTerritorio, "mapa_cobertura", TERRITORIO).aspecto.titulo).toBe("Distribución de la muestra por distrito");
    expect(bloqueDeTipo(conTerritorio, "areas", TERRITORIO).aspecto.titulo).toBe("Distrito por porcentaje de la muestra");
    const conCasos = { ...conTerritorio, mostrar_casos: true };
    expect(bloqueDeTipo(conCasos, "mapa_cobertura", TERRITORIO).aspecto.titulo).toBe("Casos por distrito");
    expect(bloqueDeTipo(conCasos, "areas", TERRITORIO).aspecto.titulo).toBe("Distrito por número de casos");
  });
  it("el mapa de resultado nace sin pregunta, y sin territorio declarado ningún mapa la trae", () => {
    expect(bloqueDeTipo(conTerritorio, "mapa_resultado", TERRITORIO).consulta).toBeNull();
    expect(bloqueDeTipo(sinTerritorio, "mapa_cobertura").consulta).toBeNull();
  });
});

describe("sección entera a la página", () => {
  const t0 = tableroDePrueba();
  const P = "p_comparaciones";
  const v = (variable: string, tipo: VariableDeFuente["tipo"]): VariableDeFuente => ({
    variable, etiqueta: `Pregunta ${variable}`, tipo, opciones: [], sirve_como_corte: false, categorias: [], seccion: null, seccion_raiz: null, lista: null, ordinal: null, contexto: null, bateria: 1,
  });
  const preguntas = [v("q1", "unica"), v("q2", "multiple"), v("q3", "escala"), v("q4", "numerica"), v("q5", "unica")];
  const seccion = { entran: preguntas, yaEstan: 2, excluidas: 0, sinGrafico: 0 };
  const pagina = () => useTableroStore.getState().documento!.paginas.find((p) => p.id === P)!;
  beforeEach(() => {
    useToasterStore.getState().limpiar();
    useSeleccionStore.getState().seleccionar(null);
    useTableroStore.setState({ documento: t0, guardado: t0, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] }, fuente: null, baseActiva: null });
  });

  it("queda igual que añadirlas una por una: mismo tipo, consulta y lugar, sin mover lo que había ni solapes", () => {
    const antes = Object.fromEntries(pagina().bloques.map((b) => [b.id, b.posicion]));
    const juntas = conPreguntas(t0, P, preguntas, null);
    for (const q of preguntas) anadirPregunta(P, q);
    const sinId = (bloques: ReturnType<typeof pagina>["bloques"]) => bloques.map(({ id: _id, ...b }) => b);
    const destino = juntas.documento.paginas.find((p) => p.id === P)!;
    expect(sinId(destino.bloques)).toEqual(sinId(pagina().bloques));
    expect(Object.fromEntries(destino.bloques.map((b) => [b.id, b.posicion]))).toMatchObject(antes);
    expect(destino.bloques.every((a, i) => destino.bloques.every((b, j) => i === j || !choca(a.posicion, b.posicion)))).toBe(true);
    expect(new Set(juntas.ids).size).toBe(preguntas.length);
  });

  it("un solo paso de deshacer las quita todas; quedan seleccionadas y el aviso dice las que no entraron", () => {
    const ids = anadirSeccion(P, seccion);
    expect(ids).toHaveLength(5);
    expect(useTableroStore.getState().historial.atras).toHaveLength(1);
    expect(useSeleccionStore.getState().ids).toEqual(ids);
    const [aviso] = useToasterStore.getState().toasts;
    expect(aviso.mensaje).toBe("5 preguntas añadidas");
    expect(aviso.detalle).toBe("No se añadieron: 2 ya estaban en la página.");
    aviso.accion?.onSelect();
    expect(useTableroStore.getState().documento).toEqual(t0);
  });

  it("sin preguntas que entren, o con el documento en conflicto, no cambia nada ni avisa", () => {
    expect(anadirSeccion(P, { ...seccion, entran: [] })).toEqual([]);
    useTableroStore.setState({ estadoDeGuardado: "conflicto" });
    expect(anadirSeccion(P, seccion)).toEqual([]);
    expect(useTableroStore.getState().documento).toBe(t0);
    expect(useToasterStore.getState().toasts).toEqual([]);
  });
});

describe("una pregunta añadida con un clic", () => {
  const t0 = tableroDePrueba();
  const P = "p_comparaciones";
  const q: VariableDeFuente = { variable: "q9", etiqueta: "Pregunta q9", tipo: "unica", opciones: [], sirve_como_corte: false, categorias: [], seccion: null, seccion_raiz: null, lista: null, ordinal: null, contexto: null, bateria: 1 };
  beforeEach(() => {
    useLlegadaAlBloque.setState({ llegada: null });
    useTableroStore.setState({ documento: t0, guardado: t0, carga: "listo", estadoDeGuardado: "guardado", historial: { atras: [], adelante: [] }, fuente: null, baseActiva: null });
  });

  it("pide que el lienzo la traiga a la vista; soltada con el puntero, no", () => {
    const id = anadirPregunta(P, q);
    expect(useLlegadaAlBloque.getState().llegada?.bloque).toBe(id);
    useLlegadaAlBloque.setState({ llegada: null });
    anadirPregunta(P, q, { col: 0, fila: 40 });
    expect(useLlegadaAlBloque.getState().llegada).toBeNull();
  });
});

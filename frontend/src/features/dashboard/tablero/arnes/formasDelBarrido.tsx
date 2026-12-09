/**
 * Lo que dibuja cada caso del barrido de bloques (solo desarrollo): un tipo de bloque o una forma comparada con el
 * contenido pedido (`datosDelBarrido.ts`), con los componentes reales y sin backend.
 *
 * Los tipos sin comparar salen de `piezaDelArnes`; las formas comparadas, de los componentes de `bloques/comparado/`
 * con las mismas piezas que arma `escenas/BloqueDeEscena.tsx` (`armarComparado`, `armarBateria`, `cifrasPorGrupo` y lo
 * pedido por partes).
 */

import type { ReactNode } from "react";
import { armarBateria, opcionesDeLaBateria } from "../bloques/comparado/bateria";
import { BateriaApilada } from "../bloques/comparado/BateriaApilada";
import { BloquesEnPaneles } from "../bloques/comparado/BloquesEnPaneles";
import { cifrasPorGrupo } from "../bloques/comparado/cifras";
import { CifrasPorGrupo } from "../bloques/comparado/CifrasPorGrupo";
import { armarComparado, contextoDeComparado, tipoDeComparar } from "../bloques/comparado/comparado";
import { CruceComparado } from "../bloques/comparado/CruceComparado";
import { DispersionPorGrupo } from "../bloques/comparado/DispersionPorGrupo";
import { DonasPorGrupo } from "../bloques/comparado/DonasPorGrupo";
import { FilaComparada } from "../bloques/comparado/FilaComparada";
import { formaPorPartes, type ListoPorPartes } from "../bloques/comparado/formaPorPartes";
import { LineasPorGrupo } from "../bloques/comparado/LineasPorGrupo";
import { MapasPorGrupo } from "../bloques/comparado/MapasPorGrupo";
import { PuntosPorGrupo } from "../bloques/comparado/PuntosPorGrupo";
import { RadarPaneles } from "../bloques/comparado/RadarPaneles";
import { RadarSuperpuesto } from "../bloques/comparado/RadarSuperpuesto";
import { motivoSinReparto, type Reparto } from "../bloques/comparado/reparto/reparto";
import { formaEnLaApp, type FormaDibujada } from "../escenas/formaComparada";
import { TablaComparada } from "../bloques/comparado/TablaComparada";
import { COMPONENTES, componenteDe } from "../bloques/registro";
import type { ContextoDeBloque, ModoDeVista } from "../modelo/contratoVista";
import type { Bloque, Resultado, TipoBloque } from "../modelo/tipos";
import { conVariante, type Variante } from "../modelo/varianteDeBloque";
import { contextoDelArnes, piezaDelArnes, TIPOS_DEL_ARNES, type TipoDelArnes } from "./datosDelArnes";
import { baseDeGrupo, bateriaDe, bloqueDe, conEspeciales, cruceDe, grupoDe, normal, tituloDe, type Contenido } from "./datosDelBarrido";
import { mapaReal } from "./mapasReales";

export const FORMAS_COMPARADAS = [
  "cmp_pegadas",
  "cmp_apiladas",
  "cmp_puntos",
  "cmp_calor",
  "cmp_calor_girado",
  "cmp_tabla",
  "cmp_donas",
  "cmp_lista",
  "cmp_cifras",
  "cmp_bateria",
  "cmp_radar_superpuesto",
  "cmp_radar_paneles",
  "cmp_mapas",
  "cmp_lineas",
  "cmp_lineas_paneles",
  "cmp_dispersion",
  "cmp_dispersion_paneles",
  "cmp_fila",
  "cmp_cruce_paneles",
] as const;
export type FormaComparadaDelBarrido = (typeof FORMAS_COMPARADAS)[number];
export type FormaDelBarrido = TipoDelArnes | FormaComparadaDelBarrido;

export const FORMAS_DEL_BARRIDO: readonly FormaDelBarrido[] = [...TIPOS_DEL_ARNES, ...FORMAS_COMPARADAS];
export const esComparada = (f: FormaDelBarrido): f is FormaComparadaDelBarrido => f.startsWith("cmp_");

/** Formas comparadas con reparto entre gráfico y tabla. */
export const CON_REPARTO: ReadonlySet<FormaDelBarrido> = new Set<FormaDelBarrido>(["cmp_puntos", "cmp_lista"]);

/** Tipo de bloque de la rejilla que corresponde a cada forma (su `data-tipo` en la escena y sus mínimos de catálogo). */
export function tipoDeBloque(f: FormaDelBarrido): TipoBloque {
  if (!esComparada(f)) return f === "cruce_agrupado" ? "cruce" : f === "comparar_bases" ? "barras" : f;
  if (f === "cmp_donas") return "dona";
  if (f === "cmp_lista" || f === "cmp_cifras") return "cifra";
  if (f === "cmp_bateria") return "escala";
  if (f === "cmp_radar_superpuesto" || f === "cmp_radar_paneles") return "radar";
  if (f === "cmp_mapas") return "mapa_resultado";
  if (f === "cmp_lineas" || f === "cmp_lineas_paneles") return "lineas";
  if (f === "cmp_dispersion" || f === "cmp_dispersion_paneles") return "dispersion";
  if (f === "cmp_fila") return "fila_cifras";
  if (f === "cmp_cruce_paneles") return "cruce";
  if (f === "cmp_tabla") return "tabla";
  return "barras";
}

const MINIMO = { suprimir: 5, insuficiente: 30 };

/**
 * Un resultado distinto del Total para el grupo `j`: cada cifra se mezcla con la de otra opción de su misma fila (la
 * fila de un segmento, o el resultado entero), así cada fila sigue sumando lo mismo que en el Total. Antes se corría
 * cada cifra una cantidad fija y un grupo sumaba 60 % o 101 % en una barra apilada (barrido del 2026-11-25): el arnés
 * no puede dibujar cifras que no cuadran.
 */
function corrido(r: Resultado, j: number, factor = 1): Resultado {
  const mezcla = 0.25 + ((j * 7) % 5) / 10;
  const filas = new Map<string, number[]>();
  r.celdas.forEach((c, i) => {
    if (c.valor === null) return;
    const k = c.segmento_codigo ?? "";
    filas.set(k, [...(filas.get(k) ?? []), i]);
  });
  const valor = new Map<number, number>();
  for (const idx of filas.values()) {
    idx.forEach((i, p) => {
      const otro = r.celdas[idx[(p + j + 1) % idx.length]].valor ?? 0;
      valor.set(i, Math.round(((1 - mezcla) * (r.celdas[i].valor ?? 0) + mezcla * otro) * 1000) / 1000);
    });
  }
  // Las bases de cada fila son las del grupo, no las del Total: se escalan con el grupo (`factor`, su base sobre la del
  // Total) y los casos salen de la cifra por su base, así las filas de un grupo no suman más casos que el grupo.
  const escalar = (c: Resultado["celdas"][number], v: number | null): Resultado["celdas"][number] => {
    const denominador = c.denominador === null ? null : Math.round(c.denominador * factor);
    return { ...c, valor: v, denominador, n: c.n === null || v === null || denominador === null ? c.n === null ? null : Math.round(c.n * factor) : Math.round(v * denominador) };
  };
  return {
    ...r,
    base: r.base === null ? null : Math.round(r.base * factor),
    celdas: r.celdas.map((c, i) => escalar(c, valor.has(i) ? (valor.get(i) ?? c.valor) : c.valor)),
    partes: r.partes.map((p) => ({ ...p, resultado: corrido(p.resultado, j, factor) })),
  };
}

/** Lo pedido por partes de un tipo del arnés: el Total y cada grupo con su resultado. */
function porPartes(total: Resultado, c: Contenido): ListoPorPartes {
  const grupos = Array.from({ length: c.grupos }, (_, j) => ({ j, base: baseDeGrupo(j, c) })).filter((g) => g.base > 0);
  return {
    pedido: { via: "grupos", comparar: "GRUPO", partes: [], sinCasos: [], fuera: 0, conCasos: grupos.length },
    junta: total,
    grupos: grupos.map(({ j, base }) => ({ codigo: String(j + 1), etiqueta: grupoDe(j, c), base, chica: base < MINIMO.insuficiente, r: { ...corrido(total, j, total.base ? base / total.base : 1), base } })),
    sinCasos: Array.from({ length: c.grupos }, (_, j) => j).filter((j) => baseDeGrupo(j, c) === 0).map((j) => ({ codigo: String(j + 1), etiqueta: grupoDe(j, c), base: 0 })),
    total,
  };
}

/** Los mapas por grupo con contornos reales: el Perú (bajo y medio) o Lima por distrito (alto). */
function mapasDe(c: Contenido) {
  const geo = c.clave === "alto" ? "metropoli" : "peru";
  const real = mapaReal(geo, false, true);
  const crudo = (t: unknown, base: number) => normal({ corte: [], ponderado: false, avisos: [], medida: "cruce", variables: ["P1"], cruce: real.variable, escala: "proporcion", orden_filas: "cruces_cuestionario", proporciones_suman_uno: null, base, celdas: [], territorio: t });
  const total = crudo(real.territorio, real.base);
  type Area = { valor: number | null; base: number | null; estado: string; base_pequena: boolean };
  const partes = [0.31, 0.42, 0.27, 0.18].slice(0, Math.min(3, c.grupos));
  const grupos = partes.map((parte, j) => {
    const t = JSON.parse(JSON.stringify(real.territorio)) as { areas: Area[] };
    t.areas.forEach((a, i) => {
      if (a.base !== null) {
        a.base = Math.round(a.base * parte);
        a.base_pequena = a.base > 0 && a.base < 30;
        if (a.base === 0) Object.assign(a, { valor: null, estado: "sin_casos" });
      }
      if (a.valor !== null) a.valor = c.especial && i === 0 ? 1 : Math.max(0, Math.min(1, a.valor + (((i * 7 + j * 11) % 13) - 6) / 60));
    });
    const r = crudo(t, Math.round(real.base * parte));
    return { codigo: String(j + 1), etiqueta: grupoDe(j, c), base: r.base, chica: (r.base ?? 0) < 30, r };
  });
  const listo: ListoPorPartes = { pedido: { via: "mapas", comparar: "GRUPO", partes: [], sinCasos: [], fuera: 0, conCasos: grupos.length }, junta: total, grupos, sinCasos: [], total };
  const original = bloqueDe("m", "mapa_resultado", {}, { titulo: tituloDe(c), codigo: "1" });
  const contexto: Partial<ContextoDeBloque> = { geo: real.geo, territorio: { variable: real.variable, nivel: real.geo.nivel, ambitos: [] }, rotulos: { P1: "Satisfacción", GRUPO: "Nivel educativo" } };
  return { original, listo, contexto, total };
}

type FormaPorPartes = "cmp_lineas" | "cmp_lineas_paneles" | "cmp_dispersion" | "cmp_dispersion_paneles" | "cmp_cruce_paneles";

/** Líneas, dispersión o cruce pedidos grupo por grupo: el bloque del arnés, su Total y el resultado de cada grupo. */
function partesDe(forma: FormaPorPartes, c: Contenido) {
  const tipo = forma.startsWith("cmp_lineas") ? "lineas" : forma.startsWith("cmp_dispersion") ? "dispersion" : "cruce";
  const pieza = piezaDelArnes({ tipo, categorias: tipo === "cruce" ? Math.min(4, c.grupos) : Math.min(12, c.opciones), largo: c.largo ? "largo" : "corto", series: tipo === "lineas" ? (forma === "cmp_lineas" ? 1 : 3) : tipo === "cruce" ? Math.min(5, c.opciones) : 2 });
  if (!pieza.resultado) return null;
  return { tipo, original: pieza.bloque, listo: porPartes(pieza.resultado, c), contexto: { ...pieza.contexto, rotulos: { ...pieza.contexto.rotulos, GRUPO: "Zona" } }, total: pieza.resultado };
}

/** Una fila de cifras con cada ítem partido por la pregunta de comparar. */
function filaDe(c: Contenido) {
  const k = Math.min(6, Math.max(2, c.preguntas));
  const items = Array.from({ length: k }, (_, i) => ({ id: `i${i}`, medida: "frecuencia" as const, variables: [`Q${i + 1}`], codigo: "1" }));
  const cruces = items.map((it, i) => ({ it, ...cruceDe(c, it.variables[0], [c.largo ? `${i + 1}. Considera que la atención recibida respondió por completo a su hogar` : ["Usa internet", "Tiene seguro", "Trabaja", "Estudia", "Vota", "Ahorra"][i], "No"], i) }));
  const comun = { corte: [], ponderado: false, avisos: [], grupos: [], medida: "conteo", variables: [], cruce: null, escala: "conteo", orden_filas: "consulta", proporciones_suman_uno: null, base: 1283, celdas: [] };
  const junta = normal({ ...comun, partes: cruces.map((x) => ({ clave: x.it.id, resultado: x.r })) });
  const total = normal({ ...comun, partes: cruces.map((x) => ({ clave: x.it.id, resultado: x.total })) });
  const listo: ListoPorPartes = { pedido: { via: "items", comparar: "SEG", partes: [], sinCasos: [], fuera: 0, conCasos: c.grupos }, junta, grupos: [], sinCasos: [], total };
  const original = bloqueDe("fila", "fila_cifras", { medida: "conteo", variables: [], items }, { titulo: tituloDe(c) });
  return { original, listo, junta };
}

/**
 * `cantidad` y `series`: cuántas categorías y series lleva un tipo sin comparar, en lugar de las del contenido (para
 * medir dónde deja de leerse). `crudo`: se dibuja el tipo tal cual, sin la puerta de capacidad (`capacidadDelBloque`),
 * que es lo que se mide para fijar sus límites.
 */
export type PedidoDeForma = { forma: FormaDelBarrido; contenido: Contenido; modo: ModoDeVista; ancho: number; alto: number; reparto: Reparto | null; celda?: { ancho: number; alto: number }; cantidad?: number | null; series?: number | null; crudo?: boolean; variante?: string | null };

/**
 * El dibujo de un caso y si la regla de formas (`escenas/formaComparada.ts`) lo admite en su lugar: `si`, `no` o, en un
 * tipo sin comparar o fuera de una escena, `null` (ahí no hay regla de formas que consultar).
 */
export type DibujoDelCaso = { nodo: ReactNode; regla: "si" | "no" | null; motivo: string | null };

/** La forma de la regla que dibuja cada forma comparada del barrido. */
const FORMA_DE_LA_REGLA: Readonly<Record<FormaComparadaDelBarrido, FormaDibujada>> = {
  cmp_pegadas: "pegadas", cmp_apiladas: "apiladas", cmp_puntos: "puntos", cmp_calor: "calor", cmp_calor_girado: "calorGirado", cmp_tabla: "tabla", cmp_donas: "donas", cmp_lista: "lista", cmp_cifras: "cifras",
  cmp_bateria: "apiladas", cmp_radar_superpuesto: "superpuestas", cmp_radar_paneles: "paneles", cmp_mapas: "paneles", cmp_lineas: "superpuestas", cmp_lineas_paneles: "paneles", cmp_dispersion: "emparejados", cmp_dispersion_paneles: "paneles", cmp_fila: "tabla", cmp_cruce_paneles: "paneles",
}; // prettier-ignore

/** El caso del arnés de un tipo sin comparar: las categorías son sus opciones o sus preguntas, según el tipo. */
function casoSimple(tipo: TipoDelArnes, c: Contenido) {
  const dePreguntas = tipo === "escala" || tipo === "radar" || tipo === "mapa_calor";
  const categorias = dePreguntas ? c.preguntas : tipo === "cruce" ? c.grupos : c.opciones;
  const series = tipo === "cruce" ? c.opciones : tipo === "lineas" ? Math.min(3, c.grupos) : c.grupos;
  return { tipo, categorias, largo: c.largo ? ("largo" as const) : ("corto" as const), series: Math.min(6, Math.max(2, series)), ...(tipo === "mapa_resultado" || tipo === "mapa_cobertura" ? { geo: c.clave === "alto" ? ("metropoli" as const) : ("peru" as const) } : {}) };
}

/**
 * ¿La regla dibuja esta forma en este lugar? En una escena (`modo` lámina) y en una celda de la página, que elige su forma
 * con la caja de la celda (`vista/CeldaQueCompara.tsx`). En una celda de medida fija no hay regla que consultar.
 */
function admitida(consultar: boolean, pedida: FormaDibujada, decidir: () => { dibujo: FormaDibujada | null; enLaApp: boolean; motivo: string | null; forma: string | null } | null, reparto: Reparto | null, nombres: readonly string[] = []): Pick<DibujoDelCaso, "regla" | "motivo"> {
  if (!consultar) return { regla: null, motivo: null };
  const f = decidir();
  if (!f || !f.enLaApp || f.dibujo !== pedida) return { regla: "no", motivo: f?.motivo ?? `La regla dibuja ${f?.dibujo ?? "otra forma"}.` };
  const sinReparto = reparto && reparto !== "grafico" ? motivoSinReparto(pedida, null, nombres) : null;
  return sinReparto ? { regla: "no", motivo: sinReparto } : { regla: "si", motivo: null };
}

/** El bloque de un caso, ya con sus cifras, y si la regla de formas lo admite. */
export function dibujoDe(pedido: PedidoDeForma): DibujoDelCaso {
  const { forma, contenido: c, modo, ancho, alto, reparto } = pedido;
  const lugar = { w: ancho, h: alto };
  const consultar = modo === "lamina" || pedido.celda !== undefined;
  if (!esComparada(forma)) return { nodo: nodoDe(pedido), regla: null, motivo: null };
  const pedida = FORMA_DE_LA_REGLA[forma];
  if (forma === "cmp_bateria" || forma === "cmp_radar_superpuesto" || forma === "cmp_radar_paneles") {
    const b = bateriaDe(c);
    const original = bloqueDe("bat", forma === "cmp_bateria" ? "escala" : "radar", { variables: b.variables, cruce: "SEG" }, { titulo: tituloDe(c), codigo: "4", enunciados: b.enunciados });
    const bateria = armarBateria(b.r, b.total, original, MINIMO, b.rotulos);
    const tipo = tipoDeComparar(original);
    return { nodo: nodoDe(pedido), ...admitida(consultar, pedida, () => (bateria && tipo ? formaEnLaApp(contextoDeComparado(tipo, bateria.datos, lugar, false, opcionesDeLaBateria(bateria.partes).length), pedida) : null), reparto) };
  }
  const porPartesDe = PARTES.get(forma);
  if (porPartesDe) {
    const x = porPartesDe(c);
    return { nodo: nodoDe(pedido), ...admitida(consultar, pedida, () => (x ? formaPorPartes(x.original, x.listo, lugar, pedida) : null), reparto) };
  }
  const { r, total } = cruceDe(c);
  const tipoB: Bloque["tipo"] = forma === "cmp_donas" ? "dona" : forma === "cmp_lista" || forma === "cmp_cifras" ? "cifra" : forma === "cmp_tabla" ? "tabla" : "barras";
  const original = bloqueDe(forma, tipoB, { cruce: "SEG" }, {});
  const datos = armarComparado(r, total, original, MINIMO);
  const tipo = tipoDeComparar(original);
  return { nodo: nodoDe(pedido), ...admitida(consultar, pedida, () => (tipo ? formaEnLaApp(contextoDeComparado(tipo, datos, lugar, false), pedida) : null), reparto, datos.grupos.map((g) => g.etiqueta)) };
}

/** Lo pedido por partes de las formas que lo usan, para preguntarle a la regla (`formaPorPartes`). */
const PARTES = new Map<FormaComparadaDelBarrido, (c: Contenido) => { original: Bloque; listo: ListoPorPartes } | null>([
  ["cmp_mapas", (c) => mapasDe(c)],
  ["cmp_lineas", (c) => partesDe("cmp_lineas", c)],
  ["cmp_lineas_paneles", (c) => partesDe("cmp_lineas_paneles", c)],
  ["cmp_dispersion", (c) => partesDe("cmp_dispersion", c)],
  ["cmp_dispersion_paneles", (c) => partesDe("cmp_dispersion_paneles", c)],
  ["cmp_cruce_paneles", (c) => partesDe("cmp_cruce_paneles", c)],
  ["cmp_fila", (c) => filaDe(c)],
]);

function nodoDe({ forma, contenido: c, modo, ancho, alto, reparto, celda, cantidad, series, crudo, variante }: PedidoDeForma): ReactNode {
  const base = contextoDelArnes(modo, {});
  // Una forma comparada lleva la posición de su celda, como en la página (`vista/CeldaQueCompara.tsx`): el marco lee de
  // ella su alto (`--tb-alto-px`) y el tope de su cuerpo. Sin ella, cada forma se medía con el alto de su bloque de partida.
  const enCelda = (b: Bloque): Bloque => (celda ? { ...b, posicion: { col: 0, fila: 0, ...celda } } : b);
  if (!esComparada(forma)) {
    const caso = casoSimple(forma, c);
    const pieza = piezaDelArnes({ ...caso, ...(cantidad ? { categorias: cantidad } : {}), ...(series ? { series } : {}) });
    const Componente = (crudo ? COMPONENTES[pieza.bloque.tipo] : undefined) ?? componenteDe(pieza.bloque.tipo);
    const conSuVariante = variante ? { ...pieza.bloque, aspecto: conVariante(pieza.bloque.aspecto, pieza.bloque.tipo, variante as Variante) } : pieza.bloque;
    const bloque = celda ? { ...conSuVariante, posicion: { col: 0, fila: 0, ...celda } } : conSuVariante;
    const resultado = c.especial && pieza.resultado ? conEspeciales(pieza.resultado) : pieza.resultado;
    return <Componente bloque={bloque} carga={{ estado: "listo", resultado }} contexto={contextoDelArnes(modo, pieza.contexto)} resaltado={null} />;
  }
  if (forma === "cmp_mapas") {
    const m = mapasDe(c);
    return <MapasPorGrupo bloque={enCelda(m.original)} carga={{ estado: "listo", resultado: m.total }} contexto={{ ...base, ...m.contexto }} resaltado={null} listo={m.listo} ancho={ancho} alto={alto} />;
  }
  if (forma === "cmp_bateria" || forma === "cmp_radar_superpuesto" || forma === "cmp_radar_paneles") {
    const b = bateriaDe(c);
    const original = bloqueDe("bat", forma === "cmp_bateria" ? "escala" : "radar", { variables: b.variables, cruce: "SEG" }, { titulo: tituloDe(c), codigo: "4", enunciados: b.enunciados });
    const bateria = armarBateria(b.r, b.total, original, MINIMO, b.rotulos);
    if (!bateria) return null;
    const props = { bloque: enCelda(original), carga: { estado: "listo" as const, resultado: b.r }, contexto: { ...base, rotulos: { ...b.rotulos, SEG: "Zona" } }, resaltado: null, bateria };
    if (forma === "cmp_bateria") return <BateriaApilada {...props} />;
    return forma === "cmp_radar_superpuesto" ? <RadarSuperpuesto {...props} /> : <RadarPaneles {...props} ancho={ancho} />;
  }
  if (forma === "cmp_lineas" || forma === "cmp_lineas_paneles" || forma === "cmp_dispersion" || forma === "cmp_dispersion_paneles" || forma === "cmp_cruce_paneles") {
    const x = partesDe(forma, c);
    if (!x) return null;
    const props = { bloque: enCelda(x.original), carga: { estado: "listo" as const, resultado: x.total }, contexto: contextoDelArnes(modo, x.contexto), resaltado: null, listo: x.listo, ancho };
    if (x.tipo === "lineas") return <LineasPorGrupo {...props} forma={forma === "cmp_lineas" ? "superpuestas" : "paneles"} />;
    if (x.tipo === "dispersion") return <DispersionPorGrupo {...props} forma={forma === "cmp_dispersion" ? "emparejados" : "paneles"} />;
    return <BloquesEnPaneles {...props} />;
  }
  if (forma === "cmp_fila") {
    const f = filaDe(c);
    return <FilaComparada bloque={enCelda(f.original)} carga={{ estado: "listo", resultado: f.junta }} contexto={{ ...base, rotulos: { SEG: "Zona" } }} resaltado={null} listo={f.listo} />;
  }
  // Las formas que leen un cruce de una pregunta por grupos.
  const { r, total } = cruceDe(c);
  const tipo: Bloque["tipo"] = forma === "cmp_donas" ? "dona" : forma === "cmp_lista" || forma === "cmp_cifras" ? "cifra" : forma === "cmp_tabla" ? "tabla" : "barras";
  const original = bloqueDe(forma, tipo, { cruce: "SEG" }, { titulo: tituloDe(c), ...(tipo === "cifra" ? { codigo: "1" } : {}) });
  const datos = { ...armarComparado(r, total, original, MINIMO), resultadoTotal: total };
  const props = { bloque: enCelda(original), carga: { estado: "listo" as const, resultado: r }, contexto: { ...base, rotulos: { SEG: "Zona", P1: "Confianza" } }, resaltado: null, datos };
  const delReparto = reparto ? { reparto } : {};
  if (forma === "cmp_puntos") return <PuntosPorGrupo {...props} {...delReparto} />;
  if (forma === "cmp_tabla") return <TablaComparada {...props} />;
  if (forma === "cmp_donas") return <DonasPorGrupo {...props} ancho={ancho} />;
  if (forma === "cmp_lista" || forma === "cmp_cifras") {
    const cifras = cifrasPorGrupo(r, total, datos.grupos, { tipo: "codigo", codigo: "1" });
    return <CifrasPorGrupo {...props} cifras={cifras} original={original} forma={forma === "cmp_lista" ? "lista" : "cifras"} {...delReparto} />;
  }
  return <CruceComparado {...props} forma={forma === "cmp_pegadas" ? "pegadas" : forma === "cmp_apiladas" ? "apiladas" : forma === "cmp_calor" ? "calor" : "calorGirado"} />;
}

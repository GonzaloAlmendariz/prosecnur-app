/**
 * Las cifras de un bloque en una hoja CSV, para que el lector las lleve a su planilla (permiso "Datos del bloque",
 * `permisosDelLector.ts`). Sale del mismo resultado que dibuja el bloque: una celda oculta por protección o de base
 * pequeña lleva su estado y nunca un número que el bloque no muestra. Puro y sin la app: el visor lo usa igual.
 *
 * La hoja abre con el título del bloque y su pie (filtros y base), una línea en blanco y la tabla. Casos y Base van
 * solo cuando el motor los entrega (un tablero que no muestra casos no los publica). Separador coma, decimal con punto
 * (es-PE) y marca de orden de bytes para que Excel lea las tildes.
 */

import type { Celda, EstadoCelda, Resultado } from "../../modelo/tipos";

export type EncabezadoDeDatos = { titulo: string; pie: readonly string[] };

type Fila = { pregunta: string; grupo: string; opcion: string; medida: string; valor: string; casos: string; base: string; estado: string; total: string; diferencia: string };

const ESTADO: Record<EstadoCelda, string> = {
  publicable: "",
  base_insuficiente: "Base pequeña",
  suprimida: "Oculta por protección",
  error: "Sin dato",
};

function medidaDe(escala: Resultado["escala"]): string {
  if (escala === "media") return "Promedio";
  if (escala === "conteo") return "Casos";
  return "Porcentaje";
}

/** El valor como lo lee una planilla: porcentaje de 0 a 100 con un decimal, promedio con dos, casos enteros. */
function numero(v: number | null | undefined, escala: Resultado["escala"]): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "";
  if (escala === "media") return v.toFixed(2);
  if (escala === "conteo") return String(Math.round(v));
  return (v * 100).toFixed(1);
}

const entero = (n: number | null | undefined) => (n === null || n === undefined || !Number.isFinite(n) ? "" : String(Math.round(n)));

function filasDeCeldas(celdas: readonly Celda[], r: Resultado, pregunta: string): Fila[] {
  return celdas.map((c) => {
    const publicable = c.estado === "publicable";
    return {
      pregunta,
      grupo: c.segmento_etiqueta ?? "",
      opcion: c.etiqueta,
      medida: medidaDe(r.escala),
      valor: publicable ? numero(c.valor, r.escala) : "",
      casos: publicable ? entero(c.n) : "",
      base: c.estado === "suprimida" ? "" : entero(c.denominador),
      estado: ESTADO[c.estado] ?? "",
      total: publicable ? numero(c.valor_total, r.escala) : "",
      diferencia: publicable ? numero(c.diferencia, r.escala) : "",
    };
  });
}

/** Filas de la tabla: las de un mapa por área; las demás por parte (o la pregunta sola), con sus agrupaciones al final. */
export function filasDelResultado(r: Resultado, pregunta: string): Fila[] {
  if (r.territorio) {
    const t = r.territorio;
    const escala: Resultado["escala"] = t.cifra?.tipo === "promedio" ? "media" : "proporcion";
    return t.areas.map((a) => {
      const publicable = a.valor !== null && (a.estado === "publicable" || a.estado === "base_insuficiente");
      return {
        pregunta,
        grupo: "",
        opcion: a.etiqueta ?? a.codigo,
        medida: medidaDe(escala),
        valor: publicable ? numero(a.valor, escala) : "",
        casos: publicable ? entero(a.n) : "",
        base: a.estado === "suprimida" ? "" : entero(a.base),
        estado: a.base_pequena ? "Base pequeña" : a.estado === "sin_casos" ? "Sin casos" : a.estado === "excluida" ? "Excluida" : a.estado ? ESTADO[a.estado] : "",
        total: "",
        diferencia: "",
      };
    });
  }
  const partes = r.partes.length ? r.partes : [{ clave: "", resultado: r, etiqueta: pregunta }];
  return partes.flatMap((p) => {
    const nombre = p.etiqueta ?? p.rotulo_base ?? pregunta;
    const pr = p.resultado;
    return [...filasDeCeldas(pr.celdas, pr, nombre), ...filasDeCeldas(pr.grupos, pr, nombre)];
  });
}

/** ¿El resultado tiene filas que bajar? La ficha técnica y un resultado vacío no. */
export function tieneDatos(r: Resultado | null | undefined): r is Resultado {
  if (!r || r.escala === "ficha") return false;
  if (r.territorio) return r.territorio.areas.length > 0;
  return r.celdas.length > 0 || r.partes.some((p) => p.resultado.celdas.length > 0);
}

const campo = (s: string) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

export function csvDelResultado(r: Resultado, e: EncabezadoDeDatos): string {
  const filas = filasDelResultado(r, e.titulo);
  const conGrupo = filas.some((f) => f.grupo);
  const conTotal = filas.some((f) => f.total || f.diferencia);
  const conEstado = filas.some((f) => f.estado);
  const columnas: [string, keyof Fila][] = [
    ["Pregunta", "pregunta"],
    ...(conGrupo ? ([["Grupo", "grupo"]] as [string, keyof Fila][]) : []),
    ["Opción", "opcion"],
    ["Medida", "medida"],
    ["Valor", "valor"],
    ...(filas.some((f) => f.casos) ? ([["Casos", "casos"]] as [string, keyof Fila][]) : []),
    ...(filas.some((f) => f.base) ? ([["Base", "base"]] as [string, keyof Fila][]) : []),
    ...(conTotal ? ([["Total del estudio", "total"], ["Diferencia", "diferencia"]] as [string, keyof Fila][]) : []),
    ...(conEstado ? ([["Estado", "estado"]] as [string, keyof Fila][]) : []),
  ];
  const lineas = [campo(e.titulo)];
  for (const l of e.pie) if (l.trim()) lineas.push(campo(l));
  lineas.push("", columnas.map(([t]) => campo(t)).join(","));
  for (const f of filas) lineas.push(columnas.map(([, k]) => campo(f[k])).join(","));
  return `﻿${lineas.join("\r\n")}\r\n`;
}

/** Nombre del archivo: el del título, como la imagen, con `.csv`. */
export function nombreDeLosDatos(titulo: string): string {
  const limpio = titulo
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .replace(/-$/, "");
  return `${limpio || "tablero"}.csv`;
}

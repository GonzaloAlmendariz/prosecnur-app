/**
 * Respuesta de `GET /api/dashboard/tablero/geo` (contrato E6, sección 12.2) y lo que
 * el editor y el visor necesitan de ella. Lo usa Datos > Territorio para mostrar qué
 * categorías tienen área y por qué las demás no; el visor lee la misma forma de
 * `recursos/geo.json` del paquete.
 *
 * Puro: sin React ni la app. Lo prueba `geo.test.ts`.
 */

import { NIVELES_TERRITORIO, type NivelTerritorio, type VariableDeFuente } from "./tipos";
import { normGeoDeZonas, type GeoDeZonas } from "./zonas";

export type AreaDelMapa = {
  ubigeo: string;
  /** Nombre del INEI (en mayúsculas en provincia y distrito). La pantalla prefiere el rótulo de la categoría. */
  nombre: string;
  /** Es el área de una categoría del estudio; si no, es contexto. */
  estudio: boolean;
  codigo: string | null;
  contorno: "limite" | "huella_urbana";
  /**
   * En un mapa por departamento con una provincia recortada (`dashboard_tablero_geo_recorte.R`): el departamento del
   * que salen la provincia y el resto (las dos áreas lo traen). Null en las demás.
   */
  parteDe?: string | null;
  centro: [number, number] | null;
  /** Cada anillo como `[lon, lat, lon, lat, ...]`. */
  anillos: number[][];
};

export type MotivoSinArea = "sin_ubigeo" | "sin_poligono" | "otro";

export type CategoriaSinArea = { codigo: string; etiqueta: string | null; ubigeo: string | null; motivo: MotivoSinArea };

/** Código de área que el motor propone para una opción por su nombre (`dashboard_tablero_geo_sugerencias.R`). */
export type CodigoSugerido = { codigo: string; ubigeo: string; nombre: string };

export type GeoDelTablero = {
  nivel: NivelTerritorio;
  procedencia: { fuente: string; licencia: string } | null;
  vista: [number, number, number, number] | null;
  areas: AreaDelMapa[];
  territorio: {
    variable: string;
    nivel: NivelTerritorio;
    emparejadas: { codigo: string; etiqueta: string | null; ubigeo: string }[];
    sin_area: CategoriaSinArea[];
    /** Propuestas por nombre para las opciones sin código; se usan solo si el analista las confirma. */
    sugeridas: CodigoSugerido[];
  } | null;
  avisos: { codigo: string; mensaje: string }[];
  /** Contornos de las zonas del territorio, con la zona de cada área. Ausente si no declara zonas. */
  zonas?: GeoDeZonas;
  /** Códigos de área propuestos por nombre para las opciones de las preguntas de las zonas que no tienen uno. */
  zonas_sugeridas?: (CodigoSugerido & { variable: string })[];
};

/** Dígitos del código de área (ubigeo del INEI) en cada nivel. */
export const DIGITOS_DEL_NIVEL: Readonly<Record<NivelTerritorio, number>> = { departamento: 2, provincia: 4, distrito: 6 };

export const NOMBRE_DEL_NIVEL: Readonly<Record<NivelTerritorio, string>> = {
  departamento: "Departamento",
  provincia: "Provincia",
  distrito: "Distrito",
};

/**
 * Cuántas opciones tiene una pregunta por departamento: el Perú tiene 24 departamentos y el Callao, y una lista suele
 * partir Lima en Metropolitana y provincias o sumar el extranjero.
 */
export const OPCIONES_DE_DEPARTAMENTO: readonly [number, number] = [24, 30];

/**
 * Nivel del mapa que se propone para una pregunta territorial por su número de opciones (prueba con un estudio real,
 * D8): de 24 a 30, departamento ("Lugar de nacimiento" con 27 opciones nacía en distrito); con otro número, distrito,
 * como antes (los distritos de una ciudad son 6 o 43). Es una propuesta: el analista la cambia en "Nivel del mapa".
 */
export function nivelPorOpciones(opciones: number): NivelTerritorio {
  return opciones >= OPCIONES_DE_DEPARTAMENTO[0] && opciones <= OPCIONES_DE_DEPARTAMENTO[1] ? "departamento" : "distrito";
}

/**
 * Nivel de partida al elegir la pregunta territorial: el que el motor reconoce en los nombres de sus opciones
 * (`territorial` de la fuente, `dashboard_tablero_fuente_territorial.R`: una lista de regiones es de departamentos,
 * tenga 11 o 25 opciones). Sin ese reconocimiento, por el número de opciones (`nivelPorOpciones`).
 */
export function nivelDePartida(v: Pick<VariableDeFuente, "opciones" | "territorial"> | null | undefined): NivelTerritorio {
  return v?.territorial?.nivel ?? nivelPorOpciones(v?.opciones.length ?? 0);
}

/** Ejemplo de código de área en cada nivel, para el campo vacío. */
export const EJEMPLO_DEL_NIVEL: Readonly<Record<NivelTerritorio, string>> = { departamento: "Ej. 15", provincia: "Ej. 1501", distrito: "Ej. 150101" };

/**
 * Propuestas que se usan sin pedirlas: el código de la opción ya es el ubigeo que su nombre propone (la opción "04
 * Arequipa" en una lista por departamento). Código y nombre coinciden, así que no hay nada que confirmar.
 */
export function sugeridasQueSonSuCodigo(sugeridas: readonly CodigoSugerido[]): CodigoSugerido[] {
  return sugeridas.filter((s) => s.codigo === s.ubigeo);
}

const comparable = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es").replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Nombre de un área en la fila de su opción: el rótulo de la opción si nombra la misma área (el INEI escribe
 * "APURIMAC" sin tilde y el instrumento "Apurímac"); si no, el nombre de la cartografía escrito como lugar.
 */
export function nombreDelArea(nombre: string, etiqueta: string | null | undefined): string {
  const e = etiqueta?.replace(/\s+/g, " ").trim();
  return e && comparable(e) === comparable(nombre) ? e : nombreDeLugar(nombre);
}

/** Palabras que en el nombre de un lugar van en minúscula, salvo al inicio ("San Juan de Lurigancho"). */
const MENORES_DEL_LUGAR = new Set(["de", "del", "la", "las", "los", "el", "y", "e"]);

/**
 * El nombre de un área como se escribe un lugar: la cartografía del INEI lo trae en mayúsculas ("LIMA", "SAN JUAN DE
 * LURIGANCHO") y la pantalla lo mostraba así (D8). Un nombre que ya trae minúsculas se deja como viene.
 */
export function nombreDeLugar(nombre: string): string {
  const t = nombre.replace(/\s+/g, " ").trim();
  if (!/\p{Lu}/u.test(t) || t !== t.toLocaleUpperCase("es")) return t;
  return t
    .toLocaleLowerCase("es")
    .split(" ")
    .map((p, i) => (i > 0 && MENORES_DEL_LUGAR.has(p) ? p : p.charAt(0).toLocaleUpperCase("es") + p.slice(1)))
    .join(" ");
}

/**
 * Dígitos más largos que admite un código de área en el nivel: por departamento, también el de una provincia (4), que
 * el mapa recorta de su departamento (Lima Metropolitana, 1501, aparte del resto de Lima, 15).
 */
export const DIGITOS_MAXIMOS_DEL_NIVEL: Readonly<Record<NivelTerritorio, number>> = { departamento: 4, provincia: 4, distrito: 6 };

/** ¿El texto es un código de área completo para el nivel? */
export function ubigeoValido(ubigeo: string, nivel: NivelTerritorio): boolean {
  if (nivel === "departamento") return /^[0-9]{2}([0-9]{2})?$/.test(ubigeo);
  return new RegExp(`^[0-9]{${DIGITOS_DEL_NIVEL[nivel]}}$`).test(ubigeo);
}

type Crudo = Record<string, unknown>;
const esObjeto = (x: unknown): x is Crudo => typeof x === "object" && x !== null && !Array.isArray(x);
const uno = (x: unknown): unknown => (Array.isArray(x) && x.length === 1 ? x[0] : x);
const texto = (x: unknown): string | null => {
  const v = uno(x);
  return typeof v === "string" && v.trim() ? v : null;
};
const numeros = (x: unknown): number[] => (Array.isArray(x) ? x.filter((n): n is number => typeof n === "number" && Number.isFinite(n)) : []);
const nivelDe = (x: unknown): NivelTerritorio | null => {
  const v = texto(x);
  return v !== null && (NIVELES_TERRITORIO as readonly string[]).includes(v) ? (v as NivelTerritorio) : null;
};
const lista = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

/**
 * Normaliza la respuesta de `/geo`. Lo que no trae la forma esperada se descarta: un
 * área sin ubigeo no se dibuja, una categoría sin código no se lista. Un nivel que no
 * se reconoce hace fallar la lectura, porque sin él no se sabe qué se está viendo.
 */
export function normalizarGeo(body: unknown): GeoDelTablero {
  const o = esObjeto(body) ? body : {};
  const nivel = nivelDe(o.nivel);
  if (!nivel) throw new Error("La respuesta del mapa no dice su nivel.");
  const procedencia = esObjeto(o.procedencia)
    ? { fuente: texto(o.procedencia.fuente) ?? "", licencia: texto(o.procedencia.licencia) ?? "" }
    : null;
  const v = numeros(o.vista);
  const areas = lista(o.areas).flatMap((a): AreaDelMapa[] => {
    if (!esObjeto(a)) return [];
    const ubigeo = texto(a.ubigeo);
    if (!ubigeo) return [];
    const c = numeros(a.centro);
    return [{
      ubigeo,
      nombre: texto(a.nombre) ?? ubigeo,
      estudio: uno(a.estudio) === true,
      codigo: texto(a.codigo),
      contorno: texto(a.contorno) === "huella_urbana" ? "huella_urbana" : "limite",
      parteDe: texto(a.parte_de),
      centro: c.length === 2 ? [c[0], c[1]] : null,
      anillos: lista(a.anillos).map(numeros).filter((r) => r.length >= 6),
    }];
  });
  let territorio: GeoDelTablero["territorio"] = null;
  if (esObjeto(o.territorio)) {
    const t = o.territorio;
    const variable = texto(t.variable);
    const nivelT = nivelDe(t.nivel);
    if (variable && nivelT) {
      territorio = {
        variable,
        nivel: nivelT,
        emparejadas: lista(t.emparejadas).flatMap((e) => {
          if (!esObjeto(e)) return [];
          const codigo = texto(e.codigo);
          const ubigeo = texto(e.ubigeo);
          return codigo && ubigeo ? [{ codigo, etiqueta: texto(e.etiqueta), ubigeo }] : [];
        }),
        sin_area: lista(t.sin_area).flatMap((e): CategoriaSinArea[] => {
          if (!esObjeto(e)) return [];
          const codigo = texto(e.codigo);
          if (!codigo) return [];
          const m = texto(e.motivo);
          return [{ codigo, etiqueta: texto(e.etiqueta), ubigeo: texto(e.ubigeo), motivo: m === "sin_ubigeo" || m === "sin_poligono" ? m : "otro" }];
        }),
        sugeridas: normalizarSugeridas(t.sugeridas),
      };
    }
  }
  const avisos = lista(o.avisos).flatMap((a) => {
    if (!esObjeto(a)) return [];
    const mensaje = texto(a.mensaje);
    return mensaje ? [{ codigo: texto(a.codigo) ?? "aviso", mensaje }] : [];
  });
  const zonas = normGeoDeZonas(o.zonas);
  const zonas_sugeridas = lista(o.zonas_sugeridas).flatMap((e) => {
    const variable = esObjeto(e) ? texto(e.variable) : null;
    return variable ? normalizarSugeridas([e]).map((s) => ({ ...s, variable })) : [];
  });
  return {
    nivel, procedencia, vista: v.length === 4 ? [v[0], v[1], v[2], v[3]] : null, areas, territorio, avisos,
    ...(zonas ? { zonas } : {}),
    ...(zonas_sugeridas.length ? { zonas_sugeridas } : {}),
  };
}

/**
 * Propuestas de código por nombre, de `territorio.sugeridas` de `/geo` o del detalle del 409 cuando ninguna opción
 * tiene código. Una propuesta sin código de opción o sin ubigeo no se lee.
 */
export function normalizarSugeridas(x: unknown): CodigoSugerido[] {
  return lista(x).flatMap((e) => {
    if (!esObjeto(e)) return [];
    const codigo = texto(e.codigo);
    const ubigeo = texto(e.ubigeo);
    return codigo && ubigeo ? [{ codigo, ubigeo, nombre: texto(e.nombre) ?? ubigeo }] : [];
  });
}

/** Las propuestas que se pueden usar: de opciones que no tienen código y con los dígitos del nivel. */
export function sugeridasPorUsar(
  sugeridas: readonly CodigoSugerido[],
  ambitos: readonly { codigo: string }[],
  nivel: NivelTerritorio,
): CodigoSugerido[] {
  const conCodigo = new Set(ambitos.map((a) => a.codigo));
  return sugeridas.filter((s) => !conCodigo.has(s.codigo) && ubigeoValido(s.ubigeo, nivel));
}

/** Cuántos nombres se listan en el aviso de opciones sin área antes de decir cuántas más. */
const NOMBRES_EN_EL_AVISO = 3;

/** "1 opción sin área: En el extranjero"; con muchas, las primeras y cuántas más. `null` si no falta ninguna. */
export function resumenDeOpcionesSinArea(nombres: readonly string[]): string | null {
  const n = nombres.length;
  if (!n) return null;
  const cabeza = `${n} ${n === 1 ? "opción" : "opciones"} sin área`;
  if (n === 1) return `${cabeza}: ${nombres[0]}`;
  if (n <= NOMBRES_EN_EL_AVISO + 1) return `${cabeza}: ${nombres.slice(0, -1).join(", ")} y ${nombres[n - 1]}`;
  return `${cabeza}: ${nombres.slice(0, NOMBRES_EN_EL_AVISO).join(", ")} y ${n - NOMBRES_EN_EL_AVISO} más`;
}

/** Por qué una categoría no tiene área, en llano. */
export function causaSinArea(motivo: MotivoSinArea): string {
  if (motivo === "sin_ubigeo") return "Falta el código de ubigeo de esta opción";
  if (motivo === "sin_poligono") return "El área no tiene contorno en la cartografía";
  return "Sin área";
}

/**
 * Encuadre del mapa: la caja de las áreas del estudio que tienen cifra (`ubigeos`), agrandada por un margen en
 * cada lado (fracción del lado mayor), para que esas áreas llenen el lienzo y quede aire para los rótulos. Las
 * áreas de contexto se ven alrededor hasta donde alcance. Sin esas áreas, la vista que publica el motor.
 */
export function vistaDelEstudio(geo: GeoDelTablero, ubigeos: ReadonlySet<string>, margen = 0.08): [number, number, number, number] | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const a of geo.areas) {
    if (!a.estudio || !ubigeos.has(a.ubigeo)) continue;
    for (const r of a.anillos) {
      for (let i = 0; i + 1 < r.length; i += 2) {
        x0 = Math.min(x0, r[i]);
        x1 = Math.max(x1, r[i]);
        y0 = Math.min(y0, r[i + 1]);
        y1 = Math.max(y1, r[i + 1]);
      }
    }
  }
  if (!Number.isFinite(x0)) return geo.vista;
  const m = Math.max(x1 - x0, y1 - y0) * margen;
  return [x0 - m, y0 - m, x1 + m, y1 + m];
}

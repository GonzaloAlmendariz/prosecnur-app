/**
 * Respuesta de `GET /api/dashboard/tablero/geo` (contrato E6, sección 12.2) y lo que
 * el editor y el visor necesitan de ella. Lo usa Datos > Territorio para mostrar qué
 * categorías tienen área y por qué las demás no; el visor lee la misma forma de
 * `recursos/geo.json` del paquete.
 *
 * Puro: sin React ni la app. Lo prueba `geo.test.ts`.
 */

import { NIVELES_TERRITORIO, type NivelTerritorio } from "./tipos";

export type AreaDelMapa = {
  ubigeo: string;
  /** Nombre del INEI (en mayúsculas en provincia y distrito). La pantalla prefiere el rótulo de la categoría. */
  nombre: string;
  /** Es el área de una categoría del estudio; si no, es contexto. */
  estudio: boolean;
  codigo: string | null;
  contorno: "limite" | "huella_urbana";
  centro: [number, number] | null;
  /** Cada anillo como `[lon, lat, lon, lat, ...]`. */
  anillos: number[][];
};

export type MotivoSinArea = "sin_ubigeo" | "sin_poligono" | "otro";

export type CategoriaSinArea = { codigo: string; etiqueta: string | null; ubigeo: string | null; motivo: MotivoSinArea };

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
  } | null;
  avisos: { codigo: string; mensaje: string }[];
};

/** Dígitos del código de área (ubigeo del INEI) en cada nivel. */
export const DIGITOS_DEL_NIVEL: Readonly<Record<NivelTerritorio, number>> = { departamento: 2, provincia: 4, distrito: 6 };

export const NOMBRE_DEL_NIVEL: Readonly<Record<NivelTerritorio, string>> = {
  departamento: "Departamento",
  provincia: "Provincia",
  distrito: "Distrito",
};

/** ¿El texto es un código de área completo para el nivel? */
export function ubigeoValido(ubigeo: string, nivel: NivelTerritorio): boolean {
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
      };
    }
  }
  const avisos = lista(o.avisos).flatMap((a) => {
    if (!esObjeto(a)) return [];
    const mensaje = texto(a.mensaje);
    return mensaje ? [{ codigo: texto(a.codigo) ?? "aviso", mensaje }] : [];
  });
  return { nivel, procedencia, vista: v.length === 4 ? [v[0], v[1], v[2], v[3]] : null, areas, territorio, avisos };
}

/** Por qué una categoría no tiene área, en llano. */
export function causaSinArea(motivo: MotivoSinArea): string {
  if (motivo === "sin_ubigeo") return "Sin área: falta su código";
  if (motivo === "sin_poligono") return "El área no tiene contorno en la cartografía";
  return "Sin área";
}

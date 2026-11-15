import type { CeldaCuota } from "../../../../../api/cuotasDimensiones";
import type {
  CifraDeCelda,
  CuotasDeclaradas,
  EstadoDeCentro,
  EstadoDeFicha,
  PerfilFaltante,
  UnidadDeAvance,
} from "../../../../../api/monitoreoTerritorialCuotas";
import { rotuloCelda } from "../../../../hojasRuta/mapa/cuotas/modeloDimensiones";
import { idDeCelda } from "../../../../hojasRuta/mapa/cuotas/vistaCuotas";
import { fmt } from "../rotulos";

/**
 * Avance › Faltante con dimensiones de cuota declaradas (ADR 0147), sin red. Las celdas se cruzan por su código
 * (`idDeCelda`, el mismo de Hojas de ruta) y se rotulan con el catálogo. Una cifra `null` es una dimensión sin
 * variable en la base: se dice "sin variable" y nunca se suma como 0.
 */

export const SIN_VARIABLE = "sin variable";

/** Una cifra o "sin variable". */
export const cifraOSinVariable = (n: number | null): string => (n == null ? SIN_VARIABLE : fmt(n));

/** Conteo concordado: "1 encuesta", "3 encuestas". */
export const conteo = (n: number, una: string, varias: string): string => `${fmt(n)} ${n === 1 ? una : varias}`;

export type ColumnaDeCelda = { id: string; rotulo: string; celda: CeldaCuota };

/** Las celdas de todas las unidades en el orden en que llegan, cruzadas por código. */
export function columnasDeAvance(modelo: Pick<CuotasDeclaradas, "unidades" | "dimensiones">): ColumnaDeCelda[] {
  const vistas = new Map<string, ColumnaDeCelda>();
  for (const u of modelo.unidades) {
    for (const c of u.celdas) {
      const id = idDeCelda(c.celda);
      if (!vistas.has(id)) vistas.set(id, { id, rotulo: c.rotulo || rotuloCelda(c.celda, modelo.dimensiones), celda: c.celda });
    }
  }
  return [...vistas.values()];
}

/** La cifra de una celda en la unidad; `null` si la celda no rige allí. */
export const celdaEn = (u: UnidadDeAvance, id: string): CifraDeCelda | null => u.celdas.find((c) => idDeCelda(c.celda) === id) ?? null;

/** Una suma que se vuelve `null` si algún sumando lo es (una celda sin variable no se completa con 0). */
export function sumaONula(xs: readonly (number | null)[]): number | null {
  let s = 0;
  for (const x of xs) {
    if (x == null) return null;
    s += x;
  }
  return s;
}

/** El total de una columna: efectivas (o `null` si alguna unidad no tiene la variable) y la meta exigida. */
export function totalDeColumna(modelo: Pick<CuotasDeclaradas, "unidades">, id: string): { meta: number; efectivas: number | null; referencial: boolean } {
  const celdas = modelo.unidades.map((u) => celdaEn(u, id)).filter((c): c is CifraDeCelda => c != null);
  const referencial = celdas.length > 0 && celdas.every((c) => c.caracter === "referencial");
  return {
    meta: celdas.reduce((s, c) => s + (c.caracter === "referencial" ? c.referencia ?? 0 : c.meta), 0),
    efectivas: sumaONula(celdas.map((c) => c.efectivas)),
    referencial,
  };
}

export type PerfilAtrasado = PerfilFaltante & { unidad: string; ambito: string | null };

/** El perfil más atrasado del estudio: el de mayor falta entre los de cada unidad (y sus ámbitos, si los tiene). */
export function perfilMasAtrasado(modelo: Pick<CuotasDeclaradas, "unidades">): PerfilAtrasado | null {
  const candidatos: PerfilAtrasado[] = [];
  for (const u of modelo.unidades) {
    if (u.ambitos.length) {
      for (const a of u.ambitos) if (a.perfilMasAtrasado) candidatos.push({ ...a.perfilMasAtrasado, unidad: u.nombre, ambito: a.nombre });
    } else if (u.perfilMasAtrasado) {
      candidatos.push({ ...u.perfilMasAtrasado, unidad: u.nombre, ambito: null });
    }
  }
  if (!candidatos.length) return null;
  const avance = (p: PerfilFaltante) => (p.meta > 0 && p.efectivas != null ? p.efectivas / p.meta : 1);
  return [...candidatos].sort((a, b) => b.falta - a.falta || avance(a) - avance(b))[0];
}

/** Cuántas celdas exigidas no tienen variable (su avance no se puede medir). */
export const celdasSinVariable = (modelo: Pick<CuotasDeclaradas, "unidades">): number =>
  modelo.unidades.reduce((s, u) => s + u.exigidas.filter((c) => c.estado === "sin_variable").length, 0);

export type FilaSinCelda = { clave: string; etiqueta: string; n: number; conEtiqueta: number; valores: { valor: string; n: number }[] };

/** Las encuestas sin celda por dimensión, con sus valores más frecuentes y cuántas traen etiquetas. */
export function sinCeldaPorDimension(modelo: Pick<CuotasDeclaradas, "unidades" | "dimensiones">): FilaSinCelda[] {
  const porClave = new Map<string, FilaSinCelda>();
  for (const u of modelo.unidades) {
    for (const d of u.sinCeldaPorDimension) {
      const fila = porClave.get(d.clave) ?? {
        clave: d.clave,
        etiqueta: modelo.dimensiones.find((x) => x.clave === d.clave)?.etiqueta || d.clave,
        n: 0,
        conEtiqueta: 0,
        valores: [],
      };
      fila.n += d.n;
      fila.conEtiqueta += d.conEtiqueta;
      for (const v of d.valores) {
        const previo = fila.valores.find((x) => x.valor === v.valor);
        if (previo) previo.n += v.n;
        else fila.valores.push({ ...v });
      }
      porClave.set(d.clave, fila);
    }
  }
  return [...porClave.values()]
    .filter((f) => f.n > 0)
    .map((f) => ({ ...f, valores: [...f.valores].sort((a, b) => b.n - a.n).slice(0, 4) }))
    .sort((a, b) => b.n - a.n);
}

/** La causa de que una dimensión deje encuestas sin celda, en llano. */
export function causaSinCelda(f: FilaSinCelda): string {
  if (f.conEtiqueta >= f.n) return "La base trae etiquetas en lugar de códigos: expórtala con los valores.";
  const valores = f.valores.map((v) => `"${v.valor}" (${fmt(v.n)})`).join(", ");
  const base = `El valor no es un nivel declarado${valores ? `: ${valores}` : ""}.`;
  return f.conEtiqueta > 0 ? `${base} Además, ${conteo(f.conEtiqueta, "encuesta trae", "encuestas traen")} etiquetas en lugar de códigos.` : base;
}

export const ROTULO_DE_FICHA: Record<EstadoDeFicha, string> = {
  completa: "Completa",
  en_curso: "En curso",
  sin_iniciar: "Sin iniciar",
  sin_variable: "Sin variable",
};

export const TONO_DE_FICHA: Record<EstadoDeFicha, "success" | "warn" | "neutral"> = {
  completa: "success",
  en_curso: "warn",
  sin_iniciar: "neutral",
  sin_variable: "neutral",
};

export const ROTULO_DE_CENTRO: Record<EstadoDeCentro, string> = {
  excede: "Excede el tope",
  en_tope: "En el tope",
  disponible: "Con cupo",
  sin_variable: "Sin variable",
};

/** "6 de 8": lo que cuenta de la ficha sobre su meta; el excedente no suma. */
export const avanceDeFicha = (f: { avance: number | null; meta: number }): string => (f.avance == null ? SIN_VARIABLE : `${fmt(f.avance)} de ${fmt(f.meta)}`);

/** El rótulo de un estrato o de una celda parcial desde el catálogo. */
export const rotuloDeEstrato = (estrato: CeldaCuota, modelo: Pick<CuotasDeclaradas, "dimensiones">): string =>
  Object.keys(estrato).length ? rotuloCelda(estrato, modelo.dimensiones) : "";

/** El nombre de la zona, sede o ámbito de una ficha (el envío trae su identificador). */
export function destinoDeFicha(zonaOArea: string, modelo: Pick<CuotasDeclaradas, "unidades">): string {
  for (const u of modelo.unidades) {
    if (u.id === zonaOArea || (u.tipo === "zona" && u.zonas.includes(zonaOArea))) return u.nombre;
    const a = u.ambitos.find((x) => x.id === zonaOArea);
    if (a) return a.nombre;
  }
  return zonaOArea;
}

/** El filtro de edad en una frase: "de 18 a 25 años". */
export function rangoDelFiltro(f: { min: number | null; max: number | null } | null): string {
  if (!f || (f.min == null && f.max == null)) return "";
  if (f.min != null && f.max != null) return `de ${fmt(f.min)} a ${fmt(f.max)} años`;
  return f.min != null ? `desde ${fmt(f.min)} años` : `hasta ${fmt(f.max)} años`;
}

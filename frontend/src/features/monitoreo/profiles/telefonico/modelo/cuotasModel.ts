/**
 * Modelo › Cuotas y calendario del telefónico: metas por categoría frente al
 * reparto proporcional al universo, y la validación de lo declarado.
 *
 * Modelo puro sobre las filas que ya arma el editor de cuotas
 * (`buildAcreditacionPhoneQuotaEditorRows`): categoría, universo, meta y
 * efectivas. No propone metas: compara las que hay con el reparto que daría
 * el universo, que es la pregunta que el equipo se hace al revisarlas.
 */

import { formatoConteo } from "../../../../../lib/formatoNumero";
import { enumerar } from "../../../../../lib/enumerar";
import type { CaracterDeCuota } from "../../../core/caracterDeCuota";

/**
 * `caracter` (ADR 0126): una referencial no entra a la suma de metas ni al
 * reparto proporcional; su número es una referencia. Sin él, cuenta como meta.
 */
export type FilaDeMeta = { value: string; universe: number; meta: number | null; effective: number; caracter?: CaracterDeCuota };

const esReferencial = (fila: FilaDeMeta) => fila.caracter === "referencial";

export type MetaConProporcion = FilaDeMeta & {
  /** Meta sobre el universo de la categoría, de 0 a 1; null sin universo o sin meta. */
  sobreUniverso: number | null;
  /** Lo que tocaría con un reparto proporcional al universo de la suma de metas. */
  proporcional: number | null;
  /** Meta menos el reparto proporcional, redondeado; positivo lleva más. */
  desvio: number | null;
  /**
   * Parte del universo de la variable, de 0 a 1 (Gonzalo, 3/11: «cuando es
   * referencial debe estar el porcentaje del universo para poder
   * referenciarlo»). Es contra lo que Avance compara a una referencial.
   */
  pesoEnUniverso: number | null;
};

export function metasConProporcion(filas: readonly FilaDeMeta[]): MetaConProporcion[] {
  const universoTotal = filas.reduce((suma, fila) => suma + Math.max(0, fila.universe), 0);
  const deMeta = filas.filter((fila) => !esReferencial(fila));
  const universo = deMeta.reduce((suma, fila) => suma + fila.universe, 0);
  const metas = deMeta.reduce((suma, fila) => suma + (fila.meta ?? 0), 0);
  return filas.map((fila) => {
    const proporcional = !esReferencial(fila) && universo > 0 && metas > 0 ? (fila.universe / universo) * metas : null;
    return {
      ...fila,
      sobreUniverso: fila.meta != null && fila.universe > 0 ? fila.meta / fila.universe : null,
      proporcional,
      desvio: proporcional != null && fila.meta != null ? Math.round(fila.meta - proporcional) : null,
      pesoEnUniverso: universoTotal > 0 ? Math.max(0, fila.universe) / universoTotal : null,
    };
  });
}

export type Validacion = { tono: "ok" | "aviso"; texto: string };

const fmt = (n: number) => formatoConteo(n);

/** Desvío desde el que se dice que una categoría se aparta del reparto. */
export const DESVIO_QUE_SE_SENALA = 5;

export function validarMetas({
  filas: todas,
  variable,
  objetivoTotal,
}: {
  filas: readonly MetaConProporcion[];
  variable: string;
  objetivoTotal: number | null;
}): Validacion[] {
  let filas = todas;
  const out: Validacion[] = [];
  if (!filas.length) return [{ tono: "aviso", texto: `${variable} no tiene categorías en la hoja ni metas declaradas.` }];
  const referenciales = filas.filter(esReferencial);
  if (referenciales.length) {
    out.push({ tono: "ok", texto: `${referenciales.map((fila) => fila.value).join(", ")} ${referenciales.length === 1 ? "es referencial: se describe" : "son referenciales: se describen"} en Avance y no suma a la meta.` });
    filas = filas.filter((fila) => !esReferencial(fila));
    if (!filas.length) return out;
  }
  const suma = filas.reduce((total, fila) => total + (fila.meta ?? 0), 0);
  const conMeta = filas.filter((fila) => fila.meta != null && fila.meta > 0);
  const cuantas = filas.length === 1 ? "La meta suma" : `Las ${fmt(filas.length)} metas suman`;
  if (objetivoTotal != null && objetivoTotal > 0) {
    out.push(suma === objetivoTotal
      ? { tono: "ok", texto: `${cuantas} ${fmt(suma)}, igual que el objetivo total declarado.` }
      : { tono: "aviso", texto: `${cuantas} ${fmt(suma)} y el objetivo total declarado es ${fmt(objetivoTotal)}.` });
  } else if (suma > 0) {
    out.push({ tono: "aviso", texto: `${cuantas} ${fmt(suma)}; el proyecto no declara objetivo total.` });
  }
  const sinMeta = filas.filter((fila) => fila.meta == null || fila.meta <= 0);
  if (sinMeta.length) {
    out.push({ tono: "aviso", texto: `${sinMeta.length === 1 ? "1 categoría" : `${fmt(sinMeta.length)} categorías`} sin meta: ${sinMeta.map((fila) => fila.value).join(", ")}.` });
  }
  const sinBase = conMeta.filter((fila) => fila.universe <= 0);
  if (sinBase.length) {
    out.push({ tono: "aviso", texto: `${sinBase.map((fila) => fila.value).join(", ")} ${sinBase.length === 1 ? "tiene" : "tienen"} meta y no ${sinBase.length === 1 ? "aparece" : "aparecen"} en la hoja.` });
  } else if (conMeta.length) {
    out.push({ tono: "ok", texto: `Las categorías con meta existen en la hoja de ${variable.toLocaleLowerCase("es")}.` });
  }
  const conDesvio = filas.filter((fila) => fila.desvio != null);
  // Los empates en el extremo se nombran todos ("Centro y Oriente 9 menos cada una"): nombrar uno solo
  // hacía creer que el otro seguía el reparto (Sesión 4, ejercicio 2).
  const maximo = Math.max(...conDesvio.map((fila) => fila.desvio ?? 0));
  const minimo = Math.min(...conDesvio.map((fila) => fila.desvio ?? 0));
  const deMas = conDesvio.filter((fila) => fila.desvio === maximo).map((fila) => fila.value);
  const deMenos = conDesvio.filter((fila) => fila.desvio === minimo).map((fila) => fila.value);
  const cadaUna = (n: number) => (n > 1 ? " cada una" : "");
  const partes = [
    conDesvio.length && maximo >= DESVIO_QUE_SE_SENALA
      ? `${enumerar(deMas)} ${deMas.length > 1 ? "llevan" : "lleva"} ${fmt(maximo)} más${cadaUna(deMas.length)}`
      : "",
    conDesvio.length && minimo <= -DESVIO_QUE_SE_SENALA ? `${enumerar(deMenos)} ${fmt(Math.abs(minimo))} menos${cadaUna(deMenos.length)}` : "",
  ].filter(Boolean);
  if (partes.length) {
    // Con un empate la frase ya lleva una "y" adentro: las dos partes van entre comas para que se lean.
    const conEmpate = partes.length > 1 && (deMas.length > 1 || deMenos.length > 1);
    const frase = conEmpate ? `${partes.join(", y ")},` : partes.join(" y ");
    out.push({ tono: "aviso", texto: `${frase} que un reparto proporcional al universo.` });
  } else if (conDesvio.length > 1) {
    out.push({ tono: "ok", texto: "Las metas siguen el reparto proporcional al universo." });
  }
  return out;
}

/**
 * Lo que se valida con meta única (`metaUnica.ts`): que haya objetivo total y
 * que el listado alcance para cubrirlo. Sin universo publicado no se compara.
 */
export function validarMetaUnica({ objetivoTotal, universo }: { objetivoTotal: number | null; universo: number | null }): Validacion[] {
  if (objetivoTotal == null || objetivoTotal <= 0) return [{ tono: "aviso", texto: "Falta el objetivo total." }];
  if (universo == null) return [{ tono: "ok", texto: `Objetivo total de ${fmt(objetivoTotal)}, sin reparto por categorías.` }];
  return [universo >= objetivoTotal
    ? { tono: "ok", texto: `El listado de ${fmt(universo)} ${universo === 1 ? "caso" : "casos"} cubre el objetivo total de ${fmt(objetivoTotal)}.` }
    : { tono: "aviso", texto: `El objetivo total de ${fmt(objetivoTotal)} supera el listado de ${fmt(universo)} ${universo === 1 ? "caso" : "casos"}.` }];
}

/**
 * El objetivo total que deja el texto del campo: vacío es «sin objetivo»
 * (`null`); un número no negativo se redondea; lo demás no es un objetivo y
 * también deja `null`. El campo es de texto (`inputMode="numeric"`), sin las
 * flechitas del `type=number`.
 */
export function objetivoDesdeTexto(texto: string): number | null {
  const limpio = texto.replace(/[\s,]/g, "").trim();
  if (!limpio) return null;
  const numero = Number(limpio);
  return Number.isFinite(numero) && numero >= 0 ? Math.round(numero) : null;
}

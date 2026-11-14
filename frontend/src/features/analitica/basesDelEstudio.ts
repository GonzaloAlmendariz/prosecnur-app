// Las bases del estudio con el nombre que ve el usuario, para los paneles de
// Analítica que antes decían el identificador (`default`, `rpt_hhmnames`): el
// universo de análisis y el origen del peso en Ponderación (H21 y H22 de la
// segunda pasada). El nombre es el mismo de Carga (`etiquetaDeBase`): alias o
// título de la encuesta y, sin ellos, "Base única" o el grupo repetido.
// Todo sale de `GET /api/estudio`; aquí no se inventa ningún nombre ni cifra.

import { useEffect, useState } from "react";

import { apiEstudioGet, type EstudioBase } from "../../api/estudio";
import { formatoConteo } from "../../lib/formatoNumero";
import { etiquetaDeBase } from "../carga/pestanas/bases/basesModel";
import { esGrupoRepetido } from "../procesamiento/estado/basesDelEstudioModel";

export type BasesDelEstudio = Readonly<Record<string, EstudioBase>>;

/** El nombre de la base para el usuario; sin su ficha, el que Carga daría con el identificador solo. */
export function nombreDeBase(bases: BasesDelEstudio | null, nombre: string): string {
  const base = bases?.[nombre];
  return etiquetaDeBase(base ?? { nombre, source_alias: null, source_title: null, repeat_group: null });
}

/** "Grupo repetido de Base única": lo que es una base hija; nada para una base. */
export function procedenciaDeBase(bases: BasesDelEstudio | null, nombre: string): string | null {
  const base = bases?.[nombre];
  if (!base || !esGrupoRepetido(base)) return null;
  const madre = base.parent_base?.trim();
  return madre ? `Grupo repetido de ${nombreDeBase(bases, madre)}` : "Grupo repetido";
}

/**
 * Cuántos cuentan sin condiciones: todas las filas de la base. Una base cuenta
 * casos; un grupo repetido cuenta filas (una por miembro o repetición), no casos.
 * Sin el conteo de la base no se afirma ninguna cifra.
 */
export function cuentanTodos(bases: BasesDelEstudio | null, nombre: string): string {
  const base = bases?.[nombre];
  const filas = base?.n_filas;
  const repetido = base ? esGrupoRepetido(base) : false;
  if (typeof filas !== "number" || !Number.isFinite(filas)) {
    return repetido ? "Cuentan todas sus filas" : "Cuentan todos los casos";
  }
  if (filas === 1) return repetido ? "Cuenta su única fila" : "Cuenta su único caso";
  return repetido ? `Cuentan sus ${formatoConteo(filas)} filas` : `Cuentan sus ${formatoConteo(filas)} casos`;
}

/** Las bases del estudio, leídas al montar y cada vez que cambia `clave`. `null` mientras no llegan o si fallan. */
export function useBasesDelEstudio(clave: string, activo = true): BasesDelEstudio | null {
  const [bases, setBases] = useState<BasesDelEstudio | null>(null);
  useEffect(() => {
    if (!activo) return;
    let vigente = true;
    apiEstudioGet()
      .then((estudio) => { if (vigente) setBases(estudio.bases ?? {}); })
      // Sin la ficha de las bases el nombre cae al de Carga con el identificador solo.
      .catch(() => { if (vigente) setBases(null); });
    return () => { vigente = false; };
  }, [clave, activo]);
  return bases;
}

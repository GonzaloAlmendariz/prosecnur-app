// Las bases del estudio con el nombre que ve el usuario, para los paneles de
// Analítica que antes decían el identificador (`default`, `rpt_hhmnames`): el
// universo de análisis y el origen del peso en Ponderación (H21 y H22 de la
// segunda pasada). El nombre es el mismo de Carga (`etiquetaDeBase`): alias o
// título de la encuesta y, sin ellos, "Base única" o el grupo repetido. Con
// varias bases la principal no es "Base única" y un grupo repetido se nombra
// por la etiqueta de su `begin_repeat` en el formulario de la base madre (H11
// de la oleada 5). Todo sale de `GET /api/estudio` y de la estructura del
// formulario; aquí no se inventa ningún nombre ni cifra.

import { useEffect, useState } from "react";

import { apiEstudioGet, type EstudioBase } from "../../api/estudio";
import { apiInstrumentoEstructura, type Seccion } from "../../api/xlsformEditor";
import { formatoConteo } from "../../lib/formatoNumero";
import { etiquetaDeBase } from "../carga/pestanas/bases/basesModel";
import { esGrupoRepetido } from "../procesamiento/estado/basesDelEstudioModel";

export type BasesDelEstudio = Readonly<Record<string, EstudioBase>>;

/** Etiqueta de cada grupo repetido del formulario, por el nombre de su `begin_repeat`. */
export type EtiquetasDeGrupos = Readonly<Record<string, string>>;

/** Lo que sabe el panel: las bases y, si llegaron, las etiquetas de sus grupos repetidos. */
export type FichasDelEstudio = { bases: BasesDelEstudio; grupos: EtiquetasDeGrupos };

/** Las etiquetas de los grupos repetidos de una estructura; una etiqueta igual al identificador no cuenta. */
export function etiquetasDeGrupos(secciones: readonly Pick<Seccion, "name" | "label" | "is_repeat">[]): EtiquetasDeGrupos {
  const etiquetas: Record<string, string> = {};
  for (const s of secciones) {
    const nombre = String(s.name ?? "").trim();
    const etiqueta = String(s.label ?? "").trim();
    if (s.is_repeat && nombre && etiqueta && etiqueta !== nombre) etiquetas[nombre] = etiqueta;
  }
  return etiquetas;
}

/** El nombre de la base para el usuario; sin su ficha, el que Carga daría con el identificador solo. */
export function nombreDeBase(fichas: FichasDelEstudio | null, nombre: string): string {
  const bases = fichas?.bases ?? null;
  const base = bases?.[nombre];
  const grupo = base?.repeat_group?.trim();
  return etiquetaDeBase(base ?? { nombre, source_alias: null, source_title: null, repeat_group: null }, {
    variasBases: Object.keys(bases ?? {}).length > 1,
    etiquetaDeGrupo: grupo ? fichas?.grupos[grupo] ?? null : null,
  });
}

/** "Grupo repetido de Base única": lo que es una base hija; nada para una base. */
export function procedenciaDeBase(fichas: FichasDelEstudio | null, nombre: string): string | null {
  const base = fichas?.bases[nombre];
  if (!base || !esGrupoRepetido(base)) return null;
  const madre = base.parent_base?.trim();
  return madre ? `Grupo repetido de ${nombreDeBase(fichas, madre)}` : "Grupo repetido";
}

/**
 * Cuántos cuentan sin condiciones: todas las filas de la base. Una base cuenta
 * casos; un grupo repetido cuenta filas (una por miembro o repetición), no casos.
 * Sin el conteo de la base no se afirma ninguna cifra.
 */
export function cuentanTodos(fichas: FichasDelEstudio | null, nombre: string): string {
  const base = fichas?.bases[nombre];
  const filas = base?.n_filas;
  const repetido = base ? esGrupoRepetido(base) : false;
  if (typeof filas !== "number" || !Number.isFinite(filas)) {
    return repetido ? "Cuentan todas sus filas" : "Cuentan todos los casos";
  }
  if (filas === 1) return repetido ? "Cuenta su única fila" : "Cuenta su único caso";
  return repetido ? `Cuentan sus ${formatoConteo(filas)} filas` : `Cuentan sus ${formatoConteo(filas)} casos`;
}

/** Las bases madre de algún grupo repetido: su formulario trae el `begin_repeat` con su etiqueta. */
export function madresDeGrupos(bases: BasesDelEstudio): string[] {
  const madres = Object.values(bases)
    .filter((b) => esGrupoRepetido(b))
    .map((b) => b.parent_base?.trim() ?? "")
    .filter((m) => m && bases[m]);
  return [...new Set(madres)];
}

/**
 * Las bases del estudio, leídas al montar y cada vez que cambia `clave`, con las
 * etiquetas de sus grupos repetidos. `null` mientras se leen; si la lectura
 * falla, fichas vacías: los nombres caen a los de Carga con el identificador solo
 * y quien espera la lectura (readiness del panel) no queda colgado.
 */
export function useBasesDelEstudio(clave: string, activo = true): FichasDelEstudio | null {
  const [fichas, setFichas] = useState<FichasDelEstudio | null>(null);
  useEffect(() => {
    if (!activo) return;
    let vigente = true;
    setFichas(null);
    apiEstudioGet()
      .then(async (estudio) => {
        const bases: BasesDelEstudio = estudio.bases ?? {};
        // Sin la estructura del formulario el grupo queda con el nombre de Carga.
        const estructuras = await Promise.all(
          madresDeGrupos(bases).map((m) => apiInstrumentoEstructura(m).catch(() => null)),
        );
        const grupos = Object.assign({}, ...estructuras.map((e) => etiquetasDeGrupos(e?.secciones ?? []))) as EtiquetasDeGrupos;
        if (vigente) setFichas({ bases, grupos });
      })
      .catch(() => { if (vigente) setFichas({ bases: {}, grupos: {} }); });
    return () => { vigente = false; };
  }, [clave, activo]);
  return fichas;
}

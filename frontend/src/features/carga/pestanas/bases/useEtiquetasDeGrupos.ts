// Etiquetas de los grupos repetidos del estudio, leídas de la estructura del
// formulario de cada base madre (la que trae el `begin_repeat`). Las mismas que
// usa Analítica (`madresDeGrupos`, `etiquetasDeGrupos`), para que Carga nombre
// igual a un grupo repetido. Sin la estructura, el grupo queda con el nombre de
// Carga; aquí no se inventa ninguna etiqueta.

import { useEffect, useState } from "react";

import type { EstudioPayload } from "../../../../api/estudio";
import { apiInstrumentoEstructura } from "../../../../api/xlsformEditor";
import { etiquetasDeGrupos, madresDeGrupos, type EtiquetasDeGrupos } from "../../../analitica/basesDelEstudio";

const SIN_GRUPOS: EtiquetasDeGrupos = {};

/**
 * Las etiquetas y si todavía se leen (X11, 1): mientras la estructura de una
 * madre está en vuelo, el grupo se nombra con el identificador, así que la
 * readiness de Bases espera a `leyendo === false`. Una lectura que falla
 * también termina (el grupo queda con el nombre de Carga).
 */
export function useEtiquetasDeGrupos(estudio: Pick<EstudioPayload, "bases"> | null): { grupos: EtiquetasDeGrupos; leyendo: boolean } {
  const bases = estudio?.bases ?? null;
  const madres = bases ? madresDeGrupos(bases) : [];
  const clave = madres.join("|");
  const [grupos, setGrupos] = useState<EtiquetasDeGrupos>(SIN_GRUPOS);
  const [leidaPara, setLeidaPara] = useState<string | null>(null);
  useEffect(() => {
    if (!clave) {
      setGrupos(SIN_GRUPOS);
      return;
    }
    let vigente = true;
    Promise.all(clave.split("|").map((m) => apiInstrumentoEstructura(m).catch(() => null)))
      .then((estructuras) => {
        const leidas = Object.assign({}, ...estructuras.map((e) => etiquetasDeGrupos(e?.secciones ?? []))) as EtiquetasDeGrupos;
        if (vigente) {
          setGrupos(leidas);
          setLeidaPara(clave);
        }
      });
    return () => { vigente = false; };
  }, [clave]);
  return { grupos, leyendo: clave !== "" && leidaPara !== clave };
}

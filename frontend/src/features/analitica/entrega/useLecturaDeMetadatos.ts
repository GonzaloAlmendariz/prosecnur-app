// Una sola lectura de `/api/analitica/bases/metadata` para Base final: la nota
// del SAV (qué escritor hay) y la lectura de cada variable salen de ella.

import { useEffect, useState } from "react";

import { apiAnaliticaBasesMetadata } from "../../../api/analitica";
import type { LecturaDeMetadatos } from "./modeloDeBaseFinal";

export function useLecturaDeMetadatos(): LecturaDeMetadatos {
  const [lectura, setLectura] = useState<LecturaDeMetadatos>({ estado: "leyendo" });
  useEffect(() => {
    let vivo = true;
    apiAnaliticaBasesMetadata()
      .then((r) => { if (vivo) setLectura({ estado: "listo", variables: r.variables ?? [], writer: r.sav_writer ?? null }); })
      .catch((e: unknown) => { if (vivo) setLectura({ estado: "error", detalle: e instanceof Error ? e.message : String(e) }); });
    return () => { vivo = false; };
  }, []);
  return lectura;
}

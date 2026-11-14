// La lista de preguntas de la base con el estado de su lectura. Una lista
// vacía mientras se lee, o porque la lectura falló, no es una base sin esas
// preguntas (V-07): quien la usa decide qué decir en cada estado.
import { useEffect, useState } from "react";
import { pedirInventario } from "../inventarioDeBase";
import type { InventarioDePreguntas } from "../reglas/campos/BuscadorDePregunta";
import type { ExploradorVariable } from "../types";

export type InventarioDeBase = {
  variables: ExploradorVariable[];
  lectura: InventarioDePreguntas;
};

export function useInventarioDeBase(baseNombre: string | null | undefined): InventarioDeBase {
  const [estado, setEstado] = useState<InventarioDeBase>({ variables: [], lectura: "leyendo" });
  useEffect(() => {
    let vivo = true;
    setEstado({ variables: [], lectura: "leyendo" });
    pedirInventario(baseNombre)
      .then((inv) => {
        if (vivo) setEstado({ variables: inv.secciones.flatMap((s) => s.variables), lectura: "lista" });
      })
      .catch(() => {
        if (vivo) setEstado({ variables: [], lectura: "error" });
      });
    return () => {
      vivo = false;
    };
  }, [baseNombre]);
  return estado;
}

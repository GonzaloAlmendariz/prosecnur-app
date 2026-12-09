// Cabecera de Carga › Bases: la misma cabecera de pestaña que Revisión, Variables
// y el resto de Procesamiento (CabeceraDeMesaDeCarga sobre el kit), con las
// cifras como número sobre su rótulo y "Agregar base" al extremo derecho.
// F1 (2026-12-09): antes era un TabHeading propio con título de 16 px y su
// propia tira de cifras; ahora mide y se escribe como las demás pestañas.
//
// Sin palabra de estado junto al título: decía si todas las bases tienen
// formulario y respuestas, lo que ya dicen el riel y el estado de cada fila.
// Lo que el prototipo dibuja y el motor no publica queda fuera: "bases con
// decisiones pendientes" no existe como dato por base.

import type { ReactNode } from "react";
import type { CifraDePestana } from "../../../../components/procesamiento/CifrasDePestana";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { CabeceraDeMesaDeCarga } from "../revision/CabeceraDeMesaDeCarga";
import type { CifrasDeLaColeccion } from "./basesModel";

export type CifraDeBases = CifraDePestana;

const plural = (n: number, uno: string, varios: string) => (n === 1 ? uno : varios);

/** Las cifras de la cabecera, en el orden del prototipo. */
export function cifrasDeCabecera(cifras: CifrasDeLaColeccion, varias: boolean): CifraDeBases[] {
  const lista: CifraDeBases[] = [
    { clave: "bases", valor: formatoConteo(cifras.nBases), rotulo: plural(cifras.nBases, "base", "bases") },
  ];
  if (cifras.respuestas !== null) {
    lista.push({ clave: "respuestas", valor: formatoConteo(cifras.respuestas), rotulo: plural(cifras.respuestas, "respuesta", "respuestas") });
  }
  // Con una base, la tercera cifra son sus fuentes (prototipo "carga-bases-una").
  if (!varias && cifras.nFuentes > 0) {
    lista.push({ clave: "fuentes", valor: formatoConteo(cifras.nFuentes), rotulo: plural(cifras.nFuentes, "fuente", "fuentes") });
  }
  // Las hijas de grupo repetido no cuentan como base; se cuentan aparte, como en Estado del estudio.
  if (cifras.nGruposRepetidos > 0) {
    lista.push({
      clave: "grupos-repetidos",
      valor: formatoConteo(cifras.nGruposRepetidos),
      rotulo: plural(cifras.nGruposRepetidos, "grupo repetido", "grupos repetidos"),
    });
  }
  return lista;
}

export function CabeceraDeBases({
  cifras,
  varias,
  accion,
}: {
  cifras: CifrasDeLaColeccion;
  varias: boolean;
  /** "Agregar base"; sin bases no hay acción en la cabecera: los orígenes son la pantalla. */
  accion: ReactNode;
}) {
  return (
    <CabeceraDeMesaDeCarga
      pestana="bases"
      titulo="Bases"
      cifras={cifrasDeCabecera(cifras, varias)}
      acciones={accion ?? undefined}
    />
  );
}

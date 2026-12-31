import { useCallback, useState } from "react";
import { apartarCopia, copiaSinEnviar, leerCopiaApartada, mismoContenido, olvidarCopia } from "./copiaDelEquipo";
import type { PersistedSnapshot, ProjectScope } from "./persistence";

type Oferta = { formId: string; copia: PersistedSnapshot };

/** Copia del equipo ofrecida para el formulario abierto. */
export function useCopiaDelEquipo(scope: ProjectScope) {
  const [oferta, setOferta] = useState<Oferta | null>(null);

  /** Al abrir un formulario: aparta la copia más reciente si la hay. Devuelve `true` si se abre la del proyecto. */
  const revisar = useCallback((formId: string, local: PersistedSnapshot | null, proyecto: PersistedSnapshot | null) => {
    const nueva = copiaSinEnviar(local, proyecto);
    if (nueva) apartarCopia(scope, formId, nueva);
    const apartada = nueva ?? leerCopiaApartada(scope, formId);
    const vigente = apartada && proyecto && !mismoContenido(apartada.workbook, proyecto.workbook) ? apartada : null;
    setOferta(vigente ? { formId, copia: vigente } : null);
    return nueva !== null;
  }, [scope]);

  const cerrar = useCallback(() => {
    if (oferta) olvidarCopia(scope, oferta.formId);
    setOferta(null);
  }, [oferta, scope]);

  return { oferta, revisar, cerrar };
}

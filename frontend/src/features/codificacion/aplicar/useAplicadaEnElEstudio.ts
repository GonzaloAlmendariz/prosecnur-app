// ¿La codificación de la base ya se aplicó? Lo dice el estudio (`status.codificacion_adaptada`: la base y el
// formulario de la sesión son los codificados), que es lo que lee Estado del estudio. La pestaña Aplicar solo
// sabía de la aplicación hecha en esta vista (`aplicarAvisosStore`), así que al reabrir un proyecto ya codificado
// decía "Por aplicar" mientras Estado del estudio decía "Aplicada".

import { useEffect, useState } from "react";

import { apiEstudioGet, type EstudioPayload } from "../../../api/estudio";

export function aplicadaEnElEstudio(estudio: Pick<EstudioPayload, "bases"> | null, base: string | null | undefined): boolean {
  const nombre = (base ?? "").trim();
  if (!estudio || !nombre) return false;
  return estudio.bases[nombre]?.status?.codificacion_adaptada === true;
}

export function useAplicadaEnElEstudio(base: string | null | undefined, firma: unknown = null): boolean {
  const [aplicada, setAplicada] = useState<{ base: string; si: boolean } | null>(null);
  const nombre = (base ?? "").trim();
  useEffect(() => {
    if (!nombre) return undefined;
    let vigente = true;
    apiEstudioGet()
      .then((e) => { if (vigente) setAplicada({ base: nombre, si: aplicadaEnElEstudio(e, nombre) }); })
      // Sin lectura no se afirma nada: la pestaña sigue con lo que sabe de esta vista.
      .catch(() => { if (vigente) setAplicada({ base: nombre, si: false }); });
    return () => { vigente = false; };
  }, [nombre, firma]);
  return Boolean(nombre && aplicada?.base === nombre && aplicada.si);
}

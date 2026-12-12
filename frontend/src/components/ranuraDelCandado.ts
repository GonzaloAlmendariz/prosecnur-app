// Ranura del candado del diseño en la barra de módulo (ADR 0162).
//
// La barra vive en app-core y no puede importar el estado de la protección, que
// llama a la API (cerraría el ciclo app-core ↔ api-client que vigila
// chunksSinCiclos). features/proteccionDiseno registra aquí su candado al
// cargarse; la barra lo dibuja en los módulos que la clave protege.

import { createElement, type ComponentType } from "react";

/** Los módulos que la clave protege, con el nombre que ve la persona. */
export const MODULOS_PROTEGIDOS: Readonly<Record<string, string>> = {
  "calc-muestra": "Cálculo de muestra",
  "hojas-ruta": "Hojas de ruta",
};

type PropsCandado = { compacto?: boolean };

let candado: ComponentType<PropsCandado> | null = null;

export function registrarCandadoDelDiseno(componente: ComponentType<PropsCandado>) {
  candado = componente;
}

export function CandadoEnLaBarra({ modulo, compacto }: { modulo: string; compacto?: boolean }) {
  if (!candado || !MODULOS_PROTEGIDOS[modulo]) return null;
  return createElement(candado, { compacto });
}

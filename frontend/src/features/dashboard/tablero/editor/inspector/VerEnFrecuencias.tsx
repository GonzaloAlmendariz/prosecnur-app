/**
 * Del bloque a su tabla en Procesamiento: "Abrir Frecuencias en Procesamiento" bajo la pregunta del inspector abre
 * Analítica en la pestaña Frecuencias con esa pregunta elegida (`foco`). La cifra del tablero sale del mismo cálculo: allí se revisan
 * sus categorías, sus códigos especiales y la base antes de publicarla.
 */

import { useInRouterContext } from "react-router-dom";
import { AbrirEnModulo } from "../../../../../components/AbrirEnModulo";
import { serializarDireccion } from "../../../../../lib/navegacion/direccion";

/** La dirección de la tabla de una pregunta en Procesamiento > Analítica > Frecuencias. */
export function direccionDeFrecuencias(variable: string): string {
  return serializarDireccion({ modulo: "procesamiento", seccion: "analitica", pestana: "frecuencias", foco: variable });
}

/** Sin router (pruebas del inspector, visor publicado) no hay a dónde ir: el enlace no se dibuja. */
export function VerEnFrecuencias({ variable }: { variable: string }) {
  return useInRouterContext() ? <EnlaceAFrecuencias variable={variable} /> : null;
}

/** El salto común entre módulos del kit: ícono de Procesamiento en su color y "Abrir <vista> en <módulo>". */
function EnlaceAFrecuencias({ variable }: { variable: string }) {
  return <AbrirEnModulo modulo="procesamiento" vista="Frecuencias" ruta={direccionDeFrecuencias(variable)} variant="secondary" className="tablero-insp-frecuencias" />;
}

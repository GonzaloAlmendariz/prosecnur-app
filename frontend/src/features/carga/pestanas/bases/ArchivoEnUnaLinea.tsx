// Un nombre de archivo en una línea (C-08, Voz v3: un identificador largo se
// trunca con copia explícita). Se recorta por el medio: el comienzo cede y el
// final (fecha y extensión) queda entero, que es lo que distingue una versión
// de otra. El nombre completo va en el `title` y el botón lo copia.

import { useEffect, useState } from "react";
import { PulsoButton } from "../../../../components/PulsoButton";
import { copiarTexto } from "../../../../lib/portapapeles";
import { Check, Copy } from "../../../../vendor/lucide-react";

/** Parte el nombre en el tramo que cede y el final que se conserva (último tramo tras `_`, `-` o espacio, con la extensión). */
export function partirNombreDeArchivo(nombre: string, minimoFinal = 10): { inicio: string; final: string } {
  const limpio = nombre.trim();
  if (limpio.length <= minimoFinal * 2) return { inicio: limpio, final: "" };
  let corte = limpio.length - minimoFinal;
  const separador = Math.max(
    limpio.lastIndexOf("_", corte),
    limpio.lastIndexOf("-", corte),
    limpio.lastIndexOf(" ", corte),
  );
  // Si el último separador queda muy atrás, se corta por caracteres para que el final no se coma la línea.
  if (separador > 0 && limpio.length - separador <= minimoFinal * 2) corte = separador;
  return { inicio: limpio.slice(0, corte), final: limpio.slice(corte) };
}

/**
 * Los tramos como se pintan: cada uno es un hijo de un flex, donde un espacio
 * en el borde se colapsa ("para procesamiento" se leía "paraprocesamiento").
 * El espacio del borde pasa a espacio duro, que se pinta siempre.
 */
export function tramosVisibles(nombre: string): { inicio: string; final: string } {
  const { inicio, final } = partirNombreDeArchivo(nombre);
  const duro = (tramo: string) => tramo.replace(/^ +| +$/g, (espacios) => "\u00A0".repeat(espacios.length));
  return { inicio: duro(inicio), final: duro(final) };
}

export function ArchivoEnUnaLinea({ nombre }: { nombre: string }) {
  const { inicio, final } = tramosVisibles(nombre);
  const [copia, setCopia] = useState<"lograda" | "fallida" | null>(null);
  useEffect(() => {
    if (!copia) return undefined;
    const t = window.setTimeout(() => setCopia(null), 1600);
    return () => window.clearTimeout(t);
  }, [copia]);
  return (
    <span className="pulso-bases-archivo">
      <span className="pulso-bases-archivo-nombre" title={nombre}>
        {/* Un comienzo corto no cede: con el ancho mínimo de 5ch quedaba un hueco ("demo  _instrumento"). */}
        <span className="pulso-bases-archivo-inicio" data-corto={inicio.length <= 8 ? "" : undefined}>{inicio}</span>
        {final ? <span className="pulso-bases-archivo-final">{final}</span> : null}
      </span>
      <PulsoButton
        variant="icon"
        size="sm"
        className="pulso-bases-archivo-copiar"
        aria-label={copia === "lograda" ? "Nombre copiado" : `Copiar el nombre ${nombre}`}
        title="Copiar el nombre"
        onClick={() => {
          copiarTexto(nombre).then(() => setCopia("lograda"), () => setCopia("fallida"));
        }}
      >
        {copia === "lograda" ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
      </PulsoButton>
      <span className="pulso-sr-only" role="status">
        {copia === "lograda" ? "Copiado" : copia === "fallida" ? "No se pudo copiar" : null}
      </span>
    </span>
  );
}

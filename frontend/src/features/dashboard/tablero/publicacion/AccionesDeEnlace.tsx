/**
 * "Copiar enlace" y "Abrir" de un enlace publicado: en el resultado de publicar, con texto; en la tabla de
 * Publicados, como botones de ícono con su nombre accesible. Copiar usa `copiarTexto` (funciona dentro de
 * Electron) y solo anuncia "Enlace copiado" si de verdad copió. Abrir pide una ventana nueva, que Electron manda
 * al navegador del sistema.
 */

import { useEffect, useRef, useState } from "react";

import { PulsoButton } from "../../../../components/PulsoButton";
import { copiarTexto } from "../../../../lib/portapapeles";
import { Check, Copy, ExternalLink } from "../../../../vendor/lucide-react";

type Copiado = "no" | "si" | "fallo";

export function AccionesDeEnlace({ url, compacta = false }: { url: string; compacta?: boolean }) {
  const [copiado, setCopiado] = useState<Copiado>("no");
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (espera.current) clearTimeout(espera.current); }, []);

  const copiar = async () => {
    try {
      await copiarTexto(url);
      setCopiado("si");
    } catch {
      setCopiado("fallo");
    }
    if (espera.current) clearTimeout(espera.current);
    espera.current = setTimeout(() => setCopiado("no"), 2400);
  };
  const abrir = () => { window.open(url, "_blank", "noopener,noreferrer"); };
  const rotuloCopiar = copiado === "si" ? "Enlace copiado" : copiado === "fallo" ? "No se pudo copiar" : "Copiar enlace";

  if (compacta) {
    return (
      <span className="tablero-publicacion-acciones-enlace">
        <PulsoButton variant="icon" size="sm" aria-label={rotuloCopiar} ayuda={rotuloCopiar} onClick={() => void copiar()}>
          {copiado === "si" ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
        </PulsoButton>
        <PulsoButton variant="icon" size="sm" aria-label="Abrir enlace" ayuda="Abrir enlace" onClick={abrir}>
          <ExternalLink size={14} aria-hidden="true" />
        </PulsoButton>
        <span className="pulso-sr-only" aria-live="polite">{copiado === "no" ? "" : rotuloCopiar}</span>
      </span>
    );
  }
  return (
    <span className="tablero-publicacion-acciones-enlace">
      <PulsoButton variant="secondary" size="sm" onClick={() => void copiar()}>
        {copiado === "si" ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
        <span aria-live="polite">{rotuloCopiar}</span>
      </PulsoButton>
      <PulsoButton variant="secondary" size="sm" onClick={abrir}>
        <ExternalLink size={14} aria-hidden="true" />
        Abrir
      </PulsoButton>
    </span>
  );
}

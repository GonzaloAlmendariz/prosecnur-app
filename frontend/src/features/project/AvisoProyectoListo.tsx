// Aviso de dentro de un proyecto cuando otro termina de prepararse (ADR 0154, regla 7): bajo el chip de proyectos,
// con "Entrar" y cerrar. Sale al pasar a listo, no por estar listo: abrir la app con dos listos no lo dispara.
// Se va solo a los 10 s (pausa mientras el cursor o el foco están encima): en cualquier rincón fijo tapa algún
// control, y el proyecto sigue "Listo" en el menú del chip (2026-12-01: abajo tapaba "Cerrar aplicación").

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { IsotipoCarga } from "../../app/marca/IsotipoCarga";
import { fondoDeProyecto } from "../../lib/coloresDeProyecto";
import { recienListos } from "../../app/lobby/lecturaProyecto";
import type { ProyectoAbierto } from "./types";

export const AVISO_LISTO_MS = 10_000;

export function AvisoProyectoListo({
  lista,
  actualId,
  onEntrar,
}: {
  lista: ProyectoAbierto[];
  actualId: string | null;
  onEntrar: (id: string) => void;
}) {
  const previa = useRef<ProyectoAbierto[] | null>(null);
  const [aviso, setAviso] = useState<ProyectoAbierto | null>(null);
  const [enPausa, setEnPausa] = useState(false);

  useEffect(() => {
    if (!aviso || enPausa) return undefined;
    const timer = window.setTimeout(() => setAviso(null), AVISO_LISTO_MS);
    return () => window.clearTimeout(timer);
  }, [aviso, enPausa]);

  useEffect(() => {
    // La primera lista es la línea base: lo que ya estaba listo no se anuncia.
    if (previa.current) {
      const nuevos = recienListos(previa.current, lista, actualId);
      if (nuevos.length) setAviso(nuevos[nuevos.length - 1]);
    }
    previa.current = lista;
    // Si el proyecto anunciado se cerró, el aviso se va con él.
    setAviso((actual) => (actual && !lista.some((p) => p.id === actual.id) ? null : actual));
  }, [lista, actualId]);

  // El aviso del sistema de otro proyecto, pulsado con este abierto.
  useEffect(() => window.prosecnurApi?.avisos?.alEntrar((id) => { if (id !== actualId) onEntrar(id); }), [actualId, onEntrar]);

  if (!aviso || typeof document === "undefined") return null;
  return createPortal(
    <div
      className="proy-aviso"
      role="status"
      data-proyecto-id={aviso.id}
      onMouseEnter={() => setEnPausa(true)}
      onMouseLeave={() => setEnPausa(false)}
      onFocus={() => setEnPausa(true)}
      onBlur={() => setEnPausa(false)}
    >
      <IsotipoCarga detenido fondo={fondoDeProyecto(aviso.color)} className="proy-aviso-iso" />
      <span className="proy-aviso-txt"><b>{aviso.nombre}</b> está listo.</span>
      <button
        type="button"
        className="proy-entrar"
        onClick={() => {
          setAviso(null);
          onEntrar(aviso.id);
        }}
      >
        Entrar
      </button>
      <button type="button" className="proy-icono-btn" onClick={() => setAviso(null)} aria-label="Cerrar aviso">
        <X size={16} aria-hidden="true" />
      </button>
    </div>,
    document.body,
  );
}

export default AvisoProyectoListo;

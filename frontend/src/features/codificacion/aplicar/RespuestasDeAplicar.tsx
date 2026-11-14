// La pestaña "Respuestas" del detalle de Aplicar: lo que cambia en la base, respuesta por respuesta. Cada
// valor que la base trae hoy, sus veces y el código que se le agrega (las mismas palabras que el antes y
// después de arriba). Lee lo mismo que Codificar.
//
// "Ver qué cambia" de la franja abre esta vista y lleva el foco a la tabla (`enfocar`): a 1024 el detalle
// queda bajo el pliegue y el clic, sin eso, no mostraba nada.

import { useEffect, useRef, useState } from "react";
import { apiCodifRespuestas } from "../../../api/codificacion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { ErrorBlock, LoadingBlock } from "../../../components/States";
import { formatoConteo } from "../../../lib/formatoNumero";
import { MessageSquare } from "../../../vendor/lucide-react";
import { respuestasAplicadas, type FilaDeRespuestaAplicada } from "./modeloRespuestasDeAplicar";

type Lectura = { filas: FilaDeRespuestaAplicada[] | null; error: string };

export function RespuestasDeAplicar({ parent, enfocar = false, onEnfocado }: {
  parent: string;
  /** Hay un pedido de "Ver qué cambia": al tener las filas, el foco va a la tabla y la pone a la vista. */
  enfocar?: boolean;
  /** El pedido quedó atendido: quien lo hizo lo retira. */
  onEnfocado?: () => void;
}) {
  const [lectura, setLectura] = useState<Lectura>({ filas: null, error: "" });
  const tabla = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let vivo = true;
    setLectura({ filas: null, error: "" });
    apiCodifRespuestas(parent).then(
      (r) => {
        if (vivo) setLectura({ filas: respuestasAplicadas(r.respuestas ?? [], r.grupos ?? []), error: "" });
      },
      (e: unknown) => {
        if (vivo) setLectura({ filas: null, error: e instanceof Error ? e.message : String(e) });
      },
    );
    return () => {
      vivo = false;
    };
  }, [parent]);

  const hayFilas = Boolean(lectura.filas?.length);
  useEffect(() => {
    if (!enfocar || !hayFilas || !tabla.current) return;
    const el = tabla.current;
    el.focus({ preventScroll: true });
    // El panel entero a la vista: el antes y después y las primeras filas.
    const panel = el.closest<HTMLElement>(".pulso-aplicar-panel--detalle") ?? el;
    if (typeof panel.scrollIntoView === "function") panel.scrollIntoView({ block: "nearest" });
    onEnfocado?.();
  }, [enfocar, hayFilas, onEnfocado]);

  if (lectura.error) {
    return <ErrorBlock label="No se pudieron leer las respuestas de la pregunta" detail={lectura.error} queda="La codificación sigue como estaba." />;
  }
  if (!lectura.filas) return <LoadingBlock label="Cargando las respuestas de la pregunta" />;
  if (lectura.filas.length === 0) {
    return <EstadoVacio icono={<MessageSquare size={16} />} titulo="Sin respuestas" descripcion="La pregunta no tiene textos en la base." />;
  }
  return (
    <div ref={tabla} className="pulso-aplicar-codigos pulso-aplicar-respuestas-tabla" role="table" aria-label={`Respuestas de ${parent} y su código`} aria-rowcount={lectura.filas.length + 1} tabIndex={0}>
      <div role="rowgroup" className="pulso-aplicar-codigos-cab">
        <div role="row" className="pulso-aplicar-codigos-fila">
          <span role="columnheader">Hoy en la base</span>
          <span role="columnheader" className="pulso-aplicar-col-veces">Veces</span>
          <span role="columnheader">Se agrega</span>
        </div>
      </div>
      <div role="rowgroup" className="pulso-aplicar-codigos-cuerpo" data-qa-geometry-group="codificacion/aplicar-respuestas" data-qa-geometry-contract="intrinsic">
        {lectura.filas.map((f) => (
          <div key={f.clave} role="row" className="pulso-aplicar-codigos-fila pulso-aplicar-respuesta">
            <span role="cell" title={f.titulo}>{f.texto}</span>
            <span role="cell" className="pulso-aplicar-col-veces">{formatoConteo(f.veces)}</span>
            <span role="cell" data-sin-codigo={f.codigos.length ? undefined : ""}>{f.codigos.length ? f.codigos.join(", ") : "Sin código"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

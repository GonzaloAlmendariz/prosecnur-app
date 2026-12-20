// Lee del motor qué queda en cada pregunta de la lista con la declaración en pantalla. Espera
// un momento tras el último cambio (escribir el umbral no pide una vista por tecla) y descarta
// respuestas viejas: manda la de la última declaración.

import { useEffect, useRef, useState } from "react";

import { apiAnaliticaUnionesVista, type UnionesDeLista, type VistaDeUniones } from "../../../api/analiticaUniones";

const ESPERA_MS = 350;

export function useVistaDeUniones(lista: string | null, declaracion: UnionesDeLista) {
  const [vista, setVista] = useState<VistaDeUniones | null>(null);
  const [error, setError] = useState("");
  const [leyendo, setLeyendo] = useState(false);
  const turno = useRef(0);
  const clave = lista ? JSON.stringify([lista, declaracion]) : "";

  useEffect(() => {
    if (!lista) {
      setVista(null);
      return;
    }
    const mio = ++turno.current;
    setLeyendo(true);
    const t = window.setTimeout(() => {
      apiAnaliticaUnionesVista(lista, declaracion)
        .then((v) => { if (mio === turno.current) { setVista(v); setError(""); } })
        .catch((e: Error) => { if (mio === turno.current) setError(e.message); })
        .finally(() => { if (mio === turno.current) setLeyendo(false); });
    }, ESPERA_MS);
    return () => window.clearTimeout(t);
    // `clave` resume lista y declaración.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  // Una vista de otra lista no se muestra mientras llega la nueva.
  return { vista: vista && vista.lista === lista ? vista : null, error, leyendo };
}

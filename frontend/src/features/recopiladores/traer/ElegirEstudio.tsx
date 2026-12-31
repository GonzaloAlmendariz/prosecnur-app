// De qué estudio se importa: los abiertos hace poco, otro archivo, o la ruta escrita cuando la app corre en el
// navegador. Con varias campañas telefónicas, también otra campaña de este mismo estudio.

import { useEffect, useId, useState } from "react";

import { PulsoButton } from "../../../components/PulsoButton";
import { FolderOpen, PhoneCall } from "../../../vendor/lucide-react";
import type { RecentProject } from "../../project/types";

type Props = { ocupado: boolean; entreCampanas: boolean; onElegir: (path: string | null) => void };

/** La carpeta de una ruta, para distinguir dos estudios con el mismo nombre. */
const carpetaDe = (ruta: string) => ruta.split(/[\\/]/).slice(0, -1).pop() ?? "";

export function ElegirEstudio({ ocupado, entreCampanas, onElegir }: Props) {
  const id = useId();
  const escritorio = typeof window !== "undefined" ? window.prosecnurApi : undefined;
  const [recientes, setRecientes] = useState<RecentProject[]>([]);
  const [ruta, setRuta] = useState("");

  useEffect(() => {
    let vivo = true;
    escritorio?.getRecentProjects().then((l) => { if (vivo) setRecientes(l.slice(0, 8)); }).catch(() => undefined);
    return () => { vivo = false; };
  }, [escritorio]);

  const buscar = async () => {
    const path = await escritorio?.openProjectDialog();
    if (path) onElegir(path);
  };

  return (
    <>
      {entreCampanas ? (
        <section className="rec-traer-grupo" aria-labelledby={`${id}-este`}>
          <h3 id={`${id}-este`}>Este estudio</h3>
          <ul>
            <li>
              <button type="button" className="rec-traer-estudio" disabled={ocupado} onClick={() => onElegir(null)}>
                <PhoneCall size={16} aria-hidden="true" />
                <span><b>Otra campaña telefónica</b><small>Guion, estados y textos para el operador</small></span>
              </button>
            </li>
          </ul>
        </section>
      ) : null}
      {recientes.length ? (
        <section className="rec-traer-grupo" aria-labelledby={`${id}-recientes`}>
          <h3 id={`${id}-recientes`}>Estudios recientes</h3>
          <ul>
            {recientes.map((r) => (
              <li key={r.path}>
                <button type="button" className="rec-traer-estudio" title={r.path} disabled={ocupado} onClick={() => onElegir(r.path)}>
                  <FolderOpen size={16} aria-hidden="true" />
                  <span><b>{r.name}</b><small>{carpetaDe(r.path)}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {escritorio ? (
        <p className="rec-traer-buscar">
          <PulsoButton variant="secondary" size="sm" disabled={ocupado} onClick={() => { void buscar(); }}>
            <FolderOpen size={14} aria-hidden="true" /> Buscar otro archivo .pulso
          </PulsoButton>
        </p>
      ) : (
        <form className="rec-traer-ruta" onSubmit={(e) => { e.preventDefault(); if (ruta.trim()) onElegir(ruta.trim()); }}>
          <label htmlFor={`${id}-ruta`}>Ruta del archivo .pulso</label>
          <span>
            <input id={`${id}-ruta`} type="text" value={ruta} placeholder="/ruta/al/estudio.pulso" onChange={(e) => setRuta(e.target.value)} />
            <PulsoButton type="submit" variant="secondary" size="sm" disabled={ocupado || !ruta.trim()}>Ver elementos</PulsoButton>
          </span>
        </form>
      )}
      {ocupado ? <p className="rec-traer-nota" role="status">Leyendo el estudio</p> : null}
    </>
  );
}

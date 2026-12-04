// Botón "Citar una respuesta" de la barra de formato (mejora tras la capacitación del 2026-12-04): abre una lista con
// buscador de lo que se puede citar en ese punto del formulario (helpers/citasTexto.ts). Elegir una inserta la cita
// donde estaba el cursor; quien la inserta es MarkdownField, que guardó la selección al pulsar el botón.

import { useEffect, useMemo, useRef, useState } from "react";
import { Quote, Search } from "lucide-react";
import { Popover } from "../../../components/Popover";
import { TypeIcon } from "../kit/TypeIcon";
import { filtrarCitas, type CitaDisponible } from "../helpers/citasTexto";
import "../kit/kit.css";
import "./citarRespuesta.css";

export function CitarRespuesta({
  citas,
  onAbrir,
  onElegir,
  onCerrar,
}: {
  citas: readonly CitaDisponible[];
  /** Al pulsar el botón, antes de que el buscador tome el foco: el editor guarda dónde estaba el cursor. */
  onAbrir: () => void;
  onElegir: (cita: CitaDisponible) => void;
  /** La lista se cerró sin elegir (Escape o clic fuera). */
  onCerrar?: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [busca, setBusca] = useState("");
  const [activo, setActivo] = useState(0);
  const lista = useRef<HTMLUListElement>(null);
  const visibles = useMemo(() => filtrarCitas(citas, busca), [citas, busca]);

  useEffect(() => setActivo(0), [busca, abierto]);
  useEffect(() => {
    lista.current?.querySelector<HTMLElement>(`[data-indice="${activo}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activo]);

  const elegir = (c: CitaDisponible) => {
    setAbierto(false);
    setBusca("");
    onElegir(c);
  };

  const onTecla = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActivo((i) => Math.min(i + 1, visibles.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActivo((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const c = visibles[activo];
      if (c) elegir(c);
    }
  };

  return (
    <Popover
      open={abierto}
      onOpenChange={(v) => {
        if (v) onAbrir();
        setAbierto(v);
        if (!v) {
          setBusca("");
          onCerrar?.();
        }
      }}
      align="start"
      maxWidth={400}
      className="pulso-md-citar"
      ariaLabel="Citar una respuesta"
      trigger={
        <button
          type="button"
          className="pulso-md-toolbar-btn"
          title="Citar la respuesta de otra pregunta"
          aria-label="Citar una respuesta"
          data-citar-respuesta=""
          // Sin robar el foco al editor: la selección sigue viva hasta que onAbrir la guarda.
          onMouseDown={(e) => e.preventDefault()}
        >
          <Quote size={13} />
        </button>
      }
    >
      <label className="xfk-selpreg__busca">
        <Search size={13} aria-hidden="true" />
        <input
          autoFocus
          value={busca}
          placeholder="Buscar por texto o código"
          aria-label="Buscar pregunta"
          aria-controls="pulso-md-citar-lista"
          aria-activedescendant={visibles[activo] ? `pulso-md-citar-${visibles[activo]!.name}` : undefined}
          spellCheck={false}
          onChange={(e) => setBusca(e.target.value)}
          onKeyDown={onTecla}
        />
      </label>
      <ul ref={lista} id="pulso-md-citar-lista" role="listbox" aria-label="Respuestas que se pueden citar" className="xfk-selpreg__lista">
        {visibles.length ? (
          visibles.map((c, i) => (
            <li key={c.name} role="presentation">
              <button
                type="button"
                id={`pulso-md-citar-${c.name}`}
                role="option"
                aria-selected={i === activo}
                tabIndex={-1}
                className={i === activo ? "pulso-md-citar__op is-activo" : "pulso-md-citar__op"}
                data-indice={i}
                onMouseEnter={() => setActivo(i)}
                onClick={() => elegir(c)}
              >
                <TypeIcon baseType={c.base} size={13} />
                <span className="pulso-md-citar__texto">
                  <span className="pulso-md-citar__titulo">{c.texto}</span>
                  <span className="pulso-md-citar__detalle">
                    <code>{c.name}</code>
                    {c.repeticion ? ` en "${c.repeticion}"` : null}
                  </span>
                </span>
              </button>
            </li>
          ))
        ) : (
          <li className="xfk-selpreg__nada">
            {citas.length ? `Ninguna pregunta coincide con "${busca.trim()}"` : "Antes de esta no hay preguntas que se puedan citar"}
          </li>
        )}
      </ul>
    </Popover>
  );
}

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Columns3, Search } from "../../vendor/lucide-react";
import type { ProcessingSheetColumn } from "../../api/client";
import { Popover } from "../../components/Popover";
import { PulsoButton } from "../../components/PulsoButton";
import { buscarColumnas, codigoBajoEtiqueta, nombreDeColumna } from "./hojaCompactaModel";

/**
 * "Ir a columna" (Carga › Respuestas, C-04): con 211 columnas no había forma
 * de llegar a una sin arrastrar la barra. Un combobox de ARIA dentro del
 * popover del kit: se escribe el código o la etiqueta, flechas e Inicio/Fin
 * recorren la lista, Enter elige y Escape cierra devolviendo el foco al botón.
 * Elegir delega en la hoja, que desplaza la grilla y resalta la columna.
 */
export function IrAColumna({
  columnas,
  onElegir,
  disabled = false,
}: {
  columnas: readonly ProcessingSheetColumn[];
  onElegir: (key: string) => void;
  disabled?: boolean;
}) {
  const [consulta, setConsulta] = useState("");
  const [cursor, setCursor] = useState(0);
  const [elecciones, setElecciones] = useState(0);
  const disparador = useRef<HTMLButtonElement | null>(null);
  const lista = useRef<HTMLUListElement | null>(null);
  const id = useId();
  const listaId = `${id}-lista`;

  const visibles = useMemo(() => buscarColumnas(columnas, consulta), [columnas, consulta]);
  const activa = visibles[Math.min(cursor, visibles.length - 1)];

  function elegir(key: string) {
    onElegir(key);
    setConsulta("");
    setCursor(0);
    setElecciones((n) => n + 1);
  }

  function mover(siguiente: number) {
    const total = visibles.length;
    if (!total) return;
    const indice = Math.max(0, Math.min(total - 1, siguiente));
    setCursor(indice);
    lista.current?.querySelector(`[data-indice="${indice}"]`)?.scrollIntoView?.({ block: "nearest" });
  }

  function alTeclear(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      mover(cursor + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      mover(cursor - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      mover(0);
    } else if (event.key === "End") {
      event.preventDefault();
      mover(visibles.length - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (activa) elegir(activa.key);
    } else if (event.key === "Escape") {
      // El popover se cierra con su propio Escape; aquí solo se devuelve el foco.
      disparador.current?.focus();
    }
  }

  return (
    <Popover
      side="bottom"
      align="end"
      maxWidth={360}
      className="pulso-sheet-ir-columna-pop"
      ariaLabel="Ir a columna"
      cerrarAlCambiar={elecciones}
      trigger={
        <PulsoButton
          ref={(nodo: HTMLButtonElement | null) => {
            disparador.current = nodo;
          }}
          variant="secondary"
          size="sm"
          className="pulso-sheet-ir-columna"
          disabled={disabled || columnas.length === 0}
          title="Ir a columna"
        >
          <Columns3 size={14} aria-hidden="true" />
          <span>Ir a columna</span>
        </PulsoButton>
      }
    >
      <div className="pulso-sheet-ir-columna-panel">
        <label className="pulso-sheet-ir-columna-campo">
          <Search size={13} aria-hidden="true" />
          <span className="pulso-sr-only">Columna</span>
          <input
            type="search"
            role="combobox"
            autoFocus
            value={consulta}
            placeholder="Código o etiqueta"
            aria-expanded="true"
            aria-controls={listaId}
            aria-autocomplete="list"
            aria-activedescendant={activa ? `${id}-op-${activa.key}` : undefined}
            onChange={(event) => {
              setConsulta(event.target.value);
              setCursor(0);
            }}
            onKeyDown={alTeclear}
          />
        </label>
        {visibles.length === 0 ? (
          <p className="pulso-sheet-ir-columna-vacio" role="status">
            Ninguna columna coincide con "{consulta.trim()}"
          </p>
        ) : (
          <ul ref={lista} id={listaId} role="listbox" aria-label="Columnas" className="pulso-sheet-ir-columna-lista">
            {visibles.map((columna, indice) => {
              const codigo = codigoBajoEtiqueta(columna);
              const enCursor = columna.key === activa?.key;
              return (
                <li
                  key={columna.key}
                  id={`${id}-op-${columna.key}`}
                  role="option"
                  aria-selected={enCursor}
                  data-columna={columna.key}
                  data-indice={indice}
                  className={enCursor ? "is-activa" : undefined}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setCursor(indice)}
                  onClick={() => elegir(columna.key)}
                >
                  <span>{nombreDeColumna(columna)}</span>
                  {codigo ? <small>{codigo}</small> : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Popover>
  );
}

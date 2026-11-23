/**
 * Buscador "Preguntar" de Presentar (prototipo aprobado, `presentar.js`, paleta; capturas `en-vivo/02` a `06`): se
 * escribe y ofrece filtrar, comparar por, traer un gráfico y, fuera del guion, quitar lo hecho, volver o guardar.
 *
 * Buscador (`search`) con un cuadro combinado y su lista (`combobox` y `listbox`, opción activa por
 * `aria-activedescendant`): el foco se queda en
 * el campo y vuelve a quien lo abrió al cerrarse. Flechas para moverse (saltan las desactivadas), Intro para elegir,
 * Esc para cerrar; Tab no sale del buscador. Una acción fuera de alcance se ve desactivada con su causa.
 *
 * Solo dibuja: las acciones las arma `accionesDelBuscador.ts` y las hace quien lo monta. No pide nada al motor.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components` (lo monta la capacidad en vivo de la
 * app; el visor no lo carga).
 */

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { CircleHelp } from "../../../../vendor/lucide-react";
import { buscarAcciones, primeraActiva, siguienteActiva, type AccionDelBuscador } from "./accionesDelBuscador";

export type BuscadorEnVivoProps = {
  acciones: readonly AccionDelBuscador[];
  alElegir: (a: AccionDelBuscador) => void;
  alCerrar: () => void;
};

export function BuscadorEnVivo({ acciones, alElegir, alCerrar }: BuscadorEnVivoProps) {
  const id = useId();
  const [consulta, setConsulta] = useState("");
  const lista = useMemo(() => buscarAcciones(acciones, consulta), [acciones, consulta]);
  const [cursor, setCursor] = useState(() => primeraActiva(lista));
  const campo = useRef<HTMLInputElement | null>(null);
  const caja = useRef<HTMLDivElement | null>(null);

  // Al abrir, el foco al campo antes de pintar (lo que se teclea enseguida ya entra al campo, no a la presentación); al
  // cerrar, de vuelta a quien lo abrió.
  useLayoutEffect(() => {
    const previo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    campo.current?.focus({ preventScroll: true });
    return () => {
      if (previo?.isConnected) previo.focus({ preventScroll: true });
    };
  }, []);

  // Otra búsqueda: el cursor a la primera acción que se puede hacer.
  useEffect(() => {
    setCursor(primeraActiva(lista));
  }, [lista]);

  // La opción activa a la vista dentro de la lista (desplazamiento propio de la lista, no de la página).
  useLayoutEffect(() => {
    const el = caja.current?.querySelector<HTMLElement>(`[data-i="${cursor}"]`);
    const contenedor = caja.current;
    if (!el || !contenedor) return;
    const arriba = el.offsetTop;
    const abajo = arriba + el.offsetHeight;
    if (arriba < contenedor.scrollTop) contenedor.scrollTop = arriba - 8;
    else if (abajo > contenedor.scrollTop + contenedor.clientHeight) contenedor.scrollTop = abajo - contenedor.clientHeight + 8;
  }, [cursor]);

  const elegir = (i: number) => {
    const a = lista[i];
    if (a && a.causa === null) alElegir(a);
  };

  const tecla = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const i = siguienteActiva(lista, cursor < 0 ? (e.key === "ArrowDown" ? -1 : 0) : cursor, e.key === "ArrowDown" ? 1 : -1);
      if (i >= 0) setCursor(i);
    } else if (e.key === "Enter") {
      e.preventDefault();
      elegir(cursor);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      alCerrar();
    } else if (e.key === "Tab") {
      // El foco no sale del buscador mientras está abierto.
      e.preventDefault();
    }
  };

  const idDe = (i: number) => `${id}-op-${i}`;
  // Un grupo entero apagado por la misma causa la dice una vez, en su encabezado.
  const causaDelGrupo = new Map<string, string>();
  for (const g of new Set(lista.map((a) => a.grupo))) {
    const del = lista.filter((a) => a.grupo === g);
    const causas = new Set(del.map((a) => a.causa));
    const unica = del[0]?.causa ?? null;
    if (del.length > 1 && causas.size === 1 && unica) causaDelGrupo.set(g, unica);
  }
  const idCausa = (g: string) => `${id}-causa-${g.replace(/\s+/g, "-")}`;
  let grupo: string | null = null;
  return (
    <div className="tb-vivo-buscador" role="search" aria-label="Preguntar">
      <label className="tb-vivo-entrada">
        <CircleHelp size={16} aria-hidden="true" />
        <input
          ref={campo}
          type="text"
          role="combobox"
          aria-label="Preguntar"
          aria-expanded="true"
          aria-controls={`${id}-lista`}
          aria-autocomplete="list"
          aria-activedescendant={cursor >= 0 && lista[cursor] ? idDe(cursor) : undefined}
          placeholder="Filtrar, comparar o traer un gráfico"
          autoComplete="off"
          spellCheck={false}
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          onKeyDown={tecla}
        />
      </label>
      <div ref={caja} id={`${id}-lista`} className="tb-vivo-lista" role="listbox" aria-label="Respuestas">
        {lista.length ? (
          lista.map((a, i) => {
            const cabeza = a.grupo !== grupo ? (grupo = a.grupo) : null;
            return (
              <div key={a.clave} role="presentation">
                {cabeza ? (
                  <p className="tb-vivo-grupo" role="presentation">
                    {cabeza}
                    {causaDelGrupo.has(cabeza) ? (
                      <small id={idCausa(cabeza)} className="tb-vivo-grupo-causa">
                        {causaDelGrupo.get(cabeza)}
                      </small>
                    ) : null}
                  </p>
                ) : null}
                <div
                  id={idDe(i)}
                  data-i={i}
                  role="option"
                  aria-selected={i === cursor}
                  aria-disabled={a.causa !== null || undefined}
                  aria-describedby={causaDelGrupo.has(a.grupo) ? idCausa(a.grupo) : undefined}
                  className={`tb-vivo-op${i === cursor ? " is-cursor" : ""}${a.causa ? " is-fuera" : ""}`}
                  onPointerMove={() => {
                    if (a.causa === null && i !== cursor) setCursor(i);
                  }}
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => elegir(i)}
                >
                  <span className="tb-vivo-op-txt">{a.texto}</span>
                  {a.detalle ? <small className="tb-vivo-op-detalle">{a.detalle}</small> : null}
                  {a.pista ? <kbd>{a.pista}</kbd> : null}
                  {a.causa && !causaDelGrupo.has(a.grupo) ? <small className="tb-vivo-op-causa">{a.causa}</small> : null}
                </div>
              </div>
            );
          })
        ) : (
          <p className="tb-vivo-vacio" role="presentation">
            Sin coincidencias
          </p>
        )}
      </div>
    </div>
  );
}

// "Marcadas en otra pregunta" como lista (2026-11-19). La pregunta repite las opciones que se marcaron en otra, así
// que no hay nada que repartir por respuesta: la matriz de la cascada era una diagonal y, al no existir una columna
// propia, cada clic escribía en `name` y dañaba el código de la opción. Lo único que se edita aquí es qué opciones
// se muestran siempre, que suma `or name = '…'` a la expresión y no toca la lista.

import { useState } from "react";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { Search } from "../../../vendor/lucide-react";
import type { AnalisisFiltro } from "./modeloFiltros";

type Props = {
  a: AnalisisFiltro;
  editable: boolean;
  onFija: (codigo: string) => void;
};

const TOPE = 400;
/** Hasta aquí la lista va en una columna con el rótulo entero; más larga, en la rejilla compacta del filtro fijo. */
const LISTA_CORTA = 12;

export function ListaMarcadas({ a, editable, onFija }: Props) {
  const c = a.cascada!;
  const [busca, setBusca] = useState("");
  const madre = a.entradas.find((e) => e.nombre === c.madre);
  const siempre = new Set(c.siempre);
  const q = busca.trim().toLowerCase();
  const filas = q ? a.opciones.filter((o) => `${o.codigo} ${o.etiqueta}`.toLowerCase().includes(q)) : a.opciones;
  return (
    <div className="xcf-matriz">
      <div className="xcf-matriz__cab">
        <div className="xcf-matriz__titulos">
          <h4>Opciones que se muestran siempre</h4>
          <span className="xcf-matriz__sub">Las demás, solo si se marcaron en: {madre?.etiqueta || c.madre}</span>
        </div>
        <span className="xcf-nota xcf-matriz__cuenta">{siempre.size} de {a.opciones.length}</span>
      </div>
      {a.opciones.length > 12 ? (
        <div className="xcf-matriz__herr">
          <label className="xcf-busca">
            <Search size={13} aria-hidden="true" />
            <input value={busca} placeholder="Buscar opción" aria-label="Buscar opción" onChange={(e) => setBusca(e.target.value)} />
          </label>
        </div>
      ) : null}
      <div className="xcf-matriz__marco is-lista" data-qa-geometry-group="xlsform/filtros-matriz" data-qa-geometry-contract="intrinsic"
        data-qa-geometry-capacity="owned" data-qa-scroll-owner="filtros-matriz">
        <ul className={a.opciones.length <= LISTA_CORTA ? "xcf-casillas is-una" : "xcf-casillas"} aria-label={`Opciones de ${a.pregunta} que se muestran siempre`}>
          {filas.slice(0, TOPE).map((o) => {
            const on = siempre.has(o.codigo);
            return (
              <li key={o.codigo} data-opcion={o.codigo}>
                <label className={on ? "is-on" : undefined} title={o.etiqueta}>
                  <PulsoSwitch size="sm" ariaLabel={`${o.etiqueta}: se muestra siempre`} checked={on} disabled={!editable} onCheckedChange={() => onFija(o.codigo)} />
                  <code>{o.codigo}</code>
                  <span>{o.etiqueta}</span>
                </label>
              </li>
            );
          })}
          {!filas.length ? <li className="xcf-nota">{a.opciones.length ? "Ninguna opción coincide." : <>La lista <code>{a.lista}</code> no tiene opciones en choices.</>}</li> : null}
        </ul>
        {filas.length > TOPE ? <p className="xcf-nota xcf-matriz__tope">Se ven {TOPE} de {filas.length}. Busca para acotar.</p> : null}
      </div>
    </div>
  );
}

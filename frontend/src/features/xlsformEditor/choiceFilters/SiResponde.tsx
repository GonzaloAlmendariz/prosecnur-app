// Columna "Si responde" de la zona del filtro (rediseño 2026-11-19): las respuestas de las preguntas de las que
// depende el filtro, para elegirlas y ver al lado qué opciones quedan. En una cascada, cada respuesta dice cuántas
// opciones deja ver; "sin opciones" es el caso que vacía la pregunta.

import { paraBuscar } from "../../../lib/busqueda";
import { useState } from "react";
import { SlidersHorizontal, Search } from "../../../vendor/lucide-react";
import { EstadoVacio } from "../../../components/EstadoVacio";
import type { Entrada, Respuestas } from "./modeloFiltros";
import { textoCuenta } from "./modeloZona";

type Props = {
  entradas: readonly Entrada[];
  respuestas: Respuestas;
  onRespuesta: (nombre: string, valor: string | string[]) => void;
  /** Por pregunta, cuántas opciones deja ver cada respuesta (solo en la cascada). */
  cuentas: ReadonlyMap<string, ReadonlyMap<string, number>>;
  /** La pregunta numérica con que se compara y los valores para probarla de un toque. */
  numero: { pregunta: string; atajos: readonly number[] } | null;
  /** Respuestas que se resaltan un momento (el caso de un aviso). */
  destello: boolean;
};

const LISTA_LARGA = 12;
const TOPE = 300;

function PreguntaNumerica({ e, valor, atajos, onCambio }: { e: Entrada; valor: string; atajos: readonly number[]; onCambio: (v: string) => void }) {
  const max = Math.max(100, ...atajos.map((n) => Math.ceil(n * 1.5)));
  return (
    <div className="xfz-preg" data-qa-geometry-member="">
      <label className="xfz-preg__t" htmlFor={`xfz-num-${e.nombre}`}>{e.etiqueta} <code>{e.nombre}</code></label>
      <div className="xfz-numero">
        <input id={`xfz-num-${e.nombre}`} className="xcf-input" type="number" inputMode="decimal" value={valor} placeholder="Valor"
          onChange={(x) => onCambio(x.target.value)} />
        <input type="range" min={0} max={max} value={valor === "" ? 0 : Number(valor)} aria-label={`${e.etiqueta}, en la barra`}
          onChange={(x) => onCambio(x.target.value)} />
      </div>
      {atajos.length ? (
        <div className="xfz-atajos" role="group" aria-label="Valores para probar">
          {atajos.map((n) => (
            <button key={n} type="button" className={String(n) === valor ? "xfz-atajo is-on" : "xfz-atajo"} aria-pressed={String(n) === valor} onClick={() => onCambio(String(n))}>{n}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function PreguntaConOpciones({ e, valor, cuentas, destello, onCambio }: { e: Entrada; valor: string | string[] | undefined; cuentas?: ReadonlyMap<string, number>; destello: boolean; onCambio: (v: string | string[]) => void }) {
  const [busca, setBusca] = useState("");
  const respuestas = e.respuestas ?? [];
  const q = paraBuscar(busca);
  const filas = q ? respuestas.filter((r) => paraBuscar(`${r.codigo} ${r.etiqueta}`).includes(q)) : respuestas;
  const marcadas = Array.isArray(valor) ? valor : valor ? [valor] : [];
  const pulsar = (codigo: string) => {
    if (e.multiple) onCambio(marcadas.includes(codigo) ? marcadas.filter((x) => x !== codigo) : [...marcadas, codigo]);
    else onCambio(codigo);
  };
  return (
    <div className="xfz-preg" data-qa-geometry-member="">
      <span className="xfz-preg__t" id={`xfz-preg-${e.nombre}`}>{e.etiqueta} <code>{e.nombre}</code></span>
      {respuestas.length > LISTA_LARGA ? (
        <label className="xcf-busca">
          <Search size={13} aria-hidden="true" />
          <input value={busca} placeholder="Buscar respuesta" aria-label={`Buscar respuesta de ${e.etiqueta}`} onChange={(x) => setBusca(x.target.value)} />
        </label>
      ) : null}
      <div className={destello ? "xfz-resps is-destello" : "xfz-resps"} role="group" aria-labelledby={`xfz-preg-${e.nombre}`}>
        {filas.slice(0, TOPE).map((r) => {
          const on = marcadas.includes(r.codigo);
          const k = cuentas?.get(r.codigo);
          return (
            <button key={r.codigo} type="button" aria-pressed={on} className={`xfz-resp${on ? " is-on" : ""}${k === 0 ? " is-vacia" : ""}`} onClick={() => pulsar(r.codigo)}>
              <span className={e.multiple ? "xfz-resp__marca is-cuadro" : "xfz-resp__marca"} aria-hidden="true" />
              <span className="xfz-resp__t">{r.etiqueta}</span>
              {k === undefined ? null : <span className="xfz-resp__n">{textoCuenta(k)}</span>}
            </button>
          );
        })}
        {!filas.length ? <p className="xcf-nota">Ninguna respuesta coincide.</p> : null}
        {filas.length > TOPE ? <p className="xcf-nota">Se ven {TOPE} de {filas.length}. Busca para acotar.</p> : null}
      </div>
    </div>
  );
}

export function SiResponde({ entradas, respuestas, onRespuesta, cuentas, numero, destello }: Props) {
  return (
    <section className="xfz-col xfz-si" aria-labelledby="xfz-si-titulo" data-qa-geometry-member=""
      data-qa-geometry-group="xlsform/filtros-respuestas" data-qa-geometry-contract="intrinsic">
      <h4 id="xfz-si-titulo" className="xfz-col__tit">Si responde</h4>
      {!entradas.length ? (
        <EstadoVacio tamano="compacto" icono={<SlidersHorizontal size={16} />} titulo="Este filtro no depende de otra respuesta: las opciones son las mismas en toda entrevista." />
      ) : entradas.map((e) => {
        const v = respuestas[e.nombre];
        if (e.respuestas) {
          return <PreguntaConOpciones key={e.nombre} e={e} valor={v} cuentas={cuentas.get(e.nombre)} destello={destello} onCambio={(x) => onRespuesta(e.nombre, x)} />;
        }
        if (numero?.pregunta === e.nombre) {
          return <PreguntaNumerica key={e.nombre} e={e} valor={typeof v === "string" ? v : ""} atajos={numero.atajos} onCambio={(x) => onRespuesta(e.nombre, x)} />;
        }
        return (
          <div key={e.nombre} className="xfz-preg" data-qa-geometry-member="">
            <label className="xfz-preg__t" htmlFor={`xfz-txt-${e.nombre}`}>{e.etiqueta} <code>{e.nombre}</code></label>
            <input id={`xfz-txt-${e.nombre}`} className="xcf-input" value={typeof v === "string" ? v : ""} placeholder="Valor de la respuesta" onChange={(x) => onRespuesta(e.nombre, x.target.value)} />
          </div>
        );
      })}
    </section>
  );
}

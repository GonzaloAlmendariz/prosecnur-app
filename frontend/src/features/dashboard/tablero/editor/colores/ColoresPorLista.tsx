/**
 * Colores por lista (plan, etapa E5; prototipo `20-v12-colores`). Un diálogo
 * direccionable (`?panel=paletas`) con tres columnas: las listas de opciones del
 * cuestionario, los colores de la lista elegida y las paletas que se le pueden
 * aplicar. Cada color se elige entre los colores de datos de la casa
 * (`modelo/paletas.ts`); el documento guarda la paleta por lista y la usan todos los
 * bloques con una pregunta de esa lista.
 */

import { useState, type CSSProperties } from "react";
import { Dialog } from "../../../../../components/Dialog";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { Palette, RotateCcw, ArrowLeftRight } from "../../../../../vendor/lucide-react";
import { PANEL_PALETAS } from "../../../panelesDashboard";
import { editarDocumento } from "../../datos/editarDocumento";
import {
  coloresDeLista,
  conColorDeOpcion,
  conListaInvertida,
  conPaletaDeLista,
  listasDeLaFuente,
  muestrasDePaleta,
  PALETAS,
  sinColoresDeLista,
  tieneColoresPropios,
  type ListaDeOpciones,
  type TipoDePaleta,
} from "../../modelo/paletas";
import type { FuenteDelTablero, Tablero } from "../../modelo/tipos";
import "./colores.css";

const TIPOS: readonly TipoDePaleta[] = ["secuencial", "divergente", "categorica"];

const muestra = (token: string): CSSProperties => ({ "--tb-color": `var(${token})` }) as CSSProperties;

function Franja({ tokens }: { tokens: readonly string[] }) {
  return (
    <span className="tablero-colores-franja" aria-hidden="true">
      {tokens.map((t, i) => <i key={`${t}-${i}`} style={muestra(t)} />)}
    </span>
  );
}

export function nombreDeLista(l: ListaDeOpciones): string {
  return l.preguntas[0] ?? l.lista;
}

function textoDePreguntas(n: number, opciones: number): string {
  return `${opciones} ${opciones === 1 ? "opción" : "opciones"}, ${n} ${n === 1 ? "pregunta" : "preguntas"}`;
}

export type ColoresPorListaProps = { tablero: Tablero; fuente: FuenteDelTablero | null };

export function ColoresPorLista({ tablero, fuente }: ColoresPorListaProps) {
  const listas = fuente ? listasDeLaFuente(fuente, tablero.escalas) : [];
  const [elegida, setElegida] = useState<string | null>(null);
  const [opcion, setOpcion] = useState<string | null>(null);
  const lista = listas.find((l) => l.lista === elegida) ?? listas[0] ?? null;
  const colores = lista ? coloresDeLista(tablero.paletas, lista.lista, lista.opciones, lista.escala) : {};
  const opcionElegida = lista?.opciones.find((o) => o.codigo === opcion) ?? lista?.opciones[0] ?? null;
  const editar = (cambiar: (p: Tablero["paletas"]) => Tablero["paletas"]) => editarDocumento((d) => ({ ...d, paletas: cambiar(d.paletas) }));

  return (
    <Dialog panel={PANEL_PALETAS} size="lg" alto="fijo" title="Colores por lista" icon={<Palette size={18} aria-hidden="true" />}>
      {!lista ? (
        <p className="tablero-colores-vacio">El estudio no tiene listas de opciones con dos o más opciones.</p>
      ) : (
        <div className="tablero-colores" data-qa-geometry-group="tablero/colores" data-qa-geometry-contract="intrinsic">
          <ul className="tablero-colores-listas" aria-label="Listas de opciones">
            {listas.map((l) => {
              const c = coloresDeLista(tablero.paletas, l.lista, l.opciones, l.escala);
              const activa = l.lista === lista.lista;
              return (
                <li key={l.lista}>
                  <button
                    type="button"
                    className={`tablero-colores-lista${activa ? " is-activa" : ""}`}
                    aria-current={activa ? "true" : undefined}
                    onClick={() => { setElegida(l.lista); setOpcion(null); }}
                  >
                    <Franja tokens={l.opciones.map((o) => c[o.codigo].token)} />
                    <strong>{nombreDeLista(l)}</strong>
                    <small>{textoDePreguntas(l.preguntas.length, l.opciones.length)}</small>
                  </button>
                </li>
              );
            })}
          </ul>

          <section className="tablero-colores-detalle" aria-labelledby="tablero-colores-titulo">
            <h3 id="tablero-colores-titulo" className="tablero-colores-titulo">{nombreDeLista(lista)}</h3>
            {lista.preguntas.length > 1 ? <p className="tablero-colores-sub">{lista.preguntas.slice(0, 3).join("; ")}{lista.preguntas.length > 3 ? ` y ${lista.preguntas.length - 3} más` : ""}</p> : null}
            <ul className="tablero-colores-opciones" aria-label="Opciones de la lista">
              {lista.opciones.map((o) => {
                const c = colores[o.codigo];
                const activa = o.codigo === opcionElegida?.codigo;
                return (
                  <li key={o.codigo}>
                    <button type="button" className={`tablero-colores-opcion${activa ? " is-activa" : ""}`} aria-pressed={activa} onClick={() => setOpcion(o.codigo)}>
                      <span className="tablero-colores-aa" style={muestra(c.token)} aria-hidden="true">Aa</span>
                      <span className="tablero-colores-opcion-textos">
                        <strong>{o.etiqueta || o.codigo}</strong>
                        <small>{c.nombre}</small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {opcionElegida ? (
              <fieldset className="tablero-colores-selector">
                <legend>{`Color de ${opcionElegida.etiqueta || opcionElegida.codigo}`}</legend>
                {TIPOS.map((t) => (
                  <div key={t} className="tablero-colores-fila" role="group" aria-label={PALETAS[t].nombre}>
                    <span className="tablero-colores-fila-rot">{PALETAS[t].nombre}</span>
                    <span className="tablero-colores-muestras">
                      {PALETAS[t].colores.map((c) => {
                        const puesto = colores[opcionElegida.codigo]?.hex === c.hex;
                        return (
                          <button
                            key={c.token}
                            type="button"
                            className={`tablero-colores-muestra${puesto ? " is-puesta" : ""}`}
                            style={muestra(c.token)}
                            aria-pressed={puesto}
                            aria-label={c.nombre}
                            title={c.nombre}
                            onClick={() => editar((p) => conColorDeOpcion(p, lista.lista, opcionElegida.codigo, c.hex))}
                          />
                        );
                      })}
                    </span>
                  </div>
                ))}
              </fieldset>
            ) : null}
            <div className="tablero-colores-acciones">
              <PulsoButton variant="secondary" size="sm" onClick={() => editar((p) => conListaInvertida(p, lista.lista, lista.opciones, lista.escala))}>
                <ArrowLeftRight size={14} aria-hidden="true" />
                Invertir
              </PulsoButton>
              <PulsoButton
                variant="secondary"
                size="sm"
                disabled={!tieneColoresPropios(tablero.paletas, lista.lista)}
                onClick={() => editar((p) => sinColoresDeLista(p, lista.lista))}
              >
                <RotateCcw size={14} aria-hidden="true" />
                Restablecer
              </PulsoButton>
            </div>
          </section>

          <section className="tablero-colores-paletas" aria-labelledby="tablero-colores-paletas">
            <h3 id="tablero-colores-paletas" className="tablero-colores-titulo">Paletas</h3>
            <ul>
              {TIPOS.map((t) => (
                <li key={t}>
                  <button type="button" className="tablero-colores-paleta" onClick={() => editar((p) => conPaletaDeLista(p, lista.lista, lista.opciones, t))}>
                    <strong>{PALETAS[t].nombre}</strong>
                    <Franja tokens={muestrasDePaleta(t, lista.opciones.length).map((c) => c.token)} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </Dialog>
  );
}

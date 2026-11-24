/**
 * Colores por lista (plan, etapa E5; prototipo `20-v12-colores`). Un diálogo
 * direccionable (`?panel=paletas`) con tres columnas: las listas de opciones del
 * cuestionario, los colores de la lista elegida y las paletas que se le pueden
 * aplicar entera.
 *
 * La columna del centro dice de un vistazo qué lista se edita: su nombre, cuántas
 * opciones y preguntas tiene, una maqueta del gráfico con sus colores (`MaquetaDeColores`)
 * y, debajo, cada opción con su muestra. La muestra es el botón que abre el
 * selector de color (popover del kit) con los colores de datos de la casa
 * (`modelo/paletas.ts`). El documento guarda la paleta por lista y la usan todos
 * los bloques con una pregunta de esa lista.
 */

import { useState, type CSSProperties } from "react";
import { Dialog } from "../../../../../components/Dialog";
import { Popover } from "../../../../../components/Popover";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { AccionPrincipal, TarjetaAccionable } from "../../../../../components/TarjetaAccionable";
import { ArrowLeftRight, ChevronDown, Palette, RotateCcw } from "../../../../../vendor/lucide-react";
import { PANEL_PALETAS } from "../../../panelesDashboard";
import { editarDocumento } from "../../datos/editarDocumento";
import {
  coloresDeLista,
  conColorDeOpcion,
  conListaInvertida,
  conPaletaDeLista,
  listasDeLaFuente,
  PALETAS,
  sinColoresDeLista,
  tieneColoresPropios,
  TIPOS_DE_PALETA,
  tipoDePartida,
  type ListaDeOpciones,
} from "../../modelo/paletas";
import { MaquetaDeColores } from "./MaquetaDeColores";
import { capasDe, conCapa } from "../../modelo/bases";
import type { FuenteDelTablero, PaletasDeBase, Tablero } from "../../modelo/tipos";
import "../controles/controles.css";
import "./colores.css";
import { useCapasVigentes } from "../../estado/baseVigente";

const TIPOS = TIPOS_DE_PALETA;

const muestra = (token: string): CSSProperties => ({ "--tb-color": `var(${token})` }) as CSSProperties;

function Franja({ tokens, grande = false }: { tokens: readonly string[]; grande?: boolean }) {
  return (
    <span className={`tablero-colores-franja${grande ? " is-grande" : ""}`} aria-hidden="true">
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
  const capas = useCapasVigentes(tablero);
  const listas = fuente ? listasDeLaFuente(fuente, capas.escalas) : [];
  const [elegida, setElegida] = useState<string | null>(null);
  const lista = listas.find((l) => l.lista === elegida) ?? listas[0] ?? null;
  const colores = lista ? coloresDeLista(capas.paletas, lista.lista, lista.opciones, lista.escala) : {};
  const conPropios = lista !== null && tieneColoresPropios(capas.paletas, lista.lista);
  const editar = (cambiar: (p: PaletasDeBase) => PaletasDeBase) => editarDocumento((d) => conCapa(d, capas.base_datos, "paletas", cambiar(capasDe(d, capas.base_datos).paletas)));

  return (
    <Dialog panel={PANEL_PALETAS} size="lg" alto="fijo" title="Colores por lista" icon={<Palette size={18} aria-hidden="true" />}>
      {!lista ? (
        <p className="tablero-colores-vacio">El estudio no tiene listas de opciones con dos o más opciones.</p>
      ) : (
        <div className="tablero-colores" data-qa-geometry-group="tablero/colores" data-qa-geometry-contract="intrinsic">
          {/* Tres columnas de un diálogo de alto fijo, cada una con su scroll: el vacío bajo una lista corta es de su columna (C3). */}
          <nav className="tablero-colores-col tablero-colores-indice" aria-label="Listas de opciones" data-qa-geometry-capacity="owned">
            <h3 className="tablero-colores-rotulo">{`${listas.length} ${listas.length === 1 ? "lista" : "listas"}`}</h3>
            <ul className="tablero-colores-listas">
              {listas.map((l) => {
                const c = coloresDeLista(capas.paletas, l.lista, l.opciones, l.escala);
                const activa = l.lista === lista.lista;
                return (
                  <TarjetaAccionable key={l.lista} as="li" variante="fila" seleccionada={activa} className="tablero-colores-lista">
                    <AccionPrincipal className="tablero-accion" aria-current={activa ? "true" : undefined} onClick={() => setElegida(l.lista)}>
                      <strong>{nombreDeLista(l)}</strong>
                    </AccionPrincipal>
                    <small>{textoDePreguntas(l.preguntas.length, l.opciones.length)}</small>
                    <Franja tokens={l.opciones.map((o) => c[o.codigo].token)} />
                  </TarjetaAccionable>
                );
              })}
            </ul>
          </nav>

          <section className="tablero-colores-col tablero-colores-detalle" aria-labelledby="tablero-colores-titulo" data-qa-geometry-capacity="owned">
            <header className="tablero-colores-cab">
              <div className="tablero-colores-cab-textos">
                <h3 id="tablero-colores-titulo" className="tablero-colores-titulo" title={nombreDeLista(lista)}>{nombreDeLista(lista)}</h3>
                <p className="tablero-colores-sub">
                  {textoDePreguntas(lista.preguntas.length, lista.opciones.length)}
                </p>
              </div>
              <div className="tablero-colores-acciones">
                <PulsoButton variant="secondary" size="sm" onClick={() => editar((p) => conListaInvertida(p, lista.lista, lista.opciones, lista.escala))}>
                  <ArrowLeftRight size={14} aria-hidden="true" />
                  Invertir
                </PulsoButton>
                <PulsoButton
                  variant="secondary"
                  size="sm"
                  aria-disabled={conPropios ? undefined : true}
                  ayuda={conPropios ? undefined : "La lista ya usa sus colores de partida."}
                  onClick={() => conPropios && editar((p) => sinColoresDeLista(p, lista.lista))}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Restablecer
                </PulsoButton>
              </div>
            </header>
            <div className="tablero-colores-previa">
              <MaquetaDeColores tokens={lista.opciones.map((o) => colores[o.codigo].token)} escala={lista.escala} />
            </div>
            <ul className="tablero-colores-opciones" aria-label="Opciones de la lista">
              {lista.opciones.map((o) => {
                const c = colores[o.codigo];
                const nombre = o.etiqueta || o.codigo;
                return (
                  <li key={o.codigo} className="tablero-colores-opcion">
                    <span className="tablero-colores-punto" style={muestra(c.token)} aria-hidden="true" />
                    <span className="tablero-colores-opcion-nombre">{nombre}</span>
                    <Popover
                      align="end"
                      maxWidth={300}
                      ariaLabel={`Color de ${nombre}`}
                      className="tablero-colores-selector"
                      cerrarAlCambiar={c.hex}
                      trigger={(
                        <button type="button" className="pulso-select-trigger pulso-select-trigger--sm tablero-colores-elegir" aria-label={`Color de ${nombre}: ${c.nombre}`}>
                          <span className="tablero-colores-elegir-valor">
                            <i className="tablero-colores-muestra-chica" style={muestra(c.token)} aria-hidden="true" />
                            {c.nombre}
                          </span>
                          <span className="pulso-select-icon" aria-hidden="true">
                            <ChevronDown size={14} />
                          </span>
                        </button>
                      )}
                    >
                      {TIPOS.map((t) => (
                        <div key={t} className="tablero-colores-fila" role="group" aria-label={PALETAS[t].nombre}>
                          <span className="tablero-colores-fila-rot">{PALETAS[t].nombre}</span>
                          <span className="tablero-colores-muestras">
                            {PALETAS[t].colores.map((k) => {
                              const puesto = c.hex === k.hex;
                              return (
                                <button
                                  key={k.token}
                                  type="button"
                                  className={`tablero-colores-muestra${puesto ? " is-puesta" : ""}`}
                                  style={muestra(k.token)}
                                  aria-pressed={puesto}
                                  aria-label={k.nombre}
                                  title={k.nombre}
                                  onClick={() => editar((p) => conColorDeOpcion(p, lista.lista, o.codigo, k.hex))}
                                />
                              );
                            })}
                          </span>
                        </div>
                      ))}
                    </Popover>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="tablero-colores-col tablero-colores-paletas" aria-labelledby="tablero-colores-paletas" data-qa-geometry-capacity="owned">
            <h3 id="tablero-colores-paletas" className="tablero-colores-rotulo">Paletas</h3>
            <ul>
              {TIPOS.map((t) => (
                <TarjetaAccionable key={t} as="li" className="tablero-colores-paleta">
                  <AccionPrincipal className="tablero-accion" onClick={() => editar((p) => conPaletaDeLista(p, lista.lista, lista.opciones, t))} aria-label={`Aplicar la paleta ${PALETAS[t].nombre}`}>
                    <strong>{PALETAS[t].nombre}</strong>
                  </AccionPrincipal>
                  <small>{t === tipoDePartida(lista.escala, lista.opciones.filter((o) => !(lista.escala && o.no_sustantiva === true)).length) ? `${PALETAS[t].uso}, de partida` : PALETAS[t].uso}</small>
                  <Franja grande tokens={PALETAS[t].colores.map((k) => k.token)} />
                </TarjetaAccionable>
              ))}
            </ul>
          </section>
        </div>
      )}
    </Dialog>
  );
}

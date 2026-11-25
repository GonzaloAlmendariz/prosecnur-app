/**
 * Colores por lista (plan, etapa E5; auditoría del editor, E14; prototipo `js/paletas.js`). Un diálogo
 * direccionable (`?panel=paletas`) con tres columnas: las listas de opciones del cuestionario, la lista abierta y las
 * herramientas que le dan una paleta (biblioteca, generador y degradado).
 *
 * La columna del centro dice qué lista se edita y a cuántas llega lo que se aplica (alcance: esta lista, las de su
 * mismo tipo o todas las de su clase), con una maqueta del gráfico y cada opción con su muestra. La muestra abre el
 * selector: colores de datos de la casa o un color libre con HEX. "Vista" simula cómo ve los colores una persona con
 * daltonismo, solo en este diálogo. El documento guarda la paleta por lista (`paletas`) y la usan todos los bloques
 * con una pregunta de esa lista.
 *
 * Fuera, porque piden claves que el documento no tiene (decisión del dueño, Q4): guardar una paleta propia y el
 * alcance "Este bloque".
 */

import type { CSSProperties } from "react";
import { Dialog } from "../../../../../components/Dialog";
import { PulsoField } from "../../../../../components/PulsoField";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { PulsoSelect } from "../../../../../components/PulsoSelect";
import { AccionPrincipal, TarjetaAccionable } from "../../../../../components/TarjetaAccionable";
import { ArrowLeftRight, Palette, RotateCcw } from "../../../../../vendor/lucide-react";
import { PANEL_PALETAS } from "../../../panelesDashboard";
import { editarDocumento } from "../../datos/editarDocumento";
import {
  coloresDeLista,
  conColorDeOpcion,
  conListasInvertidas,
  conMuestrasEnListas,
  listasDeLaFuente,
  listasDelAlcance,
  sinColoresDeListas,
  tieneColoresPropios,
  type AlcanceDeColor,
  type ListaDeOpciones,
} from "../../modelo/paletas";
import { capasDe, conCapa } from "../../modelo/bases";
import type { FuenteDelTablero, PaletasDeBase, Tablero } from "../../modelo/tipos";
import { useCapasVigentes } from "../../estado/baseVigente";
import { Segmentado } from "../controles/Segmentado";
import { VISTAS_DE_COLOR, type VistaDeColor } from "./colorimetria";
import { HerramientasDeColor } from "./HerramientasDeColor";
import { MaquetaDeColores } from "./MaquetaDeColores";
import { OpcionDeColor } from "./OpcionDeColor";
import { pintura, textoDelAlcance } from "./presentacion";
import { useColoresStore } from "./useColoresStore";
import "../controles/controles.css";
import "./colores.css";

const ALCANCES: readonly (readonly [AlcanceDeColor, string])[] = [
  ["lista", "Esta lista"],
  ["tipo", "Mismo tipo"],
  ["tablero", "Todo el tablero"],
];

function Franja({ pinturas }: { pinturas: readonly string[] }) {
  return (
    <span className="tablero-colores-franja" aria-hidden="true">
      {pinturas.map((p, i) => <i key={`${p}-${i}`} style={{ "--tb-color": p } as CSSProperties} />)}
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
  const { elegida, elegir, alcance, ponerAlcance, vista, ponerVista } = useColoresStore();
  const listas = fuente ? listasDeLaFuente(fuente, capas.escalas) : [];
  const lista = listas.find((l) => l.lista === elegida) ?? listas[0] ?? null;
  const colores = lista ? coloresDeLista(capas.paletas, lista.lista, lista.opciones, lista.escala) : {};
  const destino = lista ? listasDelAlcance(listas, lista, alcance) : [];
  const conPropios = destino.some((l) => tieneColoresPropios(capas.paletas, l.lista));
  const editar = (cambiar: (p: PaletasDeBase) => PaletasDeBase) =>
    editarDocumento((d) => conCapa(d, capas.base_datos, "paletas", cambiar(capasDe(d, capas.base_datos).paletas)));
  const alcanceTexto = lista ? textoDelAlcance(listas, lista, alcance) : null;

  return (
    <Dialog panel={PANEL_PALETAS} size="lg" alto="fijo" title="Colores por lista" icon={<Palette size={18} aria-hidden="true" />}>
      {!lista ? (
        <p className="tablero-colores-vacio">El estudio no tiene listas de opciones con dos o más opciones.</p>
      ) : (
        <div className="tablero-colores" data-qa-geometry-group="tablero/colores" data-qa-geometry-contract="intrinsic">
          {/* Tres columnas de un diálogo de alto fijo, cada una con su scroll: el vacío bajo una lista corta es de su columna (C3). */}
          <nav className="tablero-colores-col tablero-colores-indice" aria-label="Listas de opciones" data-qa-geometry-capacity="owned">
            <h3 className="tablero-colores-rotulo">{`${listas.length} ${listas.length === 1 ? "lista" : "listas"}`}</h3>
            <ul className="tablero-colores-listas" data-qa-geometry-group="tablero/colores/listas" data-qa-geometry-contract="intrinsic">
              {listas.map((l) => {
                const c = coloresDeLista(capas.paletas, l.lista, l.opciones, l.escala);
                const activa = l.lista === lista.lista;
                return (
                  <TarjetaAccionable key={l.lista} as="li" variante="fila" seleccionada={activa} className="tablero-colores-lista">
                    <AccionPrincipal className="tablero-accion" aria-current={activa ? "true" : undefined} onClick={() => elegir(l.lista)}>
                      <strong>{nombreDeLista(l)}</strong>
                    </AccionPrincipal>
                    <small>{textoDePreguntas(l.preguntas.length, l.opciones.length)}</small>
                    <Franja pinturas={l.opciones.map((o) => pintura(c[o.codigo], vista))} />
                  </TarjetaAccionable>
                );
              })}
            </ul>
          </nav>

          <section className="tablero-colores-col tablero-colores-detalle" aria-labelledby="tablero-colores-titulo" data-qa-geometry-capacity="owned">
            <header className="tablero-colores-cab">
              <div className="tablero-colores-cab-textos">
                <h3 id="tablero-colores-titulo" className="tablero-colores-titulo" title={nombreDeLista(lista)}>{nombreDeLista(lista)}</h3>
                <p className="tablero-colores-sub">{textoDePreguntas(lista.preguntas.length, lista.opciones.length)}</p>
              </div>
              <label className="tablero-colores-vista">
                <span>Vista</span>
                <PulsoSelect
                  size="sm"
                  ariaLabel="Vista de los colores"
                  value={vista}
                  onValueChange={(v) => ponerVista(v as VistaDeColor)}
                  options={VISTAS_DE_COLOR.map(([value, label]) => ({ value, label }))}
                />
              </label>
            </header>
            <PulsoField label="Alcance" group>
              <Segmentado valor={alcance} opciones={ALCANCES} alCambiar={ponerAlcance} etiqueta="Alcance de los colores" />
            </PulsoField>
            <p className="tablero-colores-alcance" aria-live="polite">{alcanceTexto ?? ""}</p>
            <div className="tablero-colores-previa">
              <MaquetaDeColores colores={lista.opciones.map((o) => pintura(colores[o.codigo], vista))} escala={lista.escala} />
            </div>
            <ul className="tablero-colores-opciones" aria-label="Opciones de la lista" data-qa-geometry-group="tablero/colores/opciones" data-qa-geometry-contract="intrinsic">
              {lista.opciones.map((o) => (
                <OpcionDeColor
                  key={o.codigo}
                  nombre={o.etiqueta || o.codigo}
                  color={colores[o.codigo]}
                  fuera={lista.escala && o.no_sustantiva === true}
                  vista={vista}
                  alElegir={(hex) => editar((p) => conColorDeOpcion(p, lista.lista, o.codigo, hex))}
                />
              ))}
            </ul>
            <div className="tablero-colores-acciones">
              <PulsoButton variant="secondary" size="sm" onClick={() => editar((p) => conListasInvertidas(p, destino))}>
                <ArrowLeftRight size={14} aria-hidden="true" />
                Invertir
              </PulsoButton>
              <PulsoButton
                variant="secondary"
                size="sm"
                aria-disabled={conPropios ? undefined : true}
                ayuda={conPropios ? undefined : "Ya usa los colores de partida."}
                onClick={() => conPropios && editar((p) => sinColoresDeListas(p, destino))}
              >
                <RotateCcw size={14} aria-hidden="true" />
                Restablecer
              </PulsoButton>
            </div>
          </section>

          <HerramientasDeColor
            lista={lista}
            colores={colores}
            aplicar={(muestras) => editar((p) => conMuestrasEnListas(p, destino, muestras))}
          />
        </div>
      )}
    </Dialog>
  );
}

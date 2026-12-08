// Paleta sobria (port de `renderPaleta`, `ficha`, `fichaSola` y `filtrarPaleta`): una ficha de una línea por pieza
// con su forma y su nombre corto, el "?" de ayuda en una columna a la derecha y las preguntas del formulario como
// piezas. Nada preparado: sin sugeridas ni atajos (brújula).
import { forwardRef, useEffect, useId, type CSSProperties } from "react";
import { Popover } from "../../../../../components/Popover";
import { Search } from "../../../../../vendor/lucide-react";
import type { ApiModelo, ClavePieza, ContextoArmador, PreguntaArmador } from "../tipos";
import { Ayuda, CLASE_VENTANA_AYUDA, ubicarAyuda } from "./Ayuda";
import { TipoIcono } from "./Desplegable";
import { sinTildes, tonoTipo } from "./opciones";
import { Forma } from "./Pieza";
import { esMetadato, typeLabelAutomatico } from "./paletaAutomaticos";

const VISIBLES = 6;

type Props = {
  modelo: ApiModelo;
  ctx: ContextoArmador;
  buscar: string;
  verPreguntas: boolean;
  destino: string;
  aviso: boolean;
  papelera: boolean;
  ayuda: ClavePieza | null;
  onBuscar: (t: string) => void;
  onVerPreguntas: () => void;
  onPieza: (k: ClavePieza) => void;
  onPregunta: (nombre: string) => void;
  /** Abre la ayuda de una pieza o la cierra (`null`). */
  onAyuda: (k: ClavePieza | null) => void;
};

const coincide = (q: string, texto: string) => !q || q.split(/\s+/).every((p) => texto.includes(p));

export const Paleta = forwardRef<HTMLElement, Props>(function Paleta(p, ref) {
  const { modelo, ctx } = p;
  const base = useId();
  const q = sinTildes(p.buscar).trim();
  const resp = ctx.modo === "restriccion";
  const nombreDe = (k: ClavePieza) => (k === "resp" && resp ? "la respuesta" : modelo.PIEZAS[k]?.nombre ?? k);
  const grupos = modelo.gruposDePaleta(ctx)
    .map((g) => ({ ...g, piezas: g.piezas.filter((k) => modelo.PIEZAS[k] && coincide(q, sinTildes(`${nombreDe(k)} ${modelo.PIEZAS[k].sinonimos}`))) }))
    .filter((g) => g.piezas.length > 0);
  // Inicio, fin, dispositivo y usuario los registra el teléfono: van al final, en su grupo, con su nombre y no con el
  // código (hallazgo 27, 2026-12-08: abrían la lista con start, end, deviceid y username).
  const otras = ctx.preguntas.filter((pr) => pr.nombre !== ctx.actual.nombre);
  const preguntas = otras.filter((pr) => !esMetadato(pr.tipo));
  const automaticos = otras.filter((pr) => esMetadato(pr.tipo));
  const pregFiltradas = preguntas.filter((pr) => coincide(q, sinTildes(`${pr.enunciado} ${pr.nombre}`)));
  const autoFiltrados = automaticos.filter((pr) => coincide(q, sinTildes(`${pr.enunciado} ${pr.nombre} ${typeLabelAutomatico(pr.tipo)} automatico`)));
  const verTodas = !!q || p.verPreguntas;
  const pregVisibles = verTodas ? pregFiltradas : pregFiltradas.slice(0, VISIBLES);
  const total = grupos.reduce((a, g) => a + g.piezas.length, 0) + pregFiltradas.length + autoFiltrados.length;
  // Si la búsqueda deja fuera la ficha cuya ayuda está abierta, la ayuda se cierra: no queda abierta sin ventana ni
  // vuelve a abrirse sola cuando la ficha reaparece.
  const ayudaVisible = !p.ayuda || grupos.some((g) => g.piezas.includes(p.ayuda as ClavePieza));
  const { onAyuda } = p;
  useEffect(() => { if (!ayudaVisible) onAyuda(null); }, [ayudaVisible, onAyuda]);

  const ficha = (k: ClavePieza) => {
    const sp = modelo.PIEZAS[k];
    const nombre = nombreDe(k);
    const tieneAyuda = !!modelo.AYUDA[k];
    const sola = k === "resp" && resp ? (
      <button type="button" draggable className="preg-fila ficha-preg" style={{ "--t": tonoTipo(ctx.actual.tipo) } as CSSProperties}
        data-pieza="resp" aria-label="Pregunta: la respuesta de esta pregunta"
        onClick={() => p.onPieza(k)}>
        <TipoIcono tipo={ctx.actual.tipo} /><span>la respuesta</span>
      </button>
    ) : (
      <button type="button" draggable className={`muestra ficha c-${sp.categoria}`} data-silueta={sp.forma} data-pieza={k}
        aria-label={`${sp.forma === "condicion" ? "Condición" : "Valor"}: ${nombre}`}
        onClick={() => p.onPieza(k)}>
        <Forma /><span>{nombre}</span>
      </button>
    );
    return (
      <div className="ficha-fila" key={k}>
        {sola}
        {tieneAyuda && (
          // La ventana es el Popover del kit: el foco entra al abrir y vuelve a este "?" con Escape. Solo cierra la ayuda
          // si es la suya: la ventana que sale tras abrir otra pide cerrarse al reubicarse y no debe cerrar la nueva.
          <Popover open={p.ayuda === k} onOpenChange={(abrir) => { if (abrir) p.onAyuda(k); else if (p.ayuda === k) p.onAyuda(null); }} posicionar={ubicarAyuda}
            enfocarPanel ariaLabel={`Ayuda: ${nombre}`} className={CLASE_VENTANA_AYUDA}
            trigger={<button type="button" className="ayuda-btn" data-ayuda={k} aria-label={`Ayuda: ${nombre}`} title="Ayuda">?</button>}>
            <Ayuda modelo={modelo} ctx={ctx} k={k} />
          </Popover>
        )}
      </div>
    );
  };

  const filaPregunta = (pr: PreguntaArmador) => {
    const rotulo = pr.enunciado || (esMetadato(pr.tipo) ? typeLabelAutomatico(pr.tipo) : pr.nombre);
    return (
      <button key={pr.nombre} type="button" draggable className="preg-fila ficha-preg muestra-envio" style={{ "--t": tonoTipo(pr.tipo) } as CSSProperties}
        data-pieza={`preg:${pr.nombre}`} title={`${rotulo} (${pr.nombre})`} aria-label={`Pregunta: ${rotulo}`}
        onClick={() => p.onPregunta(pr.nombre)}>
        <TipoIcono tipo={pr.tipo} /><span>{rotulo}</span>
      </button>
    );
  };

  return (
    <aside ref={ref} className={`paleta vidrio${p.papelera ? " papelera" : ""}`} aria-label="Bloques" data-paleta=""
      data-qa-geometry-group="xlsform/armador-paleta" data-qa-geometry-contract="intrinsic" data-qa-geometry-member="">
      <div className="panel__cab"><h2>Bloques</h2></div>
      <div className="paleta__busca">
        <Search aria-hidden="true" />
        <input type="search" placeholder="Buscar" value={p.buscar} aria-label="Buscar bloques" autoComplete="off"
          onChange={(e) => p.onBuscar(e.target.value)} />
      </div>
      <p className={`destino${p.aviso ? " destino--aviso" : ""}`} aria-live="polite">{p.destino}</p>
      <div className="paleta__cuerpo">
        {grupos.map((g) => (
          <section key={g.categoria} className={`c-${g.categoria}`} data-seccion={g.categoria} aria-labelledby={`${base}-g-${g.categoria}`} data-qa-geometry-member="">
            <h3 id={`${base}-g-${g.categoria}`}>{g.titulo}</h3>
            <div className="piezas" data-qa-geometry-group={`xlsform/armador-paleta/${g.categoria}`} data-qa-geometry-contract="intrinsic">{g.piezas.map(ficha)}</div>
          </section>
        ))}
        {pregFiltradas.length > 0 && (
          <section className="c-pregunta" data-seccion="preguntas" aria-labelledby={`${base}-g-preguntas`} data-qa-geometry-member="">
            <h3 id={`${base}-g-preguntas`}>Preguntas del formulario</h3>
            <div className="piezas piezas--preg" data-qa-geometry-group="xlsform/armador-paleta/preguntas" data-qa-geometry-contract="intrinsic">{pregVisibles.map(filaPregunta)}</div>
            {!q && preguntas.length > VISIBLES && (
              <button type="button" className="ver-mas" onClick={p.onVerPreguntas}>{p.verPreguntas ? "Ver menos" : `Ver las ${preguntas.length}`}</button>
            )}
          </section>
        )}
        {autoFiltrados.length > 0 && (
          <section className="c-pregunta" data-seccion="automaticos" aria-labelledby={`${base}-g-automaticos`} data-qa-geometry-member="">
            <h3 id={`${base}-g-automaticos`}>Datos automáticos</h3>
            <div className="piezas piezas--preg" data-qa-geometry-group="xlsform/armador-paleta/automaticos" data-qa-geometry-contract="intrinsic">{autoFiltrados.map(filaPregunta)}</div>
          </section>
        )}
        {q && total === 0 && <p className="sin-resultados">Ningún bloque coincide con la búsqueda.</p>}
      </div>
    </aside>
  );
});

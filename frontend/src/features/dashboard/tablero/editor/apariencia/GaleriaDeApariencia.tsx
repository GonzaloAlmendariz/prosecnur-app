/**
 * Formato del tablero: la galería que ocupa la columna del inspector (`?panel=apariencia`). El lienzo queda a la vista
 * y es la vista previa: al pasar el puntero o el foco por un formato o una paleta, la página se pinta con él sin
 * guardar nada; al elegirlo se aplica al documento (se deshace con Ctrl+Z) y vale igual en la Vista previa, al
 * presentar y en el tablero publicado.
 *
 * Tres decisiones, en el orden en que pesan: el formato (un paquete de marco, letra y colores), el modo claro u
 * oscuro y la paleta de los datos. Debajo, los avisos de buenas prácticas sobre lo elegido.
 *
 * Teclado: cada grupo es un `radiogroup` con una sola parada de Tab; las flechas recorren y muestran la vista previa,
 * Intro o Espacio eligen, Esc vuelve al inspector del tablero.
 */

import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { ArrowLeft, Check } from "../../../../../vendor/lucide-react";
import { editarDocumento } from "../../datos/editarDocumento";
import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { atributosDeTema, conModoDeTema, modoDelTema, MODOS_DE_TEMA, type ModoDeTema } from "../../lector/publicado/temaDelTablero";
import type { FuenteDelTablero, Tablero } from "../../modelo/tipos";
import { Segmentado } from "../controles/Segmentado";
import { LogosDelTablero } from "../inspector/LogosDelTablero";
import { AvisosDeApariencia } from "./AvisosDeApariencia";
import {
  conFormato,
  conPaleta,
  FORMATOS_DE_TABLERO,
  formatosPorGrupo,
  formatoVigente,
  PALETAS_DE_TABLERO,
  paletaVigente,
  type FormatoDeTablero,
  type PaletaDeTablero,
} from "./catalogo";
import { PALETA_DEL_FORMATO } from "../../modelo/atributosDeFormato";
import { MiniaturaDeFormato } from "./MiniaturaDeFormato";
import { usePreviaDeApariencia } from "./usePreviaDeApariencia";
import "./apariencia.css";

/** Espera antes de pintar la vista previa: cruzar la galería con el puntero no hace parpadear el lienzo. */
const ESPERA_DE_PREVIA_MS = 90;

type Opcion = { id: string; rotulo: string; tema: Tablero["tema"]; grupo?: string; descripcion?: string };

/**
 * Un grupo de opciones con vista previa: tabindex itinerante, flechas que recorren, Intro o Espacio que eligen y la
 * vista previa al apuntar o enfocar. `dibujar` pinta cada opción; el contenedor pone el rol y el estado.
 */
function GrupoConPrevia({
  etiqueta,
  opciones,
  vigente,
  alElegir,
  dibujar,
  className,
}: {
  etiqueta: string;
  opciones: readonly Opcion[];
  vigente: string;
  alElegir: (id: string) => void;
  dibujar: (o: Opcion, elegida: boolean) => ReactNode;
  className: string;
}) {
  const mostrar = usePreviaDeApariencia((s) => s.mostrar);
  const quitar = usePreviaDeApariencia((s) => s.quitar);
  const espera = useRef<number | null>(null);
  const [activa, setActiva] = useState(vigente);
  const botones = useRef(new Map<string, HTMLButtonElement>());
  useEffect(() => setActiva(vigente), [vigente]);
  useEffect(() => () => { if (espera.current !== null) window.clearTimeout(espera.current); }, []);

  const probar = (o: Opcion) => {
    if (espera.current !== null) window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => {
      espera.current = null;
      if (o.id === vigente) quitar();
      else mostrar({ tema: o.tema, rotulo: o.rotulo });
    }, ESPERA_DE_PREVIA_MS);
  };
  const soltar = () => {
    if (espera.current !== null) window.clearTimeout(espera.current);
    espera.current = null;
    quitar();
  };
  const alTeclear = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = opciones.findIndex((o) => o.id === activa);
    const paso = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    let destino = -1;
    if (paso) destino = (i + paso + opciones.length) % opciones.length;
    else if (e.key === "Home") destino = 0;
    else if (e.key === "End") destino = opciones.length - 1;
    if (destino < 0) return;
    e.preventDefault();
    const o = opciones[destino];
    setActiva(o.id);
    botones.current.get(o.id)?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={etiqueta}
      className={className}
      onKeyDown={alTeclear}
      onPointerLeave={soltar}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) soltar();
      }}
    >
      {opciones.map((o, i) => {
        const elegida = o.id === vigente;
        const abreGrupo = o.grupo !== undefined && o.grupo !== opciones[i - 1]?.grupo;
        return (
          <Fragment key={o.id}>
          {abreGrupo ? <span className="tablero-apa-grupo-tit" aria-hidden="true">{o.grupo}</span> : null}
          <button
            ref={(el) => {
              if (el) botones.current.set(o.id, el);
              else botones.current.delete(o.id);
            }}
            type="button"
            role="radio"
            aria-checked={elegida}
            tabIndex={o.id === activa ? 0 : -1}
            className="tablero-apa-opcion"
            title={o.descripcion}
            data-elegida={elegida ? "si" : undefined}
            onPointerEnter={() => probar(o)}
            onFocus={() => {
              setActiva(o.id);
              probar(o);
            }}
            onClick={() => {
              soltar();
              alElegir(o.id);
            }}
          >
            {dibujar(o, elegida)}
          </button>
          </Fragment>
        );
      })}
    </div>
  );
}

export type GaleriaDeAparienciaProps = {
  tablero: Tablero;
  fuente: FuenteDelTablero | null;
  /** Vuelve al inspector del tablero (retira `?panel=apariencia`). */
  alCerrar: () => void;
  /** Marca del panel direccionable para el QA (`data-pulso-panel`). */
  panelProps: Record<string, string>;
};

export function GaleriaDeApariencia({ tablero, fuente, alCerrar, panelProps }: GaleriaDeAparienciaProps) {
  const quitar = usePreviaDeApariencia((s) => s.quitar);
  const formatos = FORMATOS_DE_TABLERO;
  const paletas = PALETAS_DE_TABLERO;
  const tema = tablero.tema;
  const formato = formatoVigente(tema).id;
  const paleta = paletaVigente(tema).id;
  const paletaDelFormato = PALETA_DEL_FORMATO[formato];
  const modo = modoDelTema(tema);
  const titulo = tablero.identidad.titulo || "Tablero sin título";
  const [aviso, setAviso] = useState("");

  // Al abrir, el foco va al formato en uso; al cerrar (Volver, Esc o la dirección) el lienzo vuelve a su tema y el
  // foco al botón que abrió la galería.
  const raiz = useRef<HTMLDivElement | null>(null);
  // Elegir un bloque en el lienzo cierra la galería: la columna pasa al inspector de ese bloque.
  const cerrarAlElegir = useRef(alCerrar);
  cerrarAlElegir.current = alCerrar;
  useEffect(
    () =>
      useSeleccionStore.subscribe((s, antes) => {
        if (s.ids.length && !antes.ids.length) cerrarAlElegir.current();
      }),
    [],
  );
  useEffect(() => {
    raiz.current?.querySelector<HTMLElement>('[role="radio"][tabindex="0"]')?.focus({ preventScroll: true });
    return () => quitar();
  }, [quitar]);

  const porId = (id: string) => formatos.find((f) => f.id === id) as FormatoDeTablero;
  // Un solo grupo de radios para todos los formatos (las flechas cruzan de una familia a otra); el rótulo de cada
  // familia se dibuja delante de su primer formato cuando hay más de una.
  const variasFamilias = formatosPorGrupo(formatos).length > 1;
  const opcionesDeFormato: Opcion[] = formatosPorGrupo(formatos).flatMap((g) =>
    g.formatos.map((f) => ({ id: f.id, rotulo: `Formato ${f.nombre}`, tema: conFormato(tema, f.id), grupo: variasFamilias ? g.grupo : undefined, descripcion: f.descripcion })),
  );
  const opcionesDePaleta: Opcion[] = paletas.map((p) => ({ id: p.id, rotulo: `Paleta ${p.nombre}`, tema: conPaleta(tema, p.id), descripcion: p.descripcion }));

  const cerrar = () => {
    usePreviaDeApariencia.getState().marcarRegreso(true);
    alCerrar();
  };
  const elegirFormato = (id: string) => {
    const f = porId(id);
    editarDocumento((d) => ({ ...d, tema: conFormato(d.tema, f.id) }));
    setAviso(`Formato ${f.nombre} aplicado.`);
  };
  const elegirPaleta = (id: string) => {
    const p = paletas.find((x) => x.id === id) as PaletaDeTablero;
    editarDocumento((d) => ({ ...d, tema: conPaleta(d.tema, id) }));
    setAviso(`Paleta ${p.nombre} aplicada.`);
  };
  const ponerModo = (m: ModoDeTema) => editarDocumento((d) => ({ ...d, tema: conModoDeTema(d.tema, m) }));

  return (
    <div
      ref={raiz}
      className="tablero-apa"
      {...panelProps}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || e.defaultPrevented) return;
        e.preventDefault();
        e.stopPropagation();
        cerrar();
      }}
    >
      <header className="tablero-insp-cab tablero-apa-cab">
        <PulsoButton variant="secondary" size="sm" className="tablero-apa-volver" onClick={cerrar} aria-label="Volver al inspector del tablero">
          <ArrowLeft size={14} aria-hidden="true" />
          Tablero
        </PulsoButton>
        <strong className="tablero-insp-cab-tit">Formato del tablero</strong>
      </header>
      <div className="tablero-insp-cuerpo tablero-apa-cuerpo" data-qa-geometry-group="tablero/inspector/apariencia" data-qa-geometry-contract="intrinsic">
        <p className="tablero-apa-ayuda">Pasa el puntero por una opción para verla en la página; haz clic para aplicarla. La cabecera y las pestañas del formato se ven en Vista previa.</p>
        <section className="tablero-apa-sec" aria-labelledby="tablero-apa-formatos">
          <h3 id="tablero-apa-formatos" className="tablero-apa-tit">Formato</h3>
          <GrupoConPrevia
            etiqueta="Formato del tablero"
            opciones={opcionesDeFormato}
            vigente={formato}
            alElegir={elegirFormato}
            className="tablero-apa-formatos"
            dibujar={(o, elegida) => {
              const f = porId(o.id);
              return (
                <>
                  <MiniaturaDeFormato tema={o.tema} titulo={titulo} />
                  <span className="tablero-apa-textos">
                    <span className="tablero-apa-nombre">
                      <span className="tablero-apa-nombre-texto">{f.nombre}</span>
                      {elegida ? <Check className="tablero-apa-marca" size={13} strokeWidth={2.5} aria-hidden="true" /> : null}
                    </span>
                    <span className="tablero-apa-desc">{f.descripcion}</span>
                  </span>
                </>
              );
            }}
          />
        </section>
        <section className="tablero-apa-sec" aria-labelledby="tablero-apa-modo">
          <h3 id="tablero-apa-modo" className="tablero-apa-tit">Modo</h3>
          <Segmentado valor={modo} opciones={MODOS_DE_TEMA} alCambiar={ponerModo} etiqueta="Modo del tablero" />
        </section>
        <section className="tablero-apa-sec" aria-labelledby="tablero-apa-paletas">
          <h3 id="tablero-apa-paletas" className="tablero-apa-tit">Paleta de los datos</h3>
          <GrupoConPrevia
            etiqueta="Paleta de los datos"
            opciones={opcionesDePaleta}
            vigente={paleta}
            alElegir={elegirPaleta}
            className="tablero-apa-paletas"
            dibujar={(o, elegida) => {
              const p = paletas.find((x) => x.id === o.id) as PaletaDeTablero;
              return (
                <>
                  <span className="tablero-apa-franja" aria-hidden="true" {...atributosDeTema(o.tema)}>
                    {p.tokens.map((t) => (
                      <i key={t} style={{ background: `var(${t})` }} />
                    ))}
                  </span>
                  <span className="tablero-apa-nombre">
                    <span className="tablero-apa-nombre-texto">{p.nombre}</span>
                    {elegida ? <Check className="tablero-apa-marca" size={13} strokeWidth={2.5} aria-hidden="true" /> : null}
                  </span>
                  {p.id === paletaDelFormato ? <span className="tablero-apa-desc">La del formato</span> : null}
                </>
              );
            }}
          />
        </section>
        {/* El logo es parte del formato: cada uno lo pone en su cabecera (en una placa clara sobre las bandas). Sin logo,
            el tablero publicado no deja hueco; aquí se ve el lugar para añadirlo. */}
        <LogosDelTablero tablero={tablero} />
        <AvisosDeApariencia tablero={tablero} fuente={fuente} />
        <p className="tb-solo-lector" role="status">
          {aviso}
        </p>
      </div>
    </div>
  );
}

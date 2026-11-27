/**
 * Columna derecha de Colores por lista (prototipo, `tb-col-derecha`): tres pestañas para elegir de dónde sale la
 * paleta que se aplica a la lista abierta (o a las de su alcance). Biblioteca, las paletas de datos de la casa;
 * Generador, las que salen de un color base o de una imagen; Degradado, una rampa entre dos o tres colores.
 */

import { useId } from "react";
import { GlidingTabList } from "../../../../../components/GlidingTabList";
import {
  muestrasDePaleta,
  opcionesEnRampa,
  PALETAS,
  TIPOS_DE_PALETA,
  tipoDePartida,
  type ColorDeDatos,
  type ListaDeOpciones,
  type TipoDePaleta,
} from "../../modelo/paletas";
import { DegradadoDeLista } from "./DegradadoDeLista";
import { GeneradorDePaletas } from "./GeneradorDePaletas";
import { pintura } from "./presentacion";
import { TarjetaDePaleta } from "./TarjetaDePaleta";
import { useColoresStore, type HerramientaDeColor } from "./useColoresStore";

const HERRAMIENTAS: readonly (readonly [HerramientaDeColor, string])[] = [
  ["biblioteca", "Biblioteca"],
  ["generador", "Generador"],
  ["degradado", "Degradado"],
];

/** Las paletas de la casa que van de un extremo a otro; la del tablero, azules y categórica no tienen orden. */
const ORDENADAS: ReadonlySet<TipoDePaleta> = new Set(["escala", "secuencial", "divergente"]);

export type HerramientasDeColorProps = {
  lista: ListaDeOpciones;
  colores: Record<string, ColorDeDatos>;
  aplicar: (muestras: (k: number) => readonly string[]) => void;
};

function BibliotecaDePaletas({ lista, aplicar }: Pick<HerramientasDeColorProps, "lista" | "aplicar">) {
  const vista = useColoresStore((s) => s.vista);
  const k = opcionesEnRampa(lista).length;
  const partida = tipoDePartida(lista.escala, k, lista.ordinal);
  return (
    <ul className="tablero-colores-tarjetas" data-qa-geometry-group="tablero/colores/biblioteca" data-qa-geometry-contract="equal">
      {TIPOS_DE_PALETA.map((t) => {
        const muestras = muestrasDePaleta(t, k);
        return (
          <TarjetaDePaleta
            key={t}
            nombre={PALETAS[t].nombre}
            uso={t === partida ? `${PALETAS[t].uso}, de partida` : PALETAS[t].uso}
            colores={muestras.map((c) => c.hex)}
            pinturas={muestras.map((c) => pintura(c, vista))}
            ordenada={ORDENADAS.has(t)}
            alAplicar={() => aplicar((n) => muestrasDePaleta(t, n).map((c) => c.hex))}
          />
        );
      })}
    </ul>
  );
}

export function HerramientasDeColor({ lista, colores, aplicar }: HerramientasDeColorProps) {
  const herramienta = useColoresStore((s) => s.herramienta);
  const usar = useColoresStore((s) => s.usarHerramienta);
  const id = useId();
  const idPanel = `${id}-panel`;
  return (
    <section className="tablero-colores-col tablero-colores-herramientas" aria-label="Paletas" data-qa-geometry-capacity="owned">
      <GlidingTabList
        className="tablero-seg tablero-colores-pestanas"
        role="tablist"
        aria-label="Herramientas de color"
        activeKey={herramienta}
        onRovingKeyChange={(k) => usar(k as HerramientaDeColor)}
      >
        {HERRAMIENTAS.map(([clave, nombre]) => (
          <button
            key={clave}
            type="button"
            role="tab"
            className={`tablero-insp-pestana${herramienta === clave ? " is-activa" : ""}`}
            id={`${id}-${clave}`}
            data-gliding-key={clave}
            aria-selected={herramienta === clave}
            aria-controls={idPanel}
            tabIndex={herramienta === clave ? 0 : -1}
            onClick={() => usar(clave)}
          >
            {nombre}
          </button>
        ))}
      </GlidingTabList>
      <div className="tablero-colores-zona" role="tabpanel" id={idPanel} aria-labelledby={`${id}-${herramienta}`}>
        {herramienta === "biblioteca" ? <BibliotecaDePaletas lista={lista} aplicar={aplicar} /> : null}
        {herramienta === "generador" ? <GeneradorDePaletas lista={lista} colores={colores} aplicar={aplicar} /> : null}
        {herramienta === "degradado" ? <DegradadoDeLista lista={lista} colores={colores} aplicar={aplicar} /> : null}
      </div>
    </section>
  );
}

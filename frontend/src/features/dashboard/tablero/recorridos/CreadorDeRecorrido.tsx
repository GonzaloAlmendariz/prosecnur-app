/**
 * Nuevo recorrido: un creador en dos columnas. A la izquierda, el nombre, la forma de la portada y, en "Más opciones",
 * el estilo y la paleta; debajo, los recorridos ya creados, que se abren con un clic. A la derecha, la vista previa de
 * la portada con lo elegido. El recorrido nace en blanco, solo con su portada: las escenas las arma el analista
 * (decisión R1 del 19-12, sin recorridos listos con nombre). Nada se crea hasta "Crear recorrido".
 *
 * Las formas son un grupo de radios nativos (Tab entra a la elegida y las flechas cambian). La vista previa cambia con
 * un fundido corto (`conTransicion`), sin él con movimiento reducido.
 */

import { useState } from "react";

import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { ChevronLeft, ChevronRight, Pencil, Plus } from "../../../../vendor/lucide-react";
import { FORMA_DE_PARTIDA, type FormaRecorrido } from "../modelo/formasDeRecorrido";
import { NOMBRES_DE_ESTILO } from "../modelo/maquetas";
import { nombreDeRecorridoNuevo, PATRON_DE_PARTIDA } from "../modelo/operacionesDeRecorridos";
import { NOMBRES_DE_PALETA } from "../modelo/paletasDeRecorrido";
import { PALETA_DE_PARTIDA, type EstiloRecorrido, type PaletaRecorrido, type Paso, type Recorrido } from "../modelo/tipos";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { AparienciaDePartida, FormaDePartida } from "./FormatoDePartida";
import { LaminaConCifras } from "./LaminaConCifras";
import { conTransicion } from "./previaDelFormato";
import { conTextoDelPaso, resumenDelRecorrido } from "./resumenDelRecorrido";

/** Lo que el recorrido nuevo toma del creador además de su portada: el nombre y la apariencia. */
export type FormatoNuevo = { nombre: string; forma: FormaRecorrido; estilo: EstiloRecorrido; paleta: PaletaRecorrido };

function comoRecorrido(nombre: string, portada: Paso, formato: Omit<FormatoNuevo, "nombre">): Recorrido {
  return { id: "nuevo", nombre, forma: formato.forma, estilo: formato.estilo, paleta: formato.paleta, patron: PATRON_DE_PARTIDA, publicar: true, graficos: [], pasos: [portada] };
}

const resumenDe = (r: Recorrido): string => resumenDelRecorrido(r.pasos.map(conTextoDelPaso));

export type CreadorDeRecorridoProps = {
  /** La portada con la que nace el recorrido nuevo; la vista previa la dibuja con lo elegido. */
  portada: Paso;
  /** Los recorridos que el tablero ya tiene: se abren para editarlos. */
  creados?: readonly Recorrido[];
  alCrear: (formato: FormatoNuevo) => void;
  alEditar?: (id: string) => void;
  /** Con recorridos ya creados: vuelve al último abierto. */
  alVolver?: () => void;
};

export function CreadorDeRecorrido({ portada, creados = [], alCrear, alEditar, alVolver }: CreadorDeRecorridoProps) {
  const c = useContextoDeRecorridos();
  const sugerido = nombreDeRecorridoNuevo({ recorridos: [...creados] });
  const [formato, setFormato] = useState<Omit<FormatoNuevo, "nombre">>({ forma: FORMA_DE_PARTIDA, estilo: "editorial", paleta: PALETA_DE_PARTIDA });
  const [escrito, setEscrito] = useState("");
  const [masOpciones, setMasOpciones] = useState(false);
  const cambiar = <T,>(poner: (x: T) => void) => (x: T) => conTransicion(() => poner(x), c.movimientoReducido);

  const nombreNuevo = escrito.trim() || sugerido;
  const muestra = comoRecorrido(nombreNuevo, portada, formato);
  const crear = () => alCrear({ ...formato, nombre: nombreNuevo });
  const resumenDeApariencia = `${NOMBRES_DE_ESTILO[formato.estilo]}, paleta ${NOMBRES_DE_PALETA[formato.paleta]}`;

  return (
    <Panel
      className="tablero-rec-listos"
      title="Nuevo recorrido"
      titleLevel={2}
      actions={
        alVolver ? (
          <PulsoButton variant="secondary" size="sm" onClick={alVolver}>
            <ChevronLeft size={15} aria-hidden="true" />
            Volver al recorrido
          </PulsoButton>
        ) : undefined
      }
    >
      <div className="tablero-rec-creador">
        <div className="tablero-rec-creador-opciones">
          <div className="tablero-rec-creador-paso">
            <label className="tablero-rec-creador-tit" htmlFor="tablero-rec-creador-nombre">
              <span className="tablero-rec-creador-num" aria-hidden="true">
                1
              </span>
              Nombre
            </label>
            <PulsoInput
              id="tablero-rec-creador-nombre"
              value={escrito}
              maxLength={120}
              placeholder={sugerido}
              onChange={(e) => setEscrito(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") crear();
              }}
            />
          </div>

          <div className="tablero-rec-creador-paso">
            <p className="tablero-rec-creador-tit" aria-hidden="true">
              <span className="tablero-rec-creador-num">2</span>
              Forma de la portada
            </p>
            <FormaDePartida muestra={muestra} formato={formato} alCambiar={cambiar(setFormato)} />
            <button type="button" className="tablero-rec-creador-mas" aria-expanded={masOpciones} onClick={() => setMasOpciones((x) => !x)}>
              <ChevronRight className="tablero-rec-creador-mas-flecha" size={14} aria-hidden="true" />
              <span>Más opciones</span>
              {masOpciones ? null : <span className="tablero-rec-creador-mas-res">{resumenDeApariencia}</span>}
            </button>
            {masOpciones ? <AparienciaDePartida muestra={muestra} formato={formato} alCambiar={cambiar(setFormato)} /> : null}
          </div>

          <div className="tablero-rec-creador-accion">
            <PulsoButton variant="primary" onClick={crear}>
              <Plus size={15} aria-hidden="true" />
              Crear recorrido
            </PulsoButton>
          </div>

          {creados.length && alEditar ? (
            <section className="tablero-rec-creador-creados" aria-labelledby="tablero-rec-creador-creados">
              <h3 id="tablero-rec-creador-creados" className="tablero-rec-creador-sub">
                Ya creados
              </h3>
              <ul className="tablero-rec-contenidos">
                {creados.map((r) => (
                  <li key={r.id}>
                    <button type="button" className="tablero-rec-contenido" onClick={() => alEditar(r.id)}>
                      <span className="tablero-rec-contenido-ficha" aria-hidden="true">
                        <Pencil size={15} />
                      </span>
                      <span className="tablero-rec-contenido-txt">
                        <span className="tablero-rec-contenido-nombre">{r.nombre}</span>
                        <span className="tablero-rec-contenido-detalle">{resumenDe(r)}</span>
                      </span>
                      <ChevronRight className="tablero-rec-contenido-ir" size={16} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <section className="tablero-rec-creador-vista" aria-label="Vista previa">
          <div className="tablero-rec-creador-cab">
            <h3 className="tablero-rec-creador-nombre">{muestra.nombre}</h3>
            <span className="tablero-rec-creador-detalle">Solo la portada</span>
          </div>
          <div className="tablero-rec-creador-portada" aria-hidden="true">
            <LaminaConCifras recorrido={muestra} paso={portada} indice={0} modo="mini" />
          </div>
        </section>
      </div>
    </Panel>
  );
}

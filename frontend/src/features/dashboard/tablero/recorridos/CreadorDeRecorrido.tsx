/**
 * Nuevo recorrido: un creador en dos columnas. A la izquierda, el nombre del recorrido nuevo (o uno ya creado para
 * editarlo), la forma de la portada y, en "Más opciones", el estilo y la paleta. A la derecha, la vista previa de la
 * portada con lo elegido. El recorrido nace en blanco, solo con su portada: las escenas las arma el analista
 * (decisión R1 del 19-12, sin recorridos listos con nombre). Nada se crea hasta "Crear recorrido"; uno ya creado se
 * abre con "Editar el recorrido".
 *
 * Grupos de radios nativos (Tab entra al elegido y las flechas cambian). La vista previa cambia con un fundido corto
 * (`conTransicion`), sin él con movimiento reducido.
 */

import { useId, useState } from "react";

import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoInput } from "../../../../components/PulsoInput";
import { ChevronLeft, ChevronRight, FilePlus2, Pencil, Plus, type LucideIcon } from "../../../../vendor/lucide-react";
import { FORMA_DE_PARTIDA, NOMBRES_DE_FORMA, formaDe, type FormaRecorrido } from "../modelo/formasDeRecorrido";
import { NOMBRES_DE_ESTILO } from "../modelo/maquetas";
import { nombreDeRecorridoNuevo, PATRON_DE_PARTIDA } from "../modelo/operacionesDeRecorridos";
import { NOMBRES_DE_PALETA, paletaDe } from "../modelo/paletasDeRecorrido";
import { PALETA_DE_PARTIDA, type EstiloRecorrido, type PaletaRecorrido, type Paso, type Recorrido } from "../modelo/tipos";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { AparienciaDePartida, FormaDePartida } from "./FormatoDePartida";
import { LaminaConCifras } from "./LaminaConCifras";
import { conTransicion } from "./previaDelFormato";
import { conTextoDelPaso, resumenDelRecorrido } from "./resumenDelRecorrido";

/** Lo que el recorrido nuevo toma del creador además de su portada: el nombre y la apariencia. */
export type FormatoNuevo = { nombre: string; forma: FormaRecorrido; estilo: EstiloRecorrido; paleta: PaletaRecorrido };

/** Lo elegido: el recorrido nuevo, en blanco, o uno ya creado. */
export type Contenido = { tipo: "blanco" } | { tipo: "creado"; id: string };

function comoRecorrido(nombre: string, portada: Paso, formato: Omit<FormatoNuevo, "nombre">): Recorrido {
  return { id: "nuevo", nombre, forma: formato.forma, estilo: formato.estilo, paleta: formato.paleta, patron: PATRON_DE_PARTIDA, publicar: true, graficos: [], pasos: [portada] };
}

const claveDe = (c: Contenido): string => (c.tipo === "creado" ? `creado:${c.id}` : "blanco");

const resumenDe = (r: Recorrido): string => resumenDelRecorrido(r.pasos.map(conTextoDelPaso));

export type CreadorDeRecorridoProps = {
  /** La portada con la que nace el recorrido nuevo; la vista previa la dibuja con lo elegido. */
  portada: Paso;
  /** Los recorridos que el tablero ya tiene: se pueden elegir para editarlos. */
  creados?: readonly Recorrido[];
  alCrear: (formato: FormatoNuevo) => void;
  alEditar?: (id: string) => void;
  /** Con recorridos ya creados: vuelve al último abierto. */
  alVolver?: () => void;
};

export function CreadorDeRecorrido({ portada, creados = [], alCrear, alEditar, alVolver }: CreadorDeRecorridoProps) {
  const c = useContextoDeRecorridos();
  const nombre = useId();
  const sugerido = nombreDeRecorridoNuevo({ recorridos: [...creados] });
  const [formato, setFormato] = useState<Omit<FormatoNuevo, "nombre">>({ forma: FORMA_DE_PARTIDA, estilo: "editorial", paleta: PALETA_DE_PARTIDA });
  const [escrito, setEscrito] = useState("");
  const [contenido, setContenido] = useState<Contenido>({ tipo: "blanco" });
  const [masOpciones, setMasOpciones] = useState(false);
  const cambiar = <T,>(poner: (x: T) => void) => (x: T) => conTransicion(() => poner(x), c.movimientoReducido);

  const creado = contenido.tipo === "creado" ? creados.find((r) => r.id === contenido.id) : undefined;
  const nombreNuevo = escrito.trim() || sugerido;
  const muestra: Recorrido = creado ?? comoRecorrido(nombreNuevo, portada, formato);
  const crear = () => {
    if (contenido.tipo === "creado") return alEditar?.(contenido.id);
    return alCrear({ ...formato, nombre: nombreNuevo });
  };
  const resumenDeApariencia = `${NOMBRES_DE_ESTILO[formato.estilo]}, paleta ${NOMBRES_DE_PALETA[formato.paleta]}`;

  return (
    <Panel
      className="tablero-rec-listos"
      title="Nuevo recorrido"
      titleLevel={2}
      actions={
        alVolver ? (
          <PulsoButton variant="ghost" size="sm" onClick={alVolver}>
            <ChevronLeft size={15} aria-hidden="true" />
            Volver al recorrido
          </PulsoButton>
        ) : undefined
      }
    >
      <div className="tablero-rec-creador">
        <div className="tablero-rec-creador-opciones">
          <fieldset className="tablero-rec-creador-paso">
            <legend className="tablero-rec-creador-tit">
              <span className="tablero-rec-creador-num" aria-hidden="true">
                1
              </span>
              Recorrido
            </legend>
            <div className="tablero-rec-contenidos">
              <OpcionDeContenido nombre={nombre} contenido={{ tipo: "blanco" }} elegido={contenido} icono={FilePlus2} titulo="Recorrido nuevo" detalle="Empieza en blanco, con su portada" alElegir={cambiar(setContenido)} />
            </div>
            {creados.length && alEditar ? (
              <>
                <p className="tablero-rec-creador-sub" aria-hidden="true">
                  Ya creados
                </p>
                <div className="tablero-rec-contenidos">
                  {creados.map((r) => (
                    <OpcionDeContenido
                      key={r.id}
                      nombre={nombre}
                      contenido={{ tipo: "creado", id: r.id }}
                      elegido={contenido}
                      icono={Pencil}
                      titulo={r.nombre}
                      detalle={resumenDe(r)}
                      alElegir={cambiar(setContenido)}
                    />
                  ))}
                </div>
              </>
            ) : null}
          </fieldset>

          {creado ? null : (
            <div className="tablero-rec-creador-paso">
              <p className="tablero-rec-creador-tit" aria-hidden="true">
                <span className="tablero-rec-creador-num">2</span>
                Nombre
              </p>
              <PulsoInput
                aria-label="Nombre del recorrido"
                value={escrito}
                maxLength={120}
                placeholder={sugerido}
                onChange={(e) => setEscrito(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") crear();
                }}
              />
            </div>
          )}

          {creado ? null : (
            <div className="tablero-rec-creador-paso">
              <p className="tablero-rec-creador-tit" aria-hidden="true">
                <span className="tablero-rec-creador-num">3</span>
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
          )}

          <div className="tablero-rec-creador-accion">
            <PulsoButton variant="primary" onClick={crear}>
              {creado ? <Pencil size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
              {creado ? "Editar el recorrido" : "Crear recorrido"}
            </PulsoButton>
          </div>
        </div>

        <VistaDelCreador recorrido={muestra} creado={!!creado} />
      </div>
    </Panel>
  );
}

function OpcionDeContenido(p: {
  nombre: string;
  contenido: Contenido;
  elegido: Contenido;
  icono: LucideIcon;
  titulo: string;
  detalle: string;
  alElegir: (c: Contenido) => void;
}) {
  const elegido = claveDe(p.contenido) === claveDe(p.elegido);
  const Icono = p.icono;
  return (
    <label className={`tablero-rec-contenido${elegido ? " is-elegido" : ""}`}>
      <input type="radio" className="tablero-rec-formato-radio" name={p.nombre} value={claveDe(p.contenido)} checked={elegido} onChange={() => p.alElegir(p.contenido)} />
      <Icono className="tablero-rec-contenido-icono" size={16} aria-hidden="true" />
      <span className="tablero-rec-contenido-txt">
        <span className="tablero-rec-contenido-nombre">{p.titulo}</span>
        <span className="tablero-rec-contenido-detalle">{p.detalle}</span>
      </span>
    </label>
  );
}

/** La vista previa del creador: la portada en grande y, en uno ya creado, todas sus escenas. */
function VistaDelCreador({ recorrido, creado }: { recorrido: Recorrido; creado: boolean }) {
  const portada = recorrido.pasos[0];
  return (
    <section className="tablero-rec-creador-vista" aria-label="Vista previa">
      <div className="tablero-rec-creador-cab">
        <h3 className="tablero-rec-creador-nombre">{recorrido.nombre}</h3>
        <span className="tablero-rec-creador-detalle">
          {creado
            ? `${resumenDe(recorrido)}. ${NOMBRES_DE_FORMA[formaDe(recorrido)]}, ${NOMBRES_DE_ESTILO[recorrido.estilo]}, paleta ${NOMBRES_DE_PALETA[paletaDe(recorrido)]}`
            : resumenDe(recorrido)}
        </span>
      </div>
      {portada ? (
        <div className="tablero-rec-creador-portada" aria-hidden="true">
          <LaminaConCifras recorrido={recorrido} paso={portada} indice={0} modo="mini" />
        </div>
      ) : null}
      {creado ? (
      <ol className="tablero-rec-creador-escenas" data-qa-geometry-group="tablero/recorridos-listos/escenas" data-qa-geometry-contract="equal">
        {recorrido.pasos.map((p, i) => (
          <li key={p.id} className="tablero-rec-creador-escena" data-qa-geometry-member>
            <span className="tablero-rec-creador-mini" aria-hidden="true">
              <LaminaConCifras recorrido={recorrido} paso={p} indice={i} modo="mini" />
            </span>
            <span className="tablero-rec-creador-escena-txt">
              <b>{String(i + 1).padStart(2, "0")}</b> {p.titular.trim() || "Sin titular"}
            </span>
          </li>
        ))}
      </ol>
      ) : null}
    </section>
  );
}

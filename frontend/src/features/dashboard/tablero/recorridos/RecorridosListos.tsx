/**
 * Nuevo recorrido: un creador en dos columnas. A la izquierda se elige el contenido (un recorrido listo de los que el
 * tablero permite armar, uno en blanco o uno ya creado para editarlo), la forma y, en "Más opciones", el estilo y la
 * paleta. A la derecha, la vista previa de lo que se va a crear: la portada en grande en la forma, el estilo y la paleta
 * elegidos, y todas sus escenas numeradas con su titular. Nada se crea hasta "Crear recorrido"; un recorrido ya creado
 * se abre con "Editar el recorrido".
 *
 * Grupos de radios nativos (Tab entra al elegido y las flechas cambian). La vista previa cambia con un fundido corto
 * (`conTransicion`), sin él con movimiento reducido.
 */

import { useId, useState } from "react";

import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { ChevronLeft, ChevronRight, FilePlus2, Layers, Lightbulb, ListChecks, MapPin, Pencil, Plus, Presentation, type LucideIcon } from "../../../../vendor/lucide-react";
import { FORMA_DE_PARTIDA, NOMBRES_DE_FORMA, formaDe, type FormaRecorrido } from "../modelo/formasDeRecorrido";
import { NOMBRES_DE_ESTILO } from "../modelo/maquetas";
import { PATRON_DE_PARTIDA } from "../modelo/operacionesDeRecorridos";
import { NOMBRES_DE_PALETA, paletaDe } from "../modelo/paletasDeRecorrido";
import { PALETA_DE_PARTIDA, type EstiloRecorrido, type PaletaRecorrido, type Recorrido } from "../modelo/tipos";
import { useContextoDeRecorridos } from "./contextoDeRecorridos";
import { AparienciaDePartida, FormaDePartida } from "./FormatoDePartida";
import type { ClaveDeListo, RecorridoListo } from "./laminasDePartida";
import { LaminaConCifras } from "./LaminaConCifras";
import { conTransicion } from "./previaDelFormato";
import { conTextoDelPaso, resumenDelRecorrido } from "./resumenDelRecorrido";

const ICONOS: Record<ClaveDeListo, LucideIcon> = { resumen: Presentation, secciones: Layers, territorio: MapPin, hallazgos: Lightbulb, contexto: ListChecks };

/** Lo que el recorrido nuevo toma del creador además de sus escenas. */
export type FormatoNuevo = { forma: FormaRecorrido; estilo: EstiloRecorrido; paleta: PaletaRecorrido };

/** Lo elegido como contenido: un listo, el recorrido en blanco o uno ya creado. */
export type Contenido = { tipo: "listo"; clave: ClaveDeListo } | { tipo: "blanco" } | { tipo: "creado"; id: string };

function comoRecorrido(listo: RecorridoListo, formato: FormatoNuevo): Recorrido {
  return { id: `listo-${listo.clave}`, nombre: listo.nombre, forma: formato.forma, estilo: formato.estilo, paleta: formato.paleta, patron: PATRON_DE_PARTIDA, publicar: true, graficos: [], pasos: listo.pasos };
}

const claveDe = (c: Contenido): string => (c.tipo === "listo" ? `listo:${c.clave}` : c.tipo === "creado" ? `creado:${c.id}` : "blanco");

const resumenDe = (r: Recorrido): string => resumenDelRecorrido(r.pasos.map(conTextoDelPaso));

export type RecorridosListosProps = {
  listos: readonly RecorridoListo[];
  /** Los recorridos que el tablero ya tiene: se pueden elegir para editarlos. */
  creados?: readonly Recorrido[];
  alElegir: (listo: RecorridoListo, formato: FormatoNuevo) => void;
  alBlanco: (formato: FormatoNuevo) => void;
  alEditar?: (id: string) => void;
  /** Con recorridos ya creados: vuelve al último abierto. */
  alVolver?: () => void;
};

export function RecorridosListos({ listos, creados = [], alElegir, alBlanco, alEditar, alVolver }: RecorridosListosProps) {
  const c = useContextoDeRecorridos();
  const nombre = useId();
  const [formato, setFormato] = useState<FormatoNuevo>({ forma: FORMA_DE_PARTIDA, estilo: "editorial", paleta: PALETA_DE_PARTIDA });
  const [contenido, setContenido] = useState<Contenido>(listos[0] ? { tipo: "listo", clave: listos[0].clave } : { tipo: "blanco" });
  const [masOpciones, setMasOpciones] = useState(false);
  const cambiar = <T,>(poner: (x: T) => void) => (x: T) => conTransicion(() => poner(x), c.movimientoReducido);

  const listo = contenido.tipo === "listo" ? listos.find((l) => l.clave === contenido.clave) : undefined;
  const creado = contenido.tipo === "creado" ? creados.find((r) => r.id === contenido.id) : undefined;
  // En blanco nace con una portada: la vista previa dibuja la del primer listo.
  const base = listo ?? listos[0];
  const muestra: Recorrido | null = creado ?? (base ? comoRecorrido(contenido.tipo === "blanco" ? { ...base, pasos: base.pasos.slice(0, 1) } : base, formato) : null);
  const crear = () => {
    if (contenido.tipo === "creado") return alEditar?.(contenido.id);
    if (listo) return alElegir(listo, formato);
    return alBlanco(formato);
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
              Contenido
            </legend>
            <div className="tablero-rec-contenidos">
              {listos.map((l) => {
                const Icono = ICONOS[l.clave];
                return (
                  <OpcionDeContenido
                    key={l.clave}
                    nombre={nombre}
                    contenido={{ tipo: "listo", clave: l.clave }}
                    elegido={contenido}
                    icono={Icono}
                    titulo={l.nombre}
                    detalle={resumenDelRecorrido(l.pasos.map(conTextoDelPaso))}
                    alElegir={cambiar(setContenido)}
                  />
                );
              })}
              <OpcionDeContenido nombre={nombre} contenido={{ tipo: "blanco" }} elegido={contenido} icono={FilePlus2} titulo="Recorrido en blanco" detalle="Empieza con una portada" alElegir={cambiar(setContenido)} />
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

          {creado || !muestra ? null : (
            <div className="tablero-rec-creador-paso">
              <p className="tablero-rec-creador-tit" aria-hidden="true">
                <span className="tablero-rec-creador-num">2</span>
                Forma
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

        {muestra ? <VistaDelCreador recorrido={muestra} creado={!!creado} /> : null}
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

/** La vista previa del creador: la portada en grande y todas las escenas que se van a crear (o que ya tiene). */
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
    </section>
  );
}

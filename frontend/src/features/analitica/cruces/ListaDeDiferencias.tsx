// "Diferencias entre grupos": la segunda lectura de Cruces. Una fila por respuesta que se distingue entre los grupos de
// una variable, con el par de mayor distancia. Elegir una abre su tabla con la celda marcada. No concluye nada: dice la
// prueba, los casos de cada grupo y cuántos cruces se revisaron.

import { useEffect, useMemo, useRef, type CSSProperties } from "react";

import type { CrucesPreviewRegla } from "../../../api/analitica";
import type { DiferenciaDeCruces, DiferenciasDeCruces } from "../../../api/analiticaCrucesDiferencias";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { formatoConteo, formatoConteoDe } from "../../../lib/formatoNumero";
import { GitCompareArrows } from "../../../vendor/lucide-react";
import { Segmentado } from "../ponderacion/Segmentado";
import { anchoDeBarra } from "../tablas/GrupoDeFrecuencia";
import { etiquetaSinRecodificada } from "../tablas/vistaPreviaModelo";
import {
  advertenciaDeAzar, lecturaDeDiferencia, notasDeDiferencias, ordenarDiferencias, porcentajeDeGrupo, porPregunta, puntosDe, resumenDeDiferencias,
} from "./diferenciasModelo";
import { useDiferenciasStore, type OrdenDeDiferencias } from "./diferenciasStore";

const ORDENES: { valor: OrdenDeDiferencias; rotulo: string }[] = [
  { valor: "pregunta", rotulo: "Por pregunta" },
  { valor: "tamano", rotulo: "Por tamaño" },
];

/** La recodificada lleva su distintivo, como en la lista de preguntas: la original puede salir también. */
function Pregunta({ texto }: { texto: string }) {
  const sin = etiquetaSinRecodificada(texto);
  return <>{sin}{sin === texto ? null : <>{" "}<span className="tablas-recodificada">recodificada</span></>}</>;
}

const claveDe = (d: DiferenciaDeCruces) => `${d.variable}/${d.servicio ?? ""}/${d.cruce}/${d.fila}`;

function Fila({ d, conPregunta, ultima, onAbrir }: {
  d: DiferenciaDeCruces;
  /** Por tamaño, cada fila dice su pregunta; por pregunta, la dice el grupo. */
  conPregunta: boolean;
  /** La última que se abrió. */
  ultima: boolean;
  onAbrir: (d: DiferenciaDeCruces) => void;
}) {
  return (
    <li>
      <button type="button" className="cruces-dif" data-ultima={ultima ? "" : undefined} aria-label={lecturaDeDiferencia(d)} onClick={() => onAbrir(d)}>
        <span className="cruces-dif-pregunta">
          {conPregunta ? <strong title={d.pregunta}><Pregunta texto={d.pregunta} /></strong> : null}
          <span>{conPregunta && d.servicio_etiqueta ? `${d.servicio_etiqueta}: ${d.respuesta}` : d.respuesta}</span>
        </span>
        <span className="cruces-dif-variable">
          <span title={d.cruce_etiqueta}>{d.cruce_etiqueta}</span>
          {d.otros_pares > 0 ? (
            <span className="cruces-marca">{d.otros_pares === 1 ? "1 par de grupos más" : `${formatoConteo(d.otros_pares)} pares de grupos más`}</span>
          ) : null}
        </span>
        <span className="cruces-dif-grupos">
          {[d.mayor, d.menor].map((g, k) => (
            <span key={k} className="cruces-dif-grupo" data-menor={k === 1 ? "" : undefined}>
              <span className="cruces-dif-nombre" title={g.etiqueta}>{g.etiqueta}</span>
              <span className="cruces-dif-pista">
                <i style={{ "--cruces-barra": anchoDeBarra(g.pct) } as CSSProperties} />
              </span>
              <span className="cruces-dif-pct">{porcentajeDeGrupo(g.pct)}</span>
            </span>
          ))}
        </span>
        <span className="cruces-dif-puntos">
          <strong>{puntosDe(d.puntos)}</strong>
          {d.fragil ? <span className="cruces-marca" title="El valor p ajustado está entre 0.01 y el nivel de la prueba">Frágil</span> : null}
        </span>
        <span className="cruces-dif-casos">{`${formatoConteo(d.mayor.base_n)} y ${formatoConteo(d.menor.base_n)}`}</span>
      </button>
    </li>
  );
}

export function ListaDeDiferencias({ datos, regla, ponderado, releyendo, onAbrir }: {
  datos: DiferenciasDeCruces;
  /** La regla con que se calcularon las letras de las tablas. */
  regla: CrucesPreviewRegla | null;
  ponderado: boolean;
  releyendo: boolean;
  onAbrir: (d: DiferenciaDeCruces) => void;
}) {
  const orden = useDiferenciasStore((s) => s.orden);
  const ordenar = useDiferenciasStore((s) => s.ordenar);
  const filas = useMemo(() => ordenarDiferencias(datos.diferencias, orden), [datos.diferencias, orden]);
  const marcada = useDiferenciasStore((s) => s.marcada);
  const esLaUltima = (d: DiferenciaDeCruces) => marcada !== null && marcada.variable === d.variable && marcada.servicio === d.servicio
    && marcada.cruce === d.cruce && marcada.fila === d.fila;
  // Al volver de la tabla, la lista queda en la diferencia que se abrió.
  const lista = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fila = lista.current?.querySelector<HTMLElement>("[data-ultima]");
    if (typeof fila?.scrollIntoView === "function") fila.scrollIntoView({ block: "center" });
    // Solo al abrir la lista: elegir una fila lleva a la tabla.
  }, []);
  const notas = notasDeDiferencias(datos, regla, ponderado);
  return (
    <div
      ref={lista}
      className="cruces-diferencias"
      data-qa-geometry-group="analitica/cruces-diferencias"
      data-qa-geometry-contract="intrinsic"
      aria-busy={releyendo || undefined}
      data-releyendo={releyendo ? "" : undefined}
    >
      <header className="cruces-dif-cabecera">
        <div>
          <p className="cruces-dif-resumen">{resumenDeDiferencias(datos, regla)}</p>
          {filas.length > 0 ? <p className="cruces-dif-advertencia">{advertenciaDeAzar(datos, regla)}</p> : null}
        </div>
        {filas.length > 1 ? <Segmentado etiqueta="Orden de las diferencias" valor={orden} opciones={ORDENES} onCambio={ordenar} /> : null}
      </header>
      {filas.length > 0 ? (
        <>
          <div className="cruces-dif-rotulos" aria-hidden="true">
            <span>{orden === "tamano" ? "Pregunta y respuesta" : "Respuesta"}</span><span>Variable</span><span>Grupos</span><span>Puntos</span><span>Casos</span>
          </div>
          {orden === "tamano" ? (
            <ul className="cruces-dif-lista" aria-label={formatoConteoDe(filas.length, "diferencia")}>
              {filas.map((d) => <Fila key={claveDe(d)} d={d} conPregunta ultima={esLaUltima(d)} onAbrir={onAbrir} />)}
            </ul>
          ) : porPregunta(filas).map((g) => (
            <section key={g.clave} className="cruces-dif-seccion" aria-label={g.pregunta}>
              <h4><Pregunta texto={g.pregunta} />{g.servicio ? <span className="cruces-dif-servicio">{g.servicio}</span> : null}</h4>
              <ul className="cruces-dif-lista">
                {g.filas.map((d) => <Fila key={claveDe(d)} d={d} conPregunta={false} ultima={esLaUltima(d)} onAbrir={onAbrir} />)}
              </ul>
            </section>
          ))}
        </>
      ) : (
        <EstadoVacio tamano="normal" icono={<GitCompareArrows size={20} />} titulo="Sin diferencias entre grupos" />
      )}
      <div className="cruces-dif-notas">{notas.map((n) => <p key={n}>{n}</p>)}</div>
    </div>
  );
}

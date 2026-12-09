// Columnas laterales de «Probar formulario» (M1, 2026-10-17): el recorrido por secciones a la izquierda y lo respondido
// a la derecha. Ocupan las franjas que antes quedaban vacías a los lados de la hoja. Bajo 1180 px no caben al lado:
// la cabecera muestra un botón por panel y el elegido se abre sobre la hoja (2026-12-08, antes desaparecían sin acceso).

import { useState } from "react";
import { ArrowRight, Check, ListChecks, ListOrdered } from "../../../../vendor/lucide-react";
import { stripMarkdown } from "../../helpers/markdown";
import { PanelCard, TypeIcon } from "../../kit";
import type { CalculoDado, RespuestaDada, SeccionRecorrido } from "./modeloRecorrido";
import "./panelesPrueba.css";

const ROTULO: Record<SeccionRecorrido["estado"], string> = { actual: "Aquí", hecha: "Hecha", pendiente: "Pendiente", omitida: "No aparece" };

function FilaSeccion({ s, onIr }: { s: SeccionRecorrido; onIr: (indiceVisible: number) => void }) {
  const titulo = stripMarkdown(s.titulo);
  return (
    <li data-qa-geometry-member="">
      <button type="button" className={`xfsp-sec is-${s.estado}`} disabled={s.indiceVisible === null}
        aria-current={s.estado === "actual" ? "step" : undefined} onClick={() => s.indiceVisible !== null && onIr(s.indiceVisible)}>
        <span className="xfsp-sec__marca" aria-hidden="true">{s.estado === "hecha" ? <Check size={11} /> : null}</span>
        <span className="xfsp-sec__titulo" title={titulo}>{titulo}</span>
        <span className="xfsp-sec__dato">{s.estado === "omitida" ? ROTULO.omitida : s.total ? `${s.respondidas} de ${s.total}` : ROTULO[s.estado]}</span>
      </button>
    </li>
  );
}

/** E8 (2026-10-20): la lista cuenta lo mismo que «Sección 1 de N». Las que la lógica salta van aparte, plegadas. */
export type PanelPrueba = "recorrido" | "respuestas";

const claseCol = (desplegado: boolean) => (desplegado ? "xfsp-col is-desplegado" : "xfsp-col");

export function RecorridoPrueba({ secciones, onIr, desplegado = false }: { secciones: readonly SeccionRecorrido[]; onIr: (indiceVisible: number) => void; desplegado?: boolean }) {
  const [verOmitidas, setVerOmitidas] = useState(false);
  const visibles = secciones.filter((s) => s.estado !== "omitida");
  const omitidas = secciones.filter((s) => s.estado === "omitida");
  return (
    <PanelCard title="Recorrido" meta={`${visibles.length} ${visibles.length === 1 ? "sección" : "secciones"}`} className={claseCol(desplegado)}>
      <ol className="xfsp-secciones" data-qa-geometry-group="xlsform/prueba-recorrido" data-qa-geometry-contract="intrinsic">
        {visibles.map((s) => <FilaSeccion key={s.id} s={s} onIr={onIr} />)}
      </ol>
      {omitidas.length > 0 && (
        <>
          <button type="button" className="xfsp-omitidas" aria-expanded={verOmitidas} onClick={() => setVerOmitidas((v) => !v)}>
            {omitidas.length} {omitidas.length === 1 ? "no aparece" : "no aparecen"} con estas respuestas
          </button>
          {verOmitidas && (
            <ol className="xfsp-secciones">
              {omitidas.map((s) => <FilaSeccion key={s.id} s={s} onIr={onIr} />)}
            </ol>
          )}
        </>
      )}
    </PanelCard>
  );
}

export function RespuestasPrueba({ respuestas, calculos = [], onIrPregunta, desplegado = false }: { respuestas: readonly RespuestaDada[]; calculos?: readonly CalculoDado[]; onIrPregunta?: (name: string) => void; desplegado?: boolean }) {
  return (
    <PanelCard title="Respuestas" meta={respuestas.length ? String(respuestas.length) : undefined} className={claseCol(desplegado)}>
      {respuestas.length ? (
        <ul className="xfsp-respuestas" data-qa-geometry-group="xlsform/prueba-respuestas" data-qa-geometry-contract="intrinsic">
          {respuestas.map((r, i) => (
            <li key={`${r.name}-${i}`} className="xfsp-resp" data-qa-geometry-member="">
              {/* El texto de la pregunta manda; su número va chico y el código no se muestra (2026-12-08). */}
              <span className="xfsp-resp__preg" title={r.enunciado}>
                <TypeIcon baseType={r.baseType} size={12} />
                {r.numero ? <span className="xfsp-resp__num">{r.numero}.</span> : null}
                <span className="xfsp-resp__txt">{r.enunciado}</span>
              </span>
              <span className="xfsp-resp__valor"><ArrowRight size={12} aria-hidden="true" />{r.texto}</span>
              {onIrPregunta ? <button type="button" className="xfsp-resp__ir" aria-label={`Ir a ${r.enunciado}`} onClick={() => onIrPregunta(r.name)}>Ir</button> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="xfsp-nota">Lo que respondas aparece aquí, en orden. Sirve para ver por qué una pregunta aparece o se salta.</p>
      )}
      {respuestas.length > 0 && calculos.length > 0 ? (
        <section className="xfsp-calculos" aria-label="Cálculos">
          <h4 className="xfsp-calculos__tit">Cálculos <span>{calculos.length}</span></h4>
          <ul className="xfsp-respuestas">
            {calculos.map((c) => (
              <li key={c.name} className="xfsp-resp is-calculo">
                <span className="xfsp-resp__preg" title={c.enunciado}>
                  <TypeIcon baseType="calculate" size={12} />
                  <span className="xfsp-resp__txt">{c.enunciado}</span>
                </span>
                <span className="xfsp-resp__valor"><ArrowRight size={12} aria-hidden="true" />{c.texto}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </PanelCard>
  );
}

/** Bajo 1180 px los paneles no caben al lado de la hoja: un botón por panel lo abre sobre ella. */
export function AccesosPaneles({ abierto, respondidas, onAlternar }: { abierto: PanelPrueba | null; respondidas: number; onAlternar: (panel: PanelPrueba) => void }) {
  return (
    <span className="xfsp-accesos" role="group" aria-label="Paneles de la prueba">
      <button type="button" className={abierto === "recorrido" ? "pulso-xfsim-pill is-on" : "pulso-xfsim-pill"} aria-expanded={abierto === "recorrido"}
        onClick={() => onAlternar("recorrido")}>
        <ListOrdered size={13} aria-hidden="true" /> Recorrido
      </button>
      <button type="button" className={abierto === "respuestas" ? "pulso-xfsim-pill is-on" : "pulso-xfsim-pill"} aria-expanded={abierto === "respuestas"}
        onClick={() => onAlternar("respuestas")}>
        <ListChecks size={13} aria-hidden="true" /> Respuestas{respondidas ? ` (${respondidas})` : ""}
      </button>
    </span>
  );
}

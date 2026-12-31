// Las campañas del estudio, una por renglón, con sus cinco piezas: muestra, material, responsable, fecha y Monitoreo
// (ADR 0169). Cada celda dice qué hay y lleva a donde se resuelve: su etapa de la campaña o el módulo que la decide.
//
// Contrato de Superficie: C1 cada lista es un grupo `equal` con una campaña por miembro; C2 las mismas columnas para
// todas; con una o dos campañas el renglón se amplía y cada pieza lleva su rótulo; C5 una pieza que no corresponde a la
// campaña queda en blanco.

import type { ElementType } from "react";
import { Link } from "react-router-dom";

import type { CampanaMaterial } from "../../../api/materialCampanas";
import type { PreparacionDeCampana } from "../../../api/materialPreparacion";
import { Skeleton } from "../../../components/Skeleton";
import { AlertTriangle } from "../../../vendor/lucide-react";
import type { AccionDeCampana, IdDeAccion } from "./accionesDeCampana";
import { etapasCerradasDe } from "./etapasDeMaterial";
import { MenuDeCampana } from "./MenuDeCampana";
import { ROTULO_DEL_TIPO } from "./modeloRegistro";
import { subtituloDeCampana } from "./nombreUnico";
import { ROTULO_DE_PIEZA, piezasEnPantalla, type PiezaEnPantalla } from "./piezasDeCampana";
import { ICONO_DEL_TIPO, seccionesDelTipo } from "./tiposDeCampana";
import "./portadaDeMaterial.css";

/** Con esta cantidad de campañas o menos, cada una ocupa un bloque ancho en vez de un renglón. */
const AMPLIADAS = 2;

type Props = {
  /** Las campañas por público; un grupo sin `publico` va sin título (un estudio sin públicos, o las archivadas). */
  grupos: readonly { publico: string | null; campanas: readonly CampanaMaterial[] }[];
  /** El identificador de geometría de la lista; cada público agrega el suyo. */
  grupo: string;
  /** `null` mientras se lee o si la lectura falló. */
  preparaciones: readonly PreparacionDeCampana[] | null;
  leyendo: boolean;
  hrefDe: (c: CampanaMaterial) => string;
  accionesDe: (c: CampanaMaterial) => readonly AccionDeCampana[];
  onAccion: (accion: IdDeAccion, c: CampanaMaterial) => void;
  asuntos: Record<string, string>;
  procedenciaDe: (c: CampanaMaterial) => string | null;
};

/** Solo se marca lo que pide atención: una pieza completa se lee como dato. */
function IconoDeEstado({ pieza }: { pieza: PiezaEnPantalla }) {
  if (pieza.estado === "cambio") return <AlertTriangle className="rec-prep-pieza-icono" size={14} aria-label="Requiere revisión" />;
  if (pieza.estado === "falta" || pieza.estado === "parcial") return <span className="rec-prep-pieza-icono is-punto" role="img" aria-label="Pendiente" />;
  return null;
}

function Celda({ pieza }: { pieza: PiezaEnPantalla }) {
  const contenido = (
    <>
      <span className="rec-prep-pieza-rotulo">{pieza.rotulo}</span>
      <span className="rec-prep-pieza-valor"><IconoDeEstado pieza={pieza} />{pieza.valor}</span>
      {pieza.detalle ? <span className="rec-prep-pieza-detalle">{pieza.detalle}</span> : null}
    </>
  );
  const clase = `rec-prep-pieza is-${pieza.estado}`;
  return pieza.href ? <Link className={clase} to={pieza.href}>{contenido}</Link> : <div className={clase}>{contenido}</div>;
}

/** La situación que cambia cómo se lee la campaña entera; sin ella, no se dice nada. */
function situacionDe(c: CampanaMaterial): string | null {
  if (c.archived) return "Archivada";
  if (c.fuera_del_estudio) return "Fuera del estudio";
  const etapas = seccionesDelTipo(c.tipo);
  const cerradas = etapasCerradasDe(c) ?? [];
  return etapas.length && etapas.every((e) => cerradas.includes(e.id)) ? "Cerrada" : null;
}

export function PreparacionDeCampanas({ grupos, grupo, preparaciones, leyendo, hrefDe, accionesDe, onAccion, asuntos, procedenciaDe }: Props) {
  const ampliada = grupos.reduce((n, g) => n + g.campanas.length, 0) <= AMPLIADAS;
  return (
    <div className={`rec-prep${ampliada ? " is-ampliada" : ""}`}>
      <div className="rec-prep-marco">
        <div className="rec-prep-cabeza" aria-hidden>
          <span>Campaña</span>
          {Object.values(ROTULO_DE_PIEZA).map((r) => <span key={r}>{r}</span>)}
          <span />
        </div>
        {grupos.map((g) => {
          const Nombre: ElementType = g.publico ? "h4" : "h3";
          return (
            <section key={g.publico ?? ""} aria-label={g.publico ? `Campañas de ${g.publico}` : "Campañas"}>
              {g.publico ? <h3 className="rec-prep-publico">{g.publico}</h3> : null}
              <ul className="rec-prep-lista" data-qa-geometry-group={g.publico ? `${grupo}/${g.publico}` : grupo} data-qa-geometry-contract="equal">
                {g.campanas.map((c) => {
                  const Icono = ICONO_DEL_TIPO[c.tipo];
                  const subtitulo = subtituloDeCampana(c, asuntos[c.id] ?? null);
                  const preparacion = preparaciones?.find((p) => p.id === c.id) ?? null;
                  const piezas = preparacion ? piezasEnPantalla(c, preparacion) : [];
                  const notas = [c.name.startsWith(ROTULO_DEL_TIPO[c.tipo]) ? null : ROTULO_DEL_TIPO[c.tipo], procedenciaDe(c), situacionDe(c)].filter(Boolean).join(", ");
                  return (
                    <li key={c.id} className="rec-prep-fila" data-campana={c.id} data-qa-geometry-member>
                      <div className="rec-prep-campana">
                        <span className="rec-prep-icono" aria-hidden><Icono size={ampliada ? 20 : 16} /></span>
                        <div>
                          <Nombre className="rec-prep-nombre">{c.archived ? c.name : <Link to={hrefDe(c)}>{c.name}</Link>}</Nombre>
                          <span className="rec-prep-notas">{notas}</span>
                          {ampliada && subtitulo ? <span className="rec-prep-notas">{subtitulo}</span> : null}
                        </div>
                      </div>
                      {piezas.length ? piezas.map((p) => <Celda key={p.id} pieza={p} />)
                        : leyendo && !c.archived ? Object.values(ROTULO_DE_PIEZA).map((r) => (
                          <div key={r} className="rec-prep-pieza" aria-hidden><span className="rec-prep-pieza-rotulo">{r}</span><Skeleton forma="texto" ancho="70%" /></div>
                        )) : null}
                      <div className="rec-prep-menu"><MenuDeCampana campana={c} acciones={accionesDe(c)} onAccion={onAccion} subtitulo={subtitulo} /></div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Diálogo de publicar (prototipo aprobado: `22-v15-maq-publicar-revision`, `-en-curso`, `-resultado`, `-error`,
 * `-cancelado`). Un solo diálogo recorre las fases: revisión previa, armado por tramos con su avance, resultado con
 * el archivo del kit de entregables, fallo con su causa en llano y cancelado.
 *
 * No es un panel direccionable: refleja un trabajo en curso de esta sesión, que una dirección no puede reanudar.
 * La revisión previa sí podría serlo; queda anotado para cuando se declare `panel=publicar`.
 */

import { avisoDeSinTerminar, type BloqueSinTerminar } from "../modelo/bloquesSinTerminar";
import { Dialog } from "../../../../components/Dialog";
import { ContenedorEntregable } from "../../../../components/entregables/ContenedorEntregable";
import type { Generacion } from "../../../../components/entregables/useGeneracion";
import { BarraDeAvance } from "../../../../components/BarraDeAvance";
import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { Ban, CheckCircle2, Circle, Clock, FileWarning, FolderOpen, Loader2, RotateCcw, ShieldCheck, UploadCloud, Users, XCircle } from "../../../../vendor/lucide-react";
import type { ResumenDelPaquete } from "../modelo/tipos";
import { AvisosDeRecorridos, type LaminaConAvisos } from "./AvisosDeRecorridos";
import {
  causaDelFallo,
  combinacionesDeFiltros,
  detalleDeEtapa,
  estadoDeEtapa,
  ETAPAS_DEL_ARMADO,
  fraccionDeEtapa,
  lineaDelEfecto,
  plural,
  porcentajeDelArmado,
  textoDelPeso,
  textoDelTiempo,
  type EstadoDeEtapa,
} from "./modeloPublicacion";
import { usePublicacionStore } from "./usePublicacionStore";

const TITULO: Record<string, string> = {
  revision: "Revisión antes de publicar",
  armando: "Publicando",
  resultado: "Tablero publicado",
  error: "Publicación con error",
  cancelado: "Publicación cancelada",
};

function IconoDeEtapa({ estado }: { estado: EstadoDeEtapa }) {
  if (estado === "hecha") return <CheckCircle2 size={16} aria-hidden="true" />;
  if (estado === "en_curso") return <Loader2 size={16} aria-hidden="true" className="pulso-spin" />;
  if (estado === "fallida") return <XCircle size={16} aria-hidden="true" />;
  if (estado === "cancelada") return <Ban size={16} aria-hidden="true" />;
  return <Circle size={16} aria-hidden="true" />;
}

const ESTADO_EN_PALABRAS: Record<EstadoDeEtapa, string> = { hecha: "hecha", en_curso: "en curso", pendiente: "pendiente", fallida: "con error", cancelada: "cancelada" };

function Etapas({ final }: { final: "hecho" | "fallo" | "cancelado" | null }) {
  const avance = usePublicacionStore((s) => s.avance);
  return (
    <ol className="tablero-publicacion-etapas" data-qa-geometry-group="tablero/publicacion/etapas" data-qa-geometry-contract="equal">
      {ETAPAS_DEL_ARMADO.map((e) => {
        const estado = estadoDeEtapa(e.id, avance, final);
        const detalle = detalleDeEtapa(e.id, avance);
        return (
          <li key={e.id} className="tablero-publicacion-etapa" data-estado={estado}>
            <span className="tablero-publicacion-etapa-icono"><IconoDeEtapa estado={estado} /></span>
            <span className="tablero-publicacion-etapa-texto">
              <span>{e.rotulo}</span>
              <small>{detalle ?? ESTADO_EN_PALABRAS[estado]}</small>
            </span>
            <span className="tablero-publicacion-etapa-barra">
              <BarraDeAvance etiqueta={`Avance de ${e.rotulo}`} valor={Math.round(100 * fraccionDeEtapa(e.id, avance, final))} total={100} />
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** La revisión antes de publicar: a dónde va, cuánto lleva y qué se comprobó. */
export function Revision({ resumen, sinTerminar = [] }: { resumen: ResumenDelPaquete; sinTerminar?: readonly BloqueSinTerminar[] }) {
  const pendientes = avisoDeSinTerminar(sinTerminar);
  const combinaciones = combinacionesDeFiltros(resumen);
  const filas = [
    { id: "destino", icono: <FolderOpen size={16} aria-hidden="true" />, titulo: "Destino", texto: "Carpeta o zip, junto al proyecto" },
    // Solo se dice al publicar, y solo si falta: es un asunto de la instalación, no del tablero.
    ...(resumen.viaja.visor ? [] : [{ id: "visor", icono: <FileWarning size={16} aria-hidden="true" />, titulo: "Sin página de lectura", texto: "El zip llevará los datos del tablero, sin la página que los abre: esta instalación no la incluye." }]),
    { id: "datos", icono: <ShieldCheck size={16} aria-hidden="true" />, titulo: "Datos personales", texto: "Solo cifras agregadas, sin la base ni respuestas por persona." },
    { id: "cifras", icono: <Users size={16} aria-hidden="true" />, titulo: "Base de las cifras", texto: lineaDelEfecto(resumen.efecto) },
    { id: "tiempo", icono: <Clock size={16} aria-hidden="true" />, titulo: "Tiempo estimado", texto: textoDelTiempo(resumen.segundos_estimados) },
    // Un bloque por completar llega al lector con su estado ("Sin cifra elegida"): se avisa, sin impedir publicar.
    ...(pendientes ? [{ id: "sin-terminar", icono: <FileWarning size={16} aria-hidden="true" />, titulo: pendientes.titulo, texto: pendientes.detalle, aviso: true }] : []),
  ];
  const cifras = [
    { id: "paginas", valor: resumen.paginas, rotulo: resumen.paginas === 1 ? "Página" : "Páginas" },
    { id: "bloques", valor: resumen.bloques, rotulo: resumen.bloques === 1 ? "Bloque" : "Bloques" },
    { id: "estados", valor: combinaciones, rotulo: combinaciones === 1 ? "Combinación de filtros" : "Combinaciones de filtros" },
  ];
  return (
    <div className="tablero-publicacion-revision">
      <dl className="tablero-publicacion-cifras-dialogo" data-qa-geometry-group="tablero/publicacion/revision" data-qa-geometry-contract="equal">
        {cifras.map((c) => (
          <div key={c.id}>
            <dd>{formatoConteo(c.valor)}</dd>
            <dt>{c.rotulo}</dt>
          </div>
        ))}
        <div>
          <dd>{textoDelPeso(resumen.peso_estimado_bytes)}</dd>
          <dt>Peso de los datos</dt>
        </div>
      </dl>
      <ul className="tablero-publicacion-comprobaciones">
        {filas.map((f) => (
          <li key={f.id} data-aviso={"aviso" in f && f.aviso ? "si" : undefined}>
            {f.icono}
            <span><strong>{f.titulo}</strong>{f.texto}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DialogoPublicar({ generacion, onPublicar, laminas, onIrARecorridos, sinTerminar = [] }: {
  generacion: Generacion;
  onPublicar: () => void;
  laminas: readonly LaminaConAvisos[];
  onIrARecorridos: () => void;
  /** Bloques por completar del tablero: la revisión los lista como aviso. */
  sinTerminar?: readonly BloqueSinTerminar[];
}) {
  const dialogo = usePublicacionStore((s) => s.dialogo);
  const resumen = usePublicacionStore((s) => s.resumen);
  const avance = usePublicacionStore((s) => s.avance);
  const fallo = usePublicacionStore((s) => s.fallo);
  const ultimo = usePublicacionStore((s) => s.ultimo);
  const cerrar = () => usePublicacionStore.getState().cerrarDialogo();
  const abierto = dialogo !== "cerrado";
  const estado = generacion.estado;
  const pct = porcentajeDelArmado(avance);
  const causa = fallo ? causaDelFallo(fallo.codigo, fallo.causa, resumen) : null;

  let cuerpo = null;
  let pie = null;
  if (dialogo === "revision" && resumen) {
    cuerpo = <Revision resumen={resumen} sinTerminar={sinTerminar} />;
    pie = (
      <>
        <PulsoButton variant="secondary" size="sm" onClick={cerrar}>Cancelar</PulsoButton>
        <PulsoButton variant="primary" size="sm" onClick={onPublicar}>
          <UploadCloud size={14} aria-hidden="true" />
          Publicar
        </PulsoButton>
      </>
    );
  } else if (dialogo === "armando") {
    cuerpo = (
      <div className="tablero-publicacion-armado">
        <BarraDeAvance etiqueta="Avance de la publicación" valor={pct} total={100} />
        <Etapas final={null} />
      </div>
    );
    pie = (
      <div className="tablero-publicacion-pie-avance">
        <strong aria-live="polite">{`${pct} %`}</strong>
        <PulsoButton variant="secondary" size="sm" disabled={estado.fase !== "en_curso" || !estado.cancelar} onClick={() => estado.fase === "en_curso" && estado.cancelar?.()}>
          Cancelar
        </PulsoButton>
      </div>
    );
  } else if (dialogo === "resultado" && ultimo) {
    cuerpo = (
      <div className="tablero-publicacion-resultado">
        <ContenedorEntregable estado={{ fase: "lista", titulo: "Tablero publicado", archivos: [ultimo.archivo], sinDescargar: true }} forma="bloque" onCerrar={cerrar} />
        <p className="tablero-publicacion-nota">
          {`${plural(ultimo.paginas, "página")}, ${plural(ultimo.bloques, "bloque")} y ${plural(ultimo.combinaciones, "combinación de filtros", "combinaciones de filtros")}.${ultimo.conVisor === false ? "" : " En el zip, index.html abre el tablero sin servidor."}`}
        </p>
      </div>
    );
    pie = <PulsoButton variant="primary" size="sm" onClick={cerrar}>Listo</PulsoButton>;
  } else if (dialogo === "error" && causa) {
    cuerpo = (
      <div className="tablero-publicacion-armado">
        <p className="tablero-publicacion-causa" role="alert">{causa.causa}</p>
        {causa.conRecorridos ? <AvisosDeRecorridos laminas={laminas} onIrARecorridos={() => { cerrar(); onIrARecorridos(); }} /> : null}
        <Etapas final="fallo" />
      </div>
    );
    pie = (
      <>
        <PulsoButton variant="secondary" size="sm" onClick={cerrar}>Cerrar</PulsoButton>
        <PulsoButton variant="primary" size="sm" onClick={onPublicar}>
          <RotateCcw size={14} aria-hidden="true" />
          Reintentar
        </PulsoButton>
      </>
    );
  } else if (dialogo === "cancelado") {
    cuerpo = (
      <div className="tablero-publicacion-armado">
        <p className="tablero-publicacion-nota">Se canceló antes de terminar: no quedó ningún archivo.</p>
        <Etapas final="cancelado" />
      </div>
    );
    pie = (
      <>
        <PulsoButton variant="secondary" size="sm" onClick={cerrar}>Cerrar</PulsoButton>
        <PulsoButton variant="primary" size="sm" onClick={onPublicar}>
          <RotateCcw size={14} aria-hidden="true" />
          Volver a publicar
        </PulsoButton>
      </>
    );
  }

  return (
    <Dialog
      open={abierto}
      onOpenChange={(a) => { if (!a) cerrar(); }}
      size="md"
      tono={dialogo === "error" ? "peligro" : "modulo"}
      title={TITULO[dialogo] ?? "Publicar"}
      closeLabel="Cerrar publicación"
      dismissible={dialogo !== "armando"}
      footer={pie}
    >
      {cuerpo}
    </Dialog>
  );
}

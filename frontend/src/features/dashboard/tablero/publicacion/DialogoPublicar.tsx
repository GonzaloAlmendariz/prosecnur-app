/**
 * Diálogo de publicar (prototipo aprobado: `22-v15-maq-publicar-revision`, `-en-curso`, `-resultado`, `-error`,
 * `-cancelado`). Un solo diálogo recorre las fases: revisión previa, armado por tramos con su avance, resultado con
 * el archivo del kit de entregables, fallo con su causa en llano y cancelado.
 *
 * No es un panel direccionable: refleja un trabajo en curso de esta sesión, que una dirección no puede reanudar.
 * La revisión previa sí podría serlo; queda anotado para cuando se declare `panel=publicar`.
 *
 * Con enlace público (contrato de publicación en Cloudflare, 3.7): el destino se elige en la revisión
 * (`DestinoDeEnlace`), el avance suma "Subida" y "Activación del enlace", el resultado lleva la dirección con
 * "Copiar enlace" y "Abrir", y cada fallo dice su causa con su acción (`falloDelEnlace`).
 *
 * Con el archivo HTML único (contrato del HTML único, 5): el avance cambia "Compresión" por "Archivo HTML", el
 * resultado dice que se abre con doble clic y, si el peso real pasa el umbral de R, lleva el aviso de tamaño.
 */

import type { ReactNode } from "react";

import { avisoDeSinTerminar, type BloqueSinTerminar } from "../modelo/bloquesSinTerminar";
import { filaDeSugerencias, type Practica } from "../modelo/buenasPracticasTablero";
import { Dialog } from "../../../../components/Dialog";
import { ContenedorEntregable } from "../../../../components/entregables/ContenedorEntregable";
import type { Generacion } from "../../../../components/entregables/useGeneracion";
import { BarraDeAvance } from "../../../../components/BarraDeAvance";
import { PulsoButton } from "../../../../components/PulsoButton";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { Ban, CheckCircle2, Circle, Clock, FileWarning, Filter, FolderOpen, Globe2, KeyRound, Lightbulb, Loader2, RotateCcw, ShieldCheck, UploadCloud, Users, XCircle } from "../../../../vendor/lucide-react";
import { AccionesDeEnlace } from "./AccionesDeEnlace";
import { conexionCompleta } from "../../../../api/publicacionCloudflare";
import { DestinoDeEnlace, publicacionLista } from "./DestinoDeEnlace";
import { direccionVisible, falloDelEnlace, TEXTO_CANCELADO, TEXTO_NO_RESPONDE, TEXTO_SIN_CONEXION, type AccionDelFallo } from "./modeloEnlace";
import type { FormatoDelPaquete, ResumenDelPaquete } from "../modelo/tipos";
import { AvisoDelHtml } from "./AvisoDelHtml";
import { causaDelHtmlApagado } from "./modeloHtml";
import { AvisosDeRecorridos, type LaminaConAvisos } from "./AvisosDeRecorridos";
import {
  causaDelFallo,
  combinacionesDeFiltros,
  detalleDeEtapa,
  estadoDeEtapa,
  etapasDelDestino,
  fraccionDeEtapa,
  lineaDeDosFiltros, lineaDelEfecto,
  plural,
  porcentajeDelArmado,
  sePuedeCancelar,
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
  const destino = usePublicacionStore((s) => s.destinoEnCurso);
  return (
    <ol className="tablero-publicacion-etapas" data-qa-geometry-group="tablero/publicacion/etapas" data-qa-geometry-contract="equal">
      {etapasDelDestino(destino).map((e) => {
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

/**
 * La revisión antes de publicar: a dónde va, cuánto lleva y qué se comprobó. `destino` es la elección de destino
 * (`DestinoDeEnlace`); sin ella la fila dice el destino de siempre.
 */
export function Revision({ resumen, sinTerminar = [], practicas = [], destino }: { resumen: ResumenDelPaquete; sinTerminar?: readonly BloqueSinTerminar[]; practicas?: readonly Practica[]; destino?: ReactNode }) {
  const pendientes = avisoDeSinTerminar(sinTerminar);
  const sugerencias = filaDeSugerencias(practicas);
  const combinaciones = combinacionesDeFiltros(resumen);
  const dosFiltros = lineaDeDosFiltros(resumen);
  const filas: { id: string; icono: ReactNode; titulo: string; texto: ReactNode; aviso?: boolean }[] = [
    { id: "destino", icono: destino ? <Globe2 size={16} aria-hidden="true" /> : <FolderOpen size={16} aria-hidden="true" />, titulo: "Destino", texto: destino ?? "Carpeta o zip, junto al proyecto" },
    // Solo se dice al publicar, y solo si falta: es un asunto de la instalación, no del tablero.
    ...(resumen.viaja.visor ? [] : [{ id: "visor", icono: <FileWarning size={16} aria-hidden="true" />, titulo: "Sin página de lectura", texto: "El zip llevará los datos del tablero, sin la página que los abre: esta instalación no la incluye." }]),
    { id: "datos", icono: <ShieldCheck size={16} aria-hidden="true" />, titulo: "Datos personales", texto: "Solo cifras agregadas, sin la base ni respuestas por persona." },
    { id: "cifras", icono: <Users size={16} aria-hidden="true" />, titulo: "Base de las cifras", texto: lineaDelEfecto(resumen.efecto) },
    ...(dosFiltros ? [{ id: "dos-filtros", icono: <Filter size={16} aria-hidden="true" />, titulo: "Combinación de filtros", texto: dosFiltros }] : []),
    { id: "tiempo", icono: <Clock size={16} aria-hidden="true" />, titulo: "Tiempo estimado", texto: textoDelTiempo(resumen.segundos_estimados) },
    // Un bloque por completar llega al lector con su estado ("Sin cifra elegida"): se avisa, sin impedir publicar.
    ...(pendientes ? [{ id: "sin-terminar", icono: <FileWarning size={16} aria-hidden="true" />, titulo: pendientes.titulo, texto: pendientes.detalle, aviso: true }] : []),
    // Las buenas prácticas tampoco impiden publicar: la fila es aviso solo si alguna lo es (no la cuenta de consejos).
    ...(sugerencias ? [{ id: "practicas", icono: <Lightbulb size={16} aria-hidden="true" />, titulo: sugerencias.titulo, texto: sugerencias.detalle, aviso: sugerencias.aviso }] : []),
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
          <li key={f.id} data-aviso={f.aviso ? "si" : undefined} data-fila={f.id}>
            {f.icono}
            <span><strong>{f.titulo}</strong>{f.texto}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ícono del botón de la acción de un fallo. */
function IconoDeAccion({ accion }: { accion: AccionDelFallo }) {
  if (accion.id === "conexiones") return <KeyRound size={14} aria-hidden="true" />;
  return <RotateCcw size={14} aria-hidden="true" />;
}

export function DialogoPublicar({ generacion, onPublicar, onPublicarEnlace, onAbrirConexiones, laminas, onIrARecorridos, sinTerminar = [], practicas = [] }: {
  generacion: Generacion;
  /** Arma el paquete en el formato elegido: la carpeta comprimida o el archivo HTML único. */
  onPublicar: (formato: FormatoDelPaquete) => void;
  /** Publica con enlace público; `reemplazar` si el nombre ya es un enlace de este tablero. */
  onPublicarEnlace: (nombre: string, reemplazar: boolean) => void;
  /** Abre Ajustes, Cuentas conectadas. */
  onAbrirConexiones: () => void;
  laminas: readonly LaminaConAvisos[];
  onIrARecorridos: () => void;
  /** Bloques por completar del tablero: la revisión los lista como aviso. */
  sinTerminar?: readonly BloqueSinTerminar[];
  /** Sugerencias de buenas prácticas: la revisión las cuenta y nombra las primeras, sin impedir publicar. */
  practicas?: readonly Practica[];
}) {
  const dialogo = usePublicacionStore((s) => s.dialogo);
  const resumen = usePublicacionStore((s) => s.resumen);
  const avance = usePublicacionStore((s) => s.avance);
  const fallo = usePublicacionStore((s) => s.fallo);
  const ultimo = usePublicacionStore((s) => s.ultimo);
  const destino = usePublicacionStore((s) => s.destino);
  const destinoEnCurso = usePublicacionStore((s) => s.destinoEnCurso);
  const conexion = usePublicacionStore((s) => s.conexion);
  const nombre = usePublicacionStore((s) => s.nombre);
  const lista = publicacionLista({ conexion, nombre });
  const cerrar = () => usePublicacionStore.getState().cerrarDialogo();
  const abrirConexiones = () => { cerrar(); onAbrirConexiones(); };
  const abierto = dialogo !== "cerrado";
  const estado = generacion.estado;
  const conEnlace = destinoEnCurso === "enlace";
  const formatoEnCurso: FormatoDelPaquete = destinoEnCurso === "html" ? "html" : "zip";
  const pct = porcentajeDelArmado(avance, false, destinoEnCurso);
  const causa = fallo ? (conEnlace ? falloDelEnlace(fallo.codigo, fallo.causa, resumen) : { ...causaDelFallo(fallo.codigo, fallo.causa, resumen), accion: null }) : null;

  const ejecutarAccion = (accion: AccionDelFallo) => {
    const s = usePublicacionStore.getState();
    if (accion.id === "conexiones") abrirConexiones();
    else if (accion.id === "revision") s.abrirRevision();
    else if (accion.id === "nombre") { s.publicarConOtroNombre(); s.abrirRevision(); }
    else if (s.nombreEnCurso) onPublicarEnlace(s.nombreEnCurso, accion.id === "reintentar_activacion" ? true : s.reemplazarEnCurso);
  };

  let cuerpo = null;
  let pie = null;
  if (dialogo === "revision" && resumen) {
    const causaDelHtml = destino === "html" ? causaDelHtmlApagado(resumen) : null;
    const apagado = (destino === "enlace" && !lista) || causaDelHtml !== null;
    const causaDelApagado = causaDelHtml ?? (!conexionCompleta(conexion) ? TEXTO_SIN_CONEXION : nombre.consultando ? "Comprobando el nombre del enlace" : "Falta un nombre válido para el enlace");
    cuerpo = <Revision resumen={resumen} sinTerminar={sinTerminar} practicas={practicas} destino={<DestinoDeEnlace onAbrirConexiones={abrirConexiones} />} />;
    pie = (
      <>
        <PulsoButton variant="secondary" size="sm" onClick={cerrar}>Cancelar</PulsoButton>
        <PulsoButton
          variant="primary"
          size="sm"
          disabled={apagado}
          ayuda={apagado ? causaDelApagado : undefined}
          onClick={() => {
            if (destino === "zip" || destino === "html") onPublicar(destino);
            else if (lista) onPublicarEnlace(lista.nombre, lista.reemplazar);
          }}
        >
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
        <PulsoButton
          variant="secondary"
          size="sm"
          disabled={estado.fase !== "en_curso" || !estado.cancelar || !sePuedeCancelar(avance)}
          ayuda={sePuedeCancelar(avance) ? undefined : "El enlace se está activando: ya no se puede cancelar"}
          onClick={() => estado.fase === "en_curso" && estado.cancelar?.()}
        >
          Cancelar
        </PulsoButton>
      </div>
    );
  } else if (dialogo === "resultado" && ultimo) {
    const enlace = ultimo.enlace;
    const esHtml = ultimo.formato === "html";
    const comoSeAbre = esHtml
      ? " El archivo se abre con doble clic, sin servidor ni conexión. Quien lo reciba por un enlace tiene que descargarlo antes de abrirlo."
      : ultimo.conVisor === false ? "" : " En el zip, index.html abre el tablero sin servidor.";
    cuerpo = (
      <div className="tablero-publicacion-resultado">
        {enlace ? (
          <div className="tablero-publicacion-enlace-publicado">
            <span className="tablero-publicacion-enlace-rotulo">Enlace público</span>
            <a className="tablero-publicacion-enlace-url" href={enlace.url} target="_blank" rel="noopener noreferrer">{direccionVisible(enlace.url)}</a>
            <AccionesDeEnlace url={enlace.url} />
            {enlace.comprobado ? null : <p className="tablero-publicacion-nota" role="status">{enlace.aviso ?? TEXTO_NO_RESPONDE}</p>}
          </div>
        ) : null}
        <ContenedorEntregable estado={{ fase: "lista", titulo: "Tablero publicado", archivos: [ultimo.archivo], sinDescargar: true }} forma="bloque" onCerrar={cerrar} />
        <p className="tablero-publicacion-nota">
          {`${plural(ultimo.paginas, "página")}, ${plural(ultimo.bloques, "bloque")} y ${plural(ultimo.combinaciones, "combinación de filtros", "combinaciones de filtros")}.${comoSeAbre}`}
        </p>
        {esHtml ? <AvisoDelHtml momento="resultado" html={ultimo.html} contenido={{ paginas: ultimo.paginas, combinaciones: ultimo.combinaciones }} /> : null}
      </div>
    );
    pie = <PulsoButton variant="primary" size="sm" onClick={cerrar}>Listo</PulsoButton>;
  } else if (dialogo === "error" && causa) {
    const accion = causa.accion;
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
        {accion ? (
          <PulsoButton variant="primary" size="sm" onClick={() => ejecutarAccion(accion)}>
            <IconoDeAccion accion={accion} />
            {accion.rotulo}
          </PulsoButton>
        ) : (
          <PulsoButton variant="primary" size="sm" onClick={() => onPublicar(formatoEnCurso)}>
            <RotateCcw size={14} aria-hidden="true" />
            Reintentar
          </PulsoButton>
        )}
      </>
    );
  } else if (dialogo === "cancelado") {
    cuerpo = (
      <div className="tablero-publicacion-armado">
        <p className="tablero-publicacion-nota">{conEnlace ? TEXTO_CANCELADO : "Se canceló antes de terminar: no quedó ningún archivo."}</p>
        <Etapas final="cancelado" />
      </div>
    );
    pie = (
      <>
        <PulsoButton variant="secondary" size="sm" onClick={cerrar}>Cerrar</PulsoButton>
        <PulsoButton
          variant="primary"
          size="sm"
          onClick={() => {
            const s = usePublicacionStore.getState();
            if (conEnlace && s.nombreEnCurso) onPublicarEnlace(s.nombreEnCurso, s.reemplazarEnCurso);
            else onPublicar(formatoEnCurso);
          }}
        >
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

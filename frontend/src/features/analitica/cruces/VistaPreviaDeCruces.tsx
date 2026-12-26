// Columna central de Cruces, "Vista previa": la tabla cruzada de la
// pregunta elegida tal como la devuelve la vista previa del motor, con todas
// las variables de cruce lado a lado como en el archivo. Cada estado ocupa el
// mismo contenedor: leyendo (con su marca de readiness en falso), lectura
// fallida (con el caso de una base sin preparar), archivo sin tablas (sin
// variables a cruzar, con su acción), pregunta sin tabla, y la tabla de una
// lectura anterior, atenuada, mientras llega la nueva o mientras un cambio
// espera a guardarse. En la cabecera, el conmutador de cifras y el de lectura:
// la tabla o la lista de diferencias entre grupos de todas las tablas.

import { useCallback, useEffect, useMemo, type ReactNode } from "react";

import type { CrucesPreview, CrucesPreviewTabla, VariableInstrumento } from "../../../api/analitica";
import type { DiferenciaDeCruces, DiferenciasDeCruces } from "../../../api/analiticaCrucesDiferencias";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { PulsoButton } from "../../../components/PulsoButton";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { formatoConteo } from "../../../lib/formatoNumero";
import { GitBranch, GitCompareArrows, Table2 } from "../../../vendor/lucide-react";
import type { ResumenSecciones } from "../estructuraDeSecciones";
import { Segmentado } from "../ponderacion/Segmentado";
import { AvisoDeGuardado } from "../tablas/AvisoDeGuardado";
import { ConmutadorDeCifras } from "../tablas/ConmutadorDeCifras";
import { FalloDeVistaPrevia } from "../tablas/FalloDeVistaPrevia";
import { PanelDeZona } from "../tablas/PanelDeZona";
import { PieDeLaHoja, type LineaDelPie } from "../tablas/PieDeLaHoja";
import type { Lectura } from "../tablas/useLecturaPorBase";
import { useVistaDeTablas } from "../tablas/vistaDeTablasStore";
import { avisosDeCruces, causaDelVacio, esLaTablaDe, sinTablaDeLaElegida } from "./crucesModelo";
import { useDiferenciasStore, type LecturaDeCruces } from "./diferenciasStore";
import { ElegirVariableACruzar } from "./ElegirVariableACruzar";
import { HojaDeCruces } from "./HojaDeCruces";
import { ListaDeDiferencias } from "./ListaDeDiferencias";
import type { VistaPreviaDeCruces as Vista } from "./useVistaPreviaDeCruces";

import "./cruces.css";

const LECTURAS: { valor: LecturaDeCruces; rotulo: string }[] = [
  { valor: "tabla", rotulo: "Tabla" },
  { valor: "diferencias", rotulo: "Diferencias" },
];

/** La tabla de la pregunta que se ve: la de la hoja o la pedida aparte; `null` si no llegó o no tiene. */
export function tablaCruzadaQueSeVe(
  hoja: readonly CrucesPreviewTabla[] | undefined,
  aparte: readonly CrucesPreviewTabla[] | undefined,
  elegida: string | null,
): CrucesPreviewTabla | null {
  if (!elegida) return null;
  return hoja?.find((t) => esLaTablaDe(t, elegida)) ?? aparte?.find((t) => esLaTablaDe(t, elegida)) ?? null;
}

/** ADR 0157: una pregunta de un grupo que se repite trae una tabla por servicio; se ven todas, en su orden. */
export function tablasPorServicio(
  hoja: readonly CrucesPreviewTabla[] | undefined,
  aparte: readonly CrucesPreviewTabla[] | undefined,
  tabla: CrucesPreviewTabla | null,
): CrucesPreviewTabla[] {
  if (!tabla?.servicio) return tabla ? [tabla] : [];
  const fuente = (hoja ?? []).includes(tabla) ? hoja ?? [] : aparte ?? [];
  return fuente.filter((t) => t.variable === tabla.variable && t.servicio);
}

export function VistaPreviaDeCruces({ vista, diferencias, onElegir, onActivarLetras, elegida, cruzables, cruzablesLeidas = true, resumen, etiquetaDe, etiquetaDeBase, onSoltarFoco, onAgregarCruce, selector }: {
  vista: Vista;
  /** La lista de diferencias entre grupos de todas las tablas. */
  diferencias: Lectura<DiferenciasDeCruces>;
  /** Abrir la tabla de una pregunta desde la lista de diferencias. */
  onElegir: (variable: string) => void;
  /** Activar las letras de diferencias, que el archivo también lleva. */
  onActivarLetras: () => void;
  /** La pregunta que se ve: la de la dirección o, sin ella, la primera de la hoja. */
  elegida: string | null;
  /** Variables que se pueden agregar como variable de cruce desde el vacío. */
  cruzables: VariableInstrumento[];
  /** Si la lista de variables ya se leyó: sin leer (o con error) no se afirma que el formulario no trae ninguna. */
  cruzablesLeidas?: boolean;
  resumen: ResumenSecciones;
  /** La pregunta de una variable, por su nombre. */
  etiquetaDe: (variable: string) => string;
  /** El nombre que ve el usuario de una base, por su identificador. */
  etiquetaDeBase: (base: string) => string;
  /** La pregunta de la dirección perdió su tabla por un ajuste: se suelta el foco. */
  onSoltarFoco: () => void;
  onAgregarCruce: (variable: string) => void;
  /** A lo angosto, la lista "Preguntas" se recoge en este selector, en la cabecera de la tabla. */
  selector?: ReactNode;
}) {
  const cifras = useVistaDeTablas((s) => s.cifras.cruces);
  const { hoja } = vista;
  const preview: CrucesPreview | null = hoja.datos;
  const aparteDatos = vista.elegida?.datos ?? null;
  const tabla = tablaCruzadaQueSeVe(preview?.tablas, aparteDatos?.tablas, elegida);

  const lectura = useDiferenciasStore((s) => s.lectura);
  const ver = useDiferenciasStore((s) => s.ver);
  const marcada = useDiferenciasStore((s) => s.marcada);
  const marcar = useDiferenciasStore((s) => s.abrir);
  const abrirDiferencia = useCallback((d: DiferenciaDeCruces) => {
    marcar(d);
    onElegir(d.variable);
  }, [marcar, onElegir]);

  useEffect(() => {
    if (vista.focoPerdido) onSoltarFoco();
  }, [vista.focoPerdido, onSoltarFoco]);

  const fallo = hoja.fase === "error" ? hoja : null;
  const leyendo = !fallo && preview === null;
  const vacia = !fallo && preview !== null && preview.tablas.length === 0;
  const vacio = vacia && preview ? causaDelVacio(preview, resumen, cruzablesLeidas ? cruzables.length : undefined) : null;
  // La pregunta pedida aparte que no tiene tabla: por qué. Un foco que la perdió por un ajuste se suelta sin aviso.
  const sinTabla = elegida && !tabla && aparteDatos && !vista.focoPerdido ? sinTablaDeLaElegida(aparteDatos, elegida, etiquetaDe) : null;
  const leyendoLaElegida = !fallo && !leyendo && !vacia && !tabla && !sinTabla && vista.elegida?.fase === "leyendo";

  // La lista de diferencias ocupa el lugar de la tabla solo si hay tablas de las que hablar.
  const conTablas = !fallo && preview !== null && preview.tablas.length > 0;
  const enDiferencias = conTablas && lectura === "diferencias";
  const conLetras = preview?.opciones.significancia ?? false;

  // El pie: los avisos con su causa y, con varias bases, de cuál es la vista previa.
  const lineas = useMemo<LineaDelPie[]>(() => {
    if (!preview || fallo) return [];
    const avisos = avisosDeCruces(preview, etiquetaDe).map((a) => ({ clave: a.clave, alerta: !a.informativo, texto: a.texto }));
    const bases = !vista.releyendo && preview.base.n_bases > 1
      ? [{
        clave: "bases",
        alerta: false,
        texto: `Vista previa de la base "${etiquetaDeBase(preview.base.nombre)}". Al generar sale un archivo por cada una de las ${formatoConteo(preview.base.n_bases)} bases.`,
      }]
      : [];
    return [...avisos, ...bases];
  }, [preview, fallo, etiquetaDe, etiquetaDeBase, vista.releyendo]);
  const conPie = Boolean(vista.errorGuardado || lineas.length > 0);

  return (
    <PanelDeZona
      zona="tabla"
      titulo={enDiferencias ? "Diferencias entre grupos" : "Vista previa"}
      icono={enDiferencias ? <GitCompareArrows size={16} aria-hidden="true" /> : <Table2 size={16} aria-hidden="true" />}
      ocupado={vista.releyendo}
      acciones={(
        <>
          {enDiferencias ? null : selector}
          {conTablas ? (
            <div className="tablas-conmutador">
              <Segmentado etiqueta="Lectura de los cruces" valor={lectura} opciones={LECTURAS} onCambio={ver} />
            </div>
          ) : null}
          {tabla && !enDiferencias ? <ConmutadorDeCifras pestana="cruces" ponderado={preview?.ponderado ?? false} /> : null}
        </>
      )}
      pie={conPie ? (
        <>
          {vista.errorGuardado ? <AvisoDeGuardado /> : null}
          {lineas.length > 0 ? <PieDeLaHoja recorte={null} lineas={lineas} /> : null}
        </>
      ) : undefined}
    >
      <div className="tablas-vista cruces-vista" data-qa-geometry-group="analitica/cruces-tablas" data-qa-geometry-contract="intrinsic">
        {fallo ? <FalloDeVistaPrevia fallo={fallo} /> : null}
        {enDiferencias ? (
          !conLetras ? (
            <EstadoVacio tamano="normal" icono={<GitCompareArrows size={20} />} titulo="Letras de diferencias desactivadas"
              descripcion="La lista usa la misma comparación que las letras de la tabla. Al activarlas, el Excel también las lleva."
              accion={<PulsoButton variant="secondary" onClick={onActivarLetras}>Activar letras</PulsoButton>} />
          ) : diferencias.fase === "error" ? <FalloDeVistaPrevia fallo={diferencias} />
            : diferencias.datos === null ? <CargaDeBloque label="Revisando las diferencias de todas las tablas" /> : (
              <ListaDeDiferencias datos={diferencias.datos} regla={preview?.significancia_regla ?? null} ponderado={preview?.ponderado ?? false}
                releyendo={diferencias.fase !== "lista"} onAbrir={abrirDiferencia} />
            )
        ) : null}
        {leyendo || (leyendoLaElegida && !enDiferencias) ? (
          <CargaDeBloque label={leyendo ? "Leyendo las tablas cruzadas del archivo" : "Leyendo la tabla de la pregunta"} />
        ) : null}
        {vacio ? (
          <EstadoVacio
            tamano="normal"
            icono={vacio.agregarVariable ? <GitBranch size={20} /> : <Table2 size={20} />}
            titulo={vacio.titulo}
            descripcion={vacio.descripcion}
            accion={vacio.agregarVariable && cruzables.length > 0 ? (
              <div className="cruces-vacio-accion">
                <ElegirVariableACruzar variables={cruzables} rotulo="Elegir variable a cruzar" onElegir={onAgregarCruce} />
              </div>
            ) : undefined}
          />
        ) : null}
        {sinTabla && !enDiferencias ? <EstadoVacio tamano="normal" icono={<Table2 size={20} />} titulo="Sin tabla cruzada" descripcion={sinTabla} /> : null}
        {tabla && preview && !enDiferencias ? (
          // La clave es la pregunta: al cambiarla, la tabla nueva entra con el gesto `aparece` (`tablas.css`). Una
          // pregunta de un grupo que se repite trae una tabla por servicio, cada una con su nombre (ADR 0157).
          tablasPorServicio(preview.tablas, aparteDatos?.tablas, tabla).map((t) => (
            <section key={`${t.variable}/${t.servicio?.codigo ?? ""}`} className="cruces-servicio">
              {t.servicio ? <h4 className="tablas-preguntas-seccion">{t.servicio.etiqueta}</h4> : null}
              <HojaDeCruces tabla={t} ponderado={preview.ponderado} cifras={cifras}
                marcada={marcada && esLaTablaDe(t, marcada.variable) && (t.servicio?.codigo ?? null) === marcada.servicio ? marcada : null} releyendo={vista.releyendo}
                maxLetras={preview.significancia_regla?.max_letras ?? undefined} />
            </section>
          ))
        ) : null}
      </div>
    </PanelDeZona>
  );
}

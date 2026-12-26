// Las secciones de la campaña de supervisión (ADR 0125 A3): Columnas y Entrega.
//
// Gonzalo: «te pregunta qué variable de cada uno quieres usar con un selector profesional no el del browser
// por defecto». El selector es el del kit que ya elige columnas en Material (PulsoSwitch, como «Columnas
// sensibles»), con búsqueda para las variables del instrumento, que pueden ser cientos.

import { paraBuscar } from "../../../lib/busqueda";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { apiSupervisionExcel, type ColumnasDeSupervision } from "../../../api/materialSupervision";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { serializarDireccion } from "../../../lib/navegacion/direccion";
import { ListChecks, PhoneCall, Search, ShieldCheck, Table2 } from "../../../vendor/lucide-react";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { SupervisionEnSheets } from "./SupervisionEnSheets";
import "./supervision.css";
import { AbrirEnModulo } from "../../../components/AbrirEnModulo";

/** Dónde Monitoreo arma los lotes de supervisión. */
const A_MONITOREO_SUPERVISION = serializarDireccion({ modulo: "monitoreo", modo: "telefonico", seccion: "control", pestana: "supervision" });

/** Donde se arma o se carga el formulario del estudio, de donde salen las variables que se repreguntan. */
const A_FORMULARIOS = serializarDireccion({ modulo: "editor-xlsform" });

type Elegidas = { barrido: string[]; resultados: string[] };

function alternar(lista: string[], valor: string, on: boolean): string[] {
  return on ? [...lista.filter((x) => x !== valor), valor] : lista.filter((x) => x !== valor);
}

function gruposDelBarrido(columnas: readonly string[], esDelCaso?: (columna: string) => boolean): { titulo: string; columnas: string[] }[] {
  if (!esDelCaso) return [{ titulo: "", columnas: [...columnas] }];
  return [
    { titulo: "Datos del caso", columnas: columnas.filter(esDelCaso) },
    { titulo: "Registro del operador", columnas: columnas.filter((c) => !esDelCaso(c)) },
  ].filter((g) => g.columnas.length > 0);
}

export function ColumnasSupervision({ columnas, guardando, onGuardar, esDelCaso }: {
  columnas: ColumnasDeSupervision;
  guardando: boolean;
  onGuardar: (elegidas: Elegidas) => void;
  /** Separa los datos del caso de lo que anota el operador; sin ella, una sola lista. */
  esDelCaso?: (columna: string) => boolean;
}) {
  const [busqueda, setBusqueda] = useState("");
  const { elegidas } = columnas;
  const filtro = paraBuscar(busqueda);
  const variables = useMemo(
    () => columnas.disponibles.resultados.filter((v) => !filtro || paraBuscar(v.nombre).includes(filtro) || paraBuscar(v.etiqueta).includes(filtro)),
    [columnas.disponibles.resultados, filtro],
  );
  return (
    <div className="rec-sup-columnas" data-qa-geometry-member>
      {/* Las preguntas del formulario son la lista larga y van debajo, a todo el ancho; el barrido y la supervisión
          comparten la primera fila. */}
      <div className="rec-sup-columnas-lado">
        <article className="rec-terr-tarjeta rec-tel-tarjeta rec-sup-columnas-barrido" data-qa-geometry-group="material-campo/supervision/tarjeta-1" data-qa-geometry-contract="intrinsic" data-qa-geometry-member>
          <h3><PhoneCall size={15} aria-hidden /> Del barrido</h3>
          <p className="rec-terr-nota">El código, el enumerador y la fecha de la llamada van siempre. Lo que se elige se guarda al momento.</p>
          {columnas.disponibles.barrido.length ? (
            gruposDelBarrido(columnas.disponibles.barrido, esDelCaso).map((g) => (
              <section key={g.titulo || "todas"} className="rec-sup-grupo-columnas" aria-label={g.titulo || "Columnas del barrido"}>
                {g.titulo ? <h4>{g.titulo}</h4> : null}
                <div className="rec-sup-interruptores">
                  {g.columnas.map((c) => (
                    <PulsoSwitch
                      key={c}
                      size="sm"
                      label={c}
                      checked={elegidas.barrido.includes(c)}
                      disabled={guardando}
                      onCheckedChange={(on) => onGuardar({ ...elegidas, barrido: alternar(elegidas.barrido, c, on) })}
                    />
                  ))}
                </div>
              </section>
            ))
          ) : <p className="rec-terr-nota">Sin plantilla del barrido: la campaña telefónica aún no declara sus casos en Preparación › Casos.</p>}
        </article>

        <article className="rec-terr-tarjeta rec-tel-tarjeta" data-qa-geometry-group="material-campo/supervision/tarjeta-3" data-qa-geometry-contract="intrinsic" data-qa-geometry-member>
          <h3><ShieldCheck size={15} aria-hidden /> De la supervisión</h3>
          <p className="rec-terr-nota">Van siempre, con este nombre, porque Monitoreo las lee para dar el veredicto de cada caso.</p>
          <div className="rec-tel-columnas" data-qa-geometry-group="material-campo/supervision/columnas-fijas" data-qa-geometry-contract="intrinsic">{columnas.fijas.map((c) => <span key={c} className="rec-tel-col is-campo">{c}</span>)}</div>
          <p className="rec-terr-nota">{columnas.fijas.includes("Veredicto") ? "Veredicto" : "Status final"}: {columnas.veredictos.join(", ")}.</p>
        </article>
      </div>

      <article className="rec-terr-tarjeta rec-tel-tarjeta" data-qa-geometry-group="material-campo/supervision/tarjeta-2" data-qa-geometry-contract="intrinsic" data-qa-geometry-member>
        <h3><ListChecks size={15} aria-hidden /> De los resultados</h3>
        {columnas.disponibles.resultados.length ? (
          <>
            <p className="rec-terr-nota">Las preguntas que el supervisor vuelve a hacer para comprobar la llamada.</p>
            <label className="rec-terr-buscar">
              <Search size={14} aria-hidden />
              <PulsoInput type="search" aria-label="Buscar variable" placeholder="Variable o pregunta" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            </label>
            <div className="rec-sup-preguntas">
              {variables.map((v) => (
                <PulsoSwitch
                  key={v.nombre}
                  size="sm"
                  label={v.etiqueta ? `${v.etiqueta} (${v.nombre})` : v.nombre}
                  checked={elegidas.resultados.includes(v.nombre)}
                  disabled={guardando}
                  onCheckedChange={(on) => onGuardar({ ...elegidas, resultados: alternar(elegidas.resultados, v.nombre, on) })}
                />
              ))}
            </div>
            {!variables.length ? <p className="rec-terr-nota">Ninguna variable coincide con "{busqueda}".</p> : null}
          </>
        ) : <SinFormulario />}
      </article>
    </div>
  );
}

/** Sin formulario no hay preguntas que repreguntar: el vacío del kit con el camino a Formularios. */
function SinFormulario() {
  return (
    <EstadoVacio
      tamano="compacto"
      icono={<ListChecks size={18} />}
      titulo="Sin formulario cargado"
      descripcion="Las preguntas que se repreguntan salen del formulario del estudio."
      accion={<AbrirEnModulo modulo="editor-xlsform" ruta={A_FORMULARIOS} />}
    />
  );
}

export function EntregaSupervision({ campaignId, columnas, casos, sinLote, loteId = "" }: {
  campaignId: string;
  loteId?: string;
  columnas: ColumnasDeSupervision;
  casos: number;
  sinLote: boolean;
}) {
  // La espera y el archivo van en el contenedor del kit (ADR 0133): el botón sólo se deshabilita.
  const gen = useGeneracion({ titulo: "Base de supervisión", modulo: MODULO_MATERIAL, formato: "xlsx", articulo: "la" });
  const enCurso = gen.estado.fase === "en_curso";
  if (sinLote) {
    return (
      <EstadoVacio
        tamano="normal"
        icono={<ShieldCheck size={22} />}
        titulo="Monitoreo ya no tiene este lote"
        descripcion="La base se arma con el lote vigente. Si Monitoreo lo rehízo, crea la campaña del lote nuevo."
        accion={<AbrirEnModulo modulo="monitoreo" ruta={A_MONITOREO_SUPERVISION} vista="Supervisión" />}
      />
    );
  }
  const grupos: ReadonlyArray<{ grupo: GrupoDeColumna; columnas: string[] }> = [
    { grupo: "lote", columnas: [columnas.llave, "Enumerador", "Fecha de la llamada"] },
    { grupo: "barrido", columnas: columnas.elegidas.barrido },
    { grupo: "resultados", columnas: columnas.elegidas.resultados },
    { grupo: "supervisor", columnas: columnas.fijas },
  ];
  const presentes = grupos.filter((g) => g.columnas.length);
  const generar = () => { void gen.ejecutar(() => apiSupervisionExcel(campaignId)); };
  // M38: una sola tarjeta a todo el ancho; las dos salidas (Excel y Sheets) lado a lado y con el mismo peso.
  return (
    <article className="rec-terr-tarjeta rec-sup-lote" data-qa-geometry-member>
      <h3><Table2 size={15} aria-hidden /> Base del lote</h3>
      <p className="rec-terr-nota">
        Una fila por caso del lote ({casos.toLocaleString("es-PE")} {casos === 1 ? "caso" : "casos"}), en este orden. El barrido y los resultados
        se completan buscando cada caso por "{columnas.llave}".
      </p>
      <div className="rec-tel-columnas" data-qa-geometry-group="material-campo/supervision/columnas-de-la-base" data-qa-geometry-contract="intrinsic" aria-label="Columnas de la base">
        {presentes.flatMap((g) => g.columnas.map((c) => <span key={`${g.grupo}-${c}`} className="rec-tel-col" data-grupo-col={g.grupo}>{c}</span>))}
      </div>
      <LeyendaDeColumnas grupos={presentes.map((g) => g.grupo)} />

      <div className="rec-sup-salidas" data-qa-geometry-group="material-campo/supervision/salidas" data-qa-geometry-contract="intrinsic">
        <section className="rec-sup-salida" data-qa-geometry-member aria-labelledby="rec-sup-salida-excel">
          <h4 id="rec-sup-salida-excel"><Table2 size={14} aria-hidden /> Excel</h4>
          <p className="rec-terr-nota">Un archivo con la base del lote para repartir a los supervisores.</p>
          <div className="rec-terr-fila">
            <PulsoButton variant="secondary" size="sm" disabled={enCurso || !casos} onClick={generar}>Excel de la supervisión</PulsoButton>
          </div>
          <ContenedorEntregable estado={gen.estado} forma="bloque" onCerrar={gen.cerrar} />
        </section>
        <SupervisionEnSheets campaignId={campaignId} loteId={loteId} />
      </div>

      <p className="rec-terr-nota rec-sup-lote-pie">
        Monitoreo lee por "{columnas.llave}" las tres columnas de la supervisión: no les cambies el nombre. Los lotes se arman
        en <Link to={A_MONITOREO_SUPERVISION}>Monitoreo › Control › Supervisión</Link>.
      </p>
    </article>
  );
}

type GrupoDeColumna = "lote" | "barrido" | "resultados" | "supervisor";

const ROTULO_DE_GRUPO: Readonly<Record<GrupoDeColumna, string>> = {
  lote: "Del lote",
  barrido: "Del barrido",
  resultados: "De los resultados",
  supervisor: "La llena el supervisor",
};

/** M40: la leyenda acompaña siempre a las píldoras de columna, como en la Base del supervisor de la telefónica. */
function LeyendaDeColumnas({ grupos }: { grupos: readonly GrupoDeColumna[] }) {
  return (
    <ul className="rec-sup-leyenda" aria-label="Grupos de columnas">
      {grupos.map((g) => <li key={g}><span className="rec-sup-leyenda-muestra" data-grupo-col={g} aria-hidden />{ROTULO_DE_GRUPO[g]}</li>)}
    </ul>
  );
}

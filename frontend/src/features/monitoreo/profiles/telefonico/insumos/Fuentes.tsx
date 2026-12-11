import { useMemo, useState, type ReactNode } from "react";
import { NotaDelModo } from "../../../core/NotaDelModo";
import { ExternalLink, FileSpreadsheet, ListChecks } from "../../../../../vendor/lucide-react";
import { PulsoButton, PulsoButtonEnlace } from "../../../../../components/PulsoButton";
import { ListaDeConexiones, TarjetaDeConexion } from "../../../fuentes/TarjetaDeConexion";
import type { MonitoreoAcreditacionReports, MonitoreoSource, MonitoreoState } from "../../../../../api/client";
import { filasDeBloque } from "../navegacion/bloques";
import { variablesConMeta } from "../segmentoDeCuotas";
import { enlaceDeFuente } from "../../../fuentes/enlacesDeFuente";
import { LO_TOMA_DE_MATERIAL, materialDeFuente } from "../../../../../api/monitoreoFuenteDeMaterial";
import type { AcreditacionPhoneSourceContract } from "../TelefonicoSourcesModel";
import { columnasQueSeLeen, filasDeFuentes, SIN_PAPEL } from "./fuentesModel";
import { ColumnasQueSeLeen } from "./ColumnasQueSeLeen";
import "../control/controlTelefonico.css";
import "./insumosTelefonico.css";
import { formatoConteo } from "../../../../../lib/formatoNumero";

function n(valor: number) {
  return formatoConteo(valor);
}

/** «Barrido, pestaña Barrido»: lo que la fila no dice ya en su nombre. */
function detalleDeFila(fila: { nombre: string; etiqueta: string; detalle: string }) {
  return [fila.nombre !== fila.etiqueta ? fila.nombre : "", fila.detalle !== fila.etiqueta && fila.detalle !== fila.nombre ? fila.detalle : ""].filter(Boolean).join(", ");
}

/**
 * Insumos › Fuentes: qué se lee y de dónde. Arriba, las acciones de siempre
 * (traer de Sheets o Kobo, conectar una fuente) y la cadena del corte; luego
 * cada fuente con su papel, volumen y última lectura, el nombre editable y
 * "Cambiar conexión"; al pie, las columnas que cada pieza espera, la que se lee y si la
 * última lectura la trajo; las del barrido y el universo se eligen a mano.
 *
 * El barrido que Monitoreo toma de Material (ADR 0155 §3, etapa 7, `origen:
 * "material"`) es de solo lectura: se abre en Drive, pero no se renombra ni se
 * cambia su conexión desde aquí, porque su dueño es Material. Una conexión
 * manual a otro documento gana y lleva el aviso del backend.
 */
export function Fuentes({
  state,
  reports = null,
  fuentes,
  contrato,
  acciones,
  cadena,
  onCambiar,
  onRenombrar,
  onMapeoCambiado,
}: {
  state: MonitoreoState | null | undefined;
  /** El corte: de él salen las variables de cuota que se leen del universo. */
  reports?: MonitoreoAcreditacionReports | null;
  fuentes: MonitoreoSource[];
  contrato: AcreditacionPhoneSourceContract;
  /** La franja de lectura y sincronización, con «Conectar fuente». */
  acciones: ReactNode;
  /** La cadena del corte: universo, barrido y encuesta. */
  cadena: ReactNode;
  onCambiar: (sourceId: string) => void;
  onRenombrar: (sourceId: string, nombre: string) => Promise<void>;
  /** Tras elegir la columna de un dato: el corte se recalcula con ella. */
  onMapeoCambiado?: () => Promise<void> | void;
}) {
  const filas = useMemo(() => filasDeFuentes(fuentes, contrato), [fuentes, contrato]);
  const variablesDeCuota = useMemo(
    () => variablesConMeta(filasDeBloque(reports, ["cuotas_variable", "cuotas_telefonicas", "cuotas_por_variable"])
      .map((fila) => ({ variable: fila.Variable, meta: fila.Meta }))).map((item) => item.variable),
    [reports],
  );
  const columnas = useMemo(() => columnasQueSeLeen(contrato, state, variablesDeCuota), [contrato, state, variablesDeCuota]);
  // Mismo aviso que la lista anterior: "Guardando…" mientras se guarda (en la
  // fila y arriba) y "… actualizado." al terminar.
  const [mensaje, setMensaje] = useState<{ tono: "info" | "exito" | "error"; texto: string; fuente: string } | null>(null);
  const guardando = mensaje?.tono === "info" ? mensaje.fuente : "";
  const activas = filas.filter((fila) => fila.activa);

  const renombrar = async (sourceId: string, nombre: string, anterior: string) => {
    setMensaje({ tono: "info", texto: `Guardando ${anterior}…`, fuente: sourceId });
    try {
      await onRenombrar(sourceId, nombre);
      setMensaje({ tono: "exito", texto: `${nombre} actualizado.`, fuente: sourceId });
    } catch (error) {
      setMensaje({ tono: "error", texto: (error as Error).message, fuente: sourceId });
      throw error;
    }
  };

  return (
    <div className="mon-fuentes" data-qa-geometry-group="telefonico-insumos-fuentes" data-qa-geometry-contract="intrinsic">
      {acciones}
      {cadena}

      <ListaDeConexiones
        titulo="Fuentes del proyecto"
        resumen={`${n(activas.length)} ${activas.length === 1 ? "activa" : "activas"}${filas.length > activas.length ? `, ${n(filas.length - activas.length)} sin usar en el corte` : ""}`}
        className="mon-fuentes-lista"
        vacio={filas.length ? undefined : (
          <NotaDelModo tono="aviso" className="mon-fuentes-mensaje">Aún no hay fuentes conectadas. Conecta la hoja de barrido y la encuesta.</NotaDelModo>
        )}
      >
        {mensaje ? (
          <NotaDelModo estado className="mon-fuentes-mensaje" tono={mensaje.tono === "error" ? "error" : mensaje.tono === "exito" ? "exito" : "info"}>
            {mensaje.texto}
          </NotaDelModo>
        ) : null}
        {filas.map((fila) => {
          const fuente = fuentes.find((item) => item.id === fila.id);
          const enlace = fuente ? enlaceDeFuente(fuente) : null;
          const material = materialDeFuente(fuente);
          const deMaterial = material.deMaterial;
          const barridoDeMaterial = material.barridosDeMaterial[0];
          // Una fuente que el corte no usa (la base del cliente cuando el barrido ya cubre el universo) no es un
          // pendiente: decir "Sin leer" en amarillo pedía leer algo que el estudio no necesita.
          const fueraDelCorte = fila.papel === SIN_PAPEL;
          const sinLeer = fila.leida === "Sin sync" && !fueraDelCorte;
          const href = deMaterial && material.url ? material.url : enlace?.estado === "enlace" ? enlace.href : "";
          return (
            <TarjetaDeConexion
              key={fila.id}
              clave={fila.id}
              icono={fila.unidad === "filas" ? FileSpreadsheet : ListChecks}
              papel={fila.papel}
              servicio={fila.servicio}
              marcas={[
                ...(deMaterial ? [{ texto: LO_TOMA_DE_MATERIAL, tono: "material" as const }] : []),
                ...(material.aviso ? [{ texto: material.aviso, tono: "aviso" as const }] : []),
              ]}
              apagada={!fila.activa}
              estado={!fila.activa
                ? { texto: "Apagada", tono: "neutral" }
                : fueraDelCorte ? { texto: "No se usa", tono: "neutral" }
                  : sinLeer ? { texto: "Sin leer", tono: "warn" } : { texto: "Leída", tono: "success" }}
              nombre={deMaterial ? fila.etiqueta : (
                <input
                  defaultValue={fila.etiqueta}
                  disabled={Boolean(guardando)}
                  aria-label={`Nombre de ${fila.nombre}`}
                  title="Nombre con el que la app muestra esta fuente"
                  onBlur={(event) => {
                    const campo = event.currentTarget;
                    const nombre = campo.value.trim();
                    if (!nombre || nombre === fila.etiqueta) {
                      campo.value = fila.etiqueta;
                      return;
                    }
                    void renombrar(fila.id, nombre, fila.etiqueta).catch(() => { campo.value = fila.etiqueta; });
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                    if (event.key === "Escape") {
                      event.currentTarget.value = fila.etiqueta;
                      event.currentTarget.blur();
                    }
                  }}
                />
              )}
              detalle={guardando === fila.id ? <em className="mon-fuentes-guardando">Guardando…</em> : detalleDeFila(fila) || null}
              datos={[
                // Sin contador de la fuente no se pinta la celda: la cadena de arriba ya da la cifra del corte.
                ...(fila.volumen ? [{ rotulo: fila.unidad === "filas" ? "Filas" : "Envíos", valor: n(fila.volumen), cifra: true }] : []),
                { rotulo: "Última lectura", valor: fueraDelCorte && fila.leida === "Sin sync" ? "No se lee" : sinLeer ? "Sin leer" : fila.leida === "Inactiva" ? "No se lee" : fila.leida, tono: sinLeer && fila.activa ? "aviso" : undefined },
              ]}
              acciones={(
                <>
                  {material.aviso && barridoDeMaterial ? (
                    <PulsoButtonEnlace variant="ghost" size="sm" href={barridoDeMaterial.url} target="_blank" rel="noreferrer">
                      Abrir el barrido de Material <ExternalLink size={13} aria-hidden="true" />
                    </PulsoButtonEnlace>
                  ) : null}
                  {href ? (
                    <PulsoButtonEnlace variant="ghost" size="sm" href={href} target="_blank" rel="noreferrer" title={enlace?.estado === "enlace" ? enlace.titulo : undefined}>
                      {deMaterial ? "Abrir en Drive" : `Abrir en ${fila.servicio}`} <ExternalLink size={13} aria-hidden="true" />
                    </PulsoButtonEnlace>
                  ) : null}
                  {deMaterial ? null : (
                    <PulsoButton variant="secondary" size="sm" onClick={() => onCambiar(fila.id)}>Cambiar conexión</PulsoButton>
                  )}
                </>
              )}
            />
          );
        })}
      </ListaDeConexiones>

      <ColumnasQueSeLeen esperadas={columnas} lecturaClave={String(state?.synced_at ?? "")} onMapeoCambiado={onMapeoCambiado} />
    </div>
  );
}

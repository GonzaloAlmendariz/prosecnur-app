// Preparación › Contactos: la lista de la campaña, que se importa, se cambia o se olvida aquí, y sus columnas de
// correo y nombre (ADR 0161 §2). Antes vivía en Personas, dentro del editor, y Contactos mandaba allá a importar.
// Las acciones son las del editor (`listaDelCorreo.ts`); el estado es el del store del correo.

import { useState } from "react";

import type { MailRecipients, MailRecipientsMapping } from "../../../../api/materialMail";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { PulsoButton } from "../../../../components/PulsoButton";
import { fechaCorta } from "../../../../lib/formatoFecha";
import { formatoConteo } from "../../../../lib/formatoNumero";
import { FileSpreadsheet, Trash2, Users } from "../../../../vendor/lucide-react";
import { Segmented } from "../../../xlsformEditor/kit";
import { useListaDelCorreo } from "../listaDelCorreo";
import { avisoDeDominios, notasDeLectura, notasDelArchivo } from "../modeloCorreo";
import { ImportarArchivo, SelectorDeColumna } from "../PanelDestinatarios";
import { useCorreosStore } from "../store";
import { ListaDeLaRonda } from "./ListaDeLaRonda";
import "../correos.css";

type Props = {
  /** Tras importar, cambiar una columna u olvidar la lista: Contactos vuelve a leer quién está. */
  onCambio: () => void;
};

/** Corre la acción y devuelve el aviso de error que dejó el editor, si dejó uno. */
async function conAviso(accion: () => Promise<void>): Promise<string | null> {
  const antes = useCorreosStore.getState().aviso;
  await accion();
  const despues = useCorreosStore.getState().aviso;
  return despues && despues !== antes && despues.tono === "error" ? despues.texto : null;
}

function useAccionesDeLaLista(onCambio: () => void) {
  const acciones = useListaDelCorreo((s) => s.acciones);
  const ocupado = useCorreosStore((s) => s.ocupado !== null);
  const [error, setError] = useState<string | null>(null);
  const correr = (accion: (a: NonNullable<typeof acciones>) => Promise<void>) => {
    if (!acciones) return;
    setError(null);
    void conAviso(() => accion(acciones)).then((e) => {
      setError(e);
      onCambio();
    });
  };
  return { listo: acciones !== null, ocupado: ocupado || acciones === null, error, correr };
}

/** Sin lista: la de quienes no respondieron, si es una ronda posterior, o el vacío con el botón que importa. */
export function ImportarLaLista({ campaignId, onCambio }: Props & { campaignId: string | null }) {
  const { ocupado, error, correr } = useAccionesDeLaLista(onCambio);
  const importar = (primario: boolean) => (
    <ImportarArchivo etiqueta={primario ? "Importar la lista" : "Importar un archivo"} primario={primario} disabled={ocupado} onArchivo={(file) => correr((a) => a.importar(file))} />
  );
  const vacio = (
    <EstadoVacio
      tamano="normal"
      icono={<Users size={22} />}
      titulo="Esta campaña todavía no tiene contactos"
      descripcion="Una fila por persona con su correo, en CSV o XLSX. Las columnas del correo y del nombre se eligen después."
      accion={(
        <span className="rec-lista-importar">
          {importar(true)}
          {error ? <span className="rec-contactos-error" role="alert">{error}</span> : null}
        </span>
      )}
    />
  );
  if (!campaignId) return vacio;
  return (
    <ListaDeLaRonda campaignId={campaignId} ocupado={ocupado} error={error} onUsar={() => correr((a) => a.usarRonda())} importar={importar(false)} sinOferta={vacio} />
  );
}

/** Con lista: de qué archivo viene, cuántas filas quedan fuera, sus columnas y cambiarla u olvidarla. */
export function ListaDelCorreo({ onCambio }: Props) {
  const destinatarios = useCorreosStore((s) => s.destinatarios);
  const archivo = useListaDelCorreo((s) => s.archivo);
  const { ocupado, error, correr } = useAccionesDeLaLista(onCambio);
  if (!destinatarios?.loaded) return null;
  return (
    <TarjetaDeLaLista
      destinatarios={destinatarios}
      ocupado={ocupado}
      error={error}
      onImportar={(file) => correr((a) => a.importar(file))}
      onHoja={archivo && archivo.importedAt === destinatarios.imported_at ? (hoja) => correr((a) => a.importar(archivo.file, hoja)) : null}
      onMapear={(mapping) => correr((a) => a.mapear(mapping))}
      onOlvidar={() => correr((a) => a.olvidar())}
    />
  );
}

export function TarjetaDeLaLista({ destinatarios, ocupado, error, onImportar, onHoja, onMapear, onOlvidar }: {
  destinatarios: MailRecipients;
  ocupado: boolean;
  error: string | null;
  onImportar: (file: File) => void;
  /** Lee otra hoja del mismo archivo; `null` si el archivo ya no está a mano. */
  onHoja?: ((hoja: string) => void) | null;
  onMapear: (mapping: MailRecipientsMapping) => void;
  onOlvidar: () => void;
}) {
  const mapping = destinatarios.mapping ?? null;
  const columnas = destinatarios.columns ?? [];
  const counts = destinatarios.counts ?? null;
  const archivo = destinatarios.archivo ?? null;
  const notas = [...notasDelArchivo(archivo), ...notasDeLectura(destinatarios.encoding ?? null, counts)];
  const dominios = avisoDeDominios(destinatarios.dudosos);
  const fuera = counts
    ? [
      counts.without_email ? `${formatoConteo(counts.without_email)} sin correo` : "",
      counts.invalid_email ? `${formatoConteo(counts.invalid_email)} con correo inválido` : "",
      counts.duplicated ? `${formatoConteo(counts.duplicated)} ${counts.duplicated === 1 ? "repetido" : "repetidos"}` : "",
    ].filter(Boolean)
    : [];
  const cambiarMapeo = (patch: Partial<MailRecipientsMapping>) => {
    if (!mapping) return;
    onMapear({ ...mapping, ...patch });
  };

  return (
    <section className="rec-contactos-enlace rec-lista-del-correo" aria-labelledby="rec-lista-del-correo-titulo" data-testid="contactos-lista">
      <h2 id="rec-lista-del-correo-titulo" className="rec-contactos-titulo">
        <FileSpreadsheet size={16} aria-hidden />
        {destinatarios.ronda ? "Lista de la ronda" : "Lista importada"}
      </h2>
      <p className="rec-contactos-nota">
        {destinatarios.ronda ? `${destinatarios.ronda.origen}${destinatarios.ronda.corte ? `, corte del ${fechaCorta(destinatarios.ronda.corte)}` : ""}. ` : ""}
        {destinatarios.file_name ? `${destinatarios.file_name}: ` : ""}
        {counts ? `${formatoConteo(counts.total)} ${counts.total === 1 ? "fila" : "filas"}` : ""}
        {counts ? (fuera.length ? `; quedan fuera ${fuera.join(", ")}.` : ", todas con correo válido.") : ""}
      </p>
      {notas.length ? <p className="rec-contactos-nota">{notas.join(". ")}.</p> : null}
      {dominios ? <p className="rec-contactos-aviso" role="status">{dominios}</p> : null}
      {/* Sin columna de correo todas las filas quedan "sin correo": la causa es la columna, no las personas. */}
      {!mapping?.email_column && (counts?.total ?? 0) > 0 ? (
        <p className="rec-contactos-error" role="status">Ninguna columna se reconoce como correo: elígela en Correo.</p>
      ) : null}
      <div className="rec-mail-mapeo">
        {archivo && archivo.hojas.length > 1 ? (
          <label className="rec-mail-mapeo-fila">
            <span>Hoja</span>
            <select className="rec-mail-select" aria-label="Hoja del archivo" value={archivo.hoja ?? ""} disabled={ocupado || !onHoja} title={onHoja ? undefined : "Para leer otra hoja, importa el archivo de nuevo"} onChange={(e) => onHoja?.(e.target.value)}>
              {archivo.hojas.map((h) => <option key={h.nombre} value={h.nombre}>{h.nombre} ({formatoConteo(h.filas)} {h.filas === 1 ? "fila" : "filas"})</option>)}
              <option value="*">Todas ({formatoConteo(archivo.hojas.reduce((n, h) => n + h.filas, 0))} filas)</option>
            </select>
          </label>
        ) : null}
        <label className="rec-mail-mapeo-fila">
          <span>Correo</span>
          <SelectorDeColumna label="Columna del correo" value={mapping?.email_column ?? null} columnas={columnas} disabled={ocupado} onChange={(email_column) => cambiarMapeo({ email_column })} />
        </label>
        <label className="rec-mail-mapeo-fila">
          <span>Nombre</span>
          <SelectorDeColumna label="Columna del nombre" value={mapping?.name_column ?? null} columnas={columnas} disabled={ocupado} onChange={(name_column) => cambiarMapeo({ name_column })} />
        </label>
        <div className="rec-mail-mapeo-fila">
          <span>Formato</span>
          <Segmented
            aria-label="Formato del nombre"
            size="sm"
            value={mapping?.name_format ?? "nombre"}
            options={[
              { value: "nombre", label: "Nombre" },
              { value: "apellidos_coma_nombres", label: "Apellidos, Nombres" },
            ]}
            onChange={(name_format) => cambiarMapeo({ name_format })}
          />
        </div>
      </div>
      {error ? <p className="rec-contactos-error" role="alert">{error}</p> : null}
      <span className="rec-lista-botones">
        <ImportarArchivo etiqueta="Cambiar la lista" disabled={ocupado} onArchivo={onImportar} />
        <PulsoButton variant="ghost" size="sm" disabled={ocupado} onClick={onOlvidar}>
          <Trash2 size={14} aria-hidden /> Olvidar la lista
        </PulsoButton>
      </span>
    </section>
  );
}

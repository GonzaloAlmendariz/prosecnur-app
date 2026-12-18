// Anexar columnas de otro archivo a la base (variables de cruce u otras que
// vienen creadas aparte), en su panel lateral direccionable
// (`?panel=anexar-columnas`, C-02 de la segunda pasada). Tres pasos a la vista:
// el archivo (se suelta o se elige), el identificador común y las columnas.
// Las anexadas aparecen entre las columnas propias de la base, por incorporar.
// El estado vive en `anexarColumnasModel`.

import { useId, useReducer, useRef, useState } from "react";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { apiUpload, uploadKindForDataFile } from "../../../api/client";
import { apiAnexarColumnas, apiAnexarDesdePadron, apiAnexarVista } from "../../../api/estudio";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField } from "../../../components/PulsoField";
import { PulsoSelect } from "../../../components/PulsoSelect";
import { Sideover } from "../../../components/Sideover";
import { LoadingBlock } from "../../../components/States";
import { formatoConteoDe } from "../../../lib/formatoNumero";
import { FileSpreadsheet, FileUp, Upload } from "../../../vendor/lucide-react";
import { PANEL_ANEXAR_COLUMNAS } from "../panelesCarga";
import {
  ANEXAR_INICIAL,
  PASOS_ANEXAR,
  detalleDeColumna,
  motivoDeAnexar,
  pasosDeAnexar,
  reducirAnexar,
  rotuloDeAnexar,
  textoAnexadas,
  textoDeCoincidencia,
} from "./anexarColumnasModel";
import { PasosDelPanel } from "./PasosDelPanel";
import "./variablesBase.css";

export function AnexarColumnas({ base, onAnexadas, onCerrar }: {
  base: string;
  onAnexadas: () => Promise<void> | void;
  /** Cancelar cierra el panel (borra `panel` de la dirección). */
  onCerrar: () => void;
}) {
  const id = useId();
  const [e, despachar] = useReducer(reducirAnexar, ANEXAR_INICIAL);
  const [encima, setEncima] = useState(false);
  const entradaArchivo = useRef<HTMLInputElement>(null);
  const ocupado = e.ocupado !== "";

  const leer = async (f: File | null) => {
    if (!f) return;
    despachar({ tipo: "leyendo" });
    try {
      const up = await apiUpload(f, uploadKindForDataFile(f));
      const vista = await apiAnexarVista(base, up.file_id);
      despachar({ tipo: "leido", archivoId: up.file_id, vista });
    } catch (err) {
      despachar({ tipo: "fallo", texto: err instanceof Error ? err.message : String(err) });
    }
  };
  // El público y los segmentos que solo viven en el padrón de Monitoreo (unidad, departamento, dedicación) llegan
  // como un archivo más: el backend lo arma unido por el identificador de cada respuesta.
  const traerDelPadron = async () => {
    despachar({ tipo: "leyendo" });
    try {
      const padron = await apiAnexarDesdePadron(base);
      const vista = await apiAnexarVista(base, padron.file_id);
      despachar({ tipo: "leido", archivoId: padron.file_id, vista });
    } catch (err) {
      despachar({ tipo: "fallo", texto: err instanceof Error ? err.message : String(err) });
    }
  };
  const anexar = async () => {
    if (motivoDeAnexar(e) || ocupado) return;
    const n = e.elegidas.length;
    despachar({ tipo: "anexando" });
    try {
      const r = await apiAnexarColumnas(base, e.archivoId, e.clave, e.elegidas);
      despachar({ tipo: "anexadas", texto: textoAnexadas(n, r) });
      await onAnexadas();
    } catch (err) {
      despachar({ tipo: "fallo", texto: err instanceof Error ? err.message : String(err) });
    }
  };

  const motivo = motivoDeAnexar(e);
  const vista = e.vista;
  const k = vista?.claves.find((c) => c.clave === e.clave);
  const elegir = () => entradaArchivo.current?.click();

  return (
    <Sideover
      panel={PANEL_ANEXAR_COLUMNAS}
      alto="contenido"
      className="pulso-vb-sideover"
      bodyClassName="pulso-vb-sideover-cuerpo"
      title="Anexar columnas"
      icon={<FileUp size={16} aria-hidden="true" />}
      closeLabel="Cerrar anexar columnas"
      dismissible={e.ocupado !== "anexando"}
      stepper={<PasosDelPanel pasos={PASOS_ANEXAR} estados={pasosDeAnexar(e)} etiqueta="Pasos para anexar columnas" />}
      footerStatus={motivo && e.ocupado !== "leyendo" ? <span className="pulso-vb-motivo" data-motivo-anexar="">{motivo}</span> : null}
      footer={(
        <>
          <PulsoButton variant="secondary" size="md" disabled={e.ocupado === "anexando"} onClick={onCerrar}>
            Cancelar
          </PulsoButton>
          <PulsoButton variant="primary" size="md" disabled={motivo !== null || ocupado} onClick={() => void anexar()}>
            <FileUp size={14} aria-hidden="true" />
            {e.ocupado === "anexando" ? "Anexando" : rotuloDeAnexar(e.elegidas.length)}
          </PulsoButton>
        </>
      )}
    >
      {e.mensaje ? (
        <p className={e.mensaje.ok ? "pulso-vb-resultado" : "pulso-vb-resultado is-error"} role={e.mensaje.ok ? "status" : "alert"}>
          {e.mensaje.texto}
        </p>
      ) : null}

      <section className="pulso-vb-paso" aria-labelledby={`${id}-archivo`}>
        <h3 id={`${id}-archivo`} className="pulso-vb-paso-titulo">Archivo</h3>
        <input
          ref={entradaArchivo}
          type="file"
          accept=".xlsx,.xls,.csv,.sav"
          className="pulso-sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(ev) => { void leer(ev.target.files?.[0] ?? null); ev.target.value = ""; }}
        />
        {e.ocupado === "leyendo" ? (
          <LoadingBlock variant="inline" label="Leyendo el archivo" />
        ) : vista ? (
          <div className="pulso-vb-archivo" data-qa-geometry-capacity="owned">
            <FileSpreadsheet size={18} aria-hidden="true" />
            <span className="pulso-vb-archivo-nombre" title={vista.archivo}>{vista.archivo}</span>
            <span className="pulso-vb-archivo-detalle">{formatoConteoDe(vista.columnas.length, "columna", "columnas")}</span>
            <PulsoButton variant="ghost" size="sm" onClick={() => despachar({ tipo: "otro-archivo" })}>
              Cambiar archivo
            </PulsoButton>
          </div>
        ) : (
          <div
            className="pulso-vb-zona"
            data-encima={encima ? "" : undefined}
            data-qa-geometry-capacity="owned"
            onDragOver={(ev) => { ev.preventDefault(); setEncima(true); }}
            onDragLeave={() => setEncima(false)}
            onDrop={(ev) => {
              ev.preventDefault();
              setEncima(false);
              void leer(ev.dataTransfer.files?.[0] ?? null);
            }}
          >
            <Upload size={22} aria-hidden="true" />
            <strong>Archivo con las columnas</strong>
            <span>Arrástralo aquí. Excel, CSV o SAV.</span>
            <div className="pulso-vb-zona-acciones">
              <PulsoButton variant="secondary" size="sm" onClick={elegir}>
                Elegir archivo
              </PulsoButton>
              <PulsoButton variant="ghost" size="sm" onClick={() => void traerDelPadron()}>
                Traer del padrón de Monitoreo
              </PulsoButton>
            </div>
          </div>
        )}
      </section>

      <section className="pulso-vb-paso" aria-labelledby={`${id}-clave`}>
        <h3 id={`${id}-clave`} className="pulso-vb-paso-titulo">Identificador común</h3>
        {!vista ? (
          <p className="pulso-vb-paso-nota">Se elige después de leer el archivo.</p>
        ) : !vista.claves.length ? (
          <p className="pulso-vb-resultado is-error" role="alert">
            {`"${vista.archivo}" no comparte un identificador con la base (_uuid, respondent_id u otro código de caso).`}
          </p>
        ) : (
          <PulsoField label="Unir por" hint={k ? textoDeCoincidencia(k) : undefined}>
            <PulsoSelect
              value={e.clave || undefined}
              onValueChange={(clave) => despachar({ tipo: "clave", clave })}
              options={vista.claves.map((c) => ({ value: c.clave, label: c.clave }))}
              placeholder="Elige el identificador"
            />
          </PulsoField>
        )}
      </section>

      <section className="pulso-vb-paso" aria-labelledby={`${id}-columnas`}>
        <h3 id={`${id}-columnas`} className="pulso-vb-paso-titulo">Columnas</h3>
        {!vista || !vista.claves.length ? (
          <p className="pulso-vb-paso-nota">Se eligen después de leer el archivo.</p>
        ) : (
          <ul className="pulso-vb-anexar-lista" aria-label="Columnas del archivo">
            {vista.columnas.map((c) => {
              const elegida = e.elegidas.includes(c.nombre);
              return (
                <li key={c.nombre} data-ya={c.ya_en_la_base ? "" : undefined}>
                  <label>
                    <PulsoSwitch
                      size="sm"
                      checked={elegida}
                      disabled={c.ya_en_la_base || ocupado}
                      onCheckedChange={() => despachar({ tipo: "alternar", nombre: c.nombre })}
                      ariaLabel={`Anexar la columna ${c.nombre}`}
                    />
                    <code title={c.nombre}>{c.nombre}</code>
                  </label>
                  <span>{detalleDeColumna(c)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Sideover>
  );
}

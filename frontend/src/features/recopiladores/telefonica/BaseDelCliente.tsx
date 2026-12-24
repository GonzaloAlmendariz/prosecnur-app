// Telefónica › Origen › Casos: la base del cliente de una ronda (ADR 0156, vista `telefonica.origen.casos`
// del prototipo aprobado). Se descarga el formato, se llena fuera de la app y se sube; R lo lee, lo guarda en
// el .pulso y devuelve el resumen: casos leídos, problemas de lectura con sus filas y las primeras filas.
// Una fila con problema no se descarta: se cuenta y se lista.
//
// Contrato de Superficie: "Base del cliente" y "Casos leídos" son pares (equal); problemas y filas leídas
// son secciones independientes. El vacío de la ronda sin base vive dentro de "Casos leídos" (C3). La
// readiness es la del shell (la configuración); la lectura de la base se marca con `aria-busy`.

import { useCallback, useEffect, useRef, useState } from "react";

import { Termino } from "../../../components/Termino";
import {
  apiMaterialTelefonicaBaseCliente,
  apiMaterialTelefonicaColumnasBaseCliente,
  apiMaterialTelefonicaFormatoBaseCliente,
  apiMaterialTelefonicaQuitarBaseCliente,
  apiMaterialTelefonicaSubirBaseCliente,
  SIN_BASE_DEL_CLIENTE,
  type BaseDelCliente as Base,
  type ConfigTelefonica,
  type EmparejamientoDeColumnas,
  type EstadoBaseDelCliente,
} from "../../../api/materialTelefonica";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { Dialog } from "../../../components/Dialog";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { errorLegible } from "../../../components/entregables/generacionModelo";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { AlertTriangle, Check, Columns3, FileSpreadsheet, List, Loader2, Pencil, Phone, Table2, Trash2, Upload } from "../../../vendor/lucide-react";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { ColumnasDeLaBase } from "./ColumnasDeLaBase";
import { EmparejarColumnas } from "./EmparejarColumnas";
import {
  detalleDelFormato,
  hayQuePreguntar,
  rondaEditable,
  resumenDeLectura,
  rotuloDeProblema,
  textoDeFilas,
  textoDeProblemas,
  textoDeTelefonos,
  textoDeVistaPrevia,
} from "./modeloBaseCliente";
import "./baseCliente.css";

const fmt = (n: number) => n.toLocaleString("es-PE");

type Lectura =
  | { fase: "leyendo" }
  | { fase: "error"; causa: string }
  | { fase: "lista"; estado: EstadoBaseDelCliente };

type Accion = { tipo: "quieta" } | { tipo: "subiendo" } | { tipo: "quitando" } | { tipo: "fallo"; causa: string };

/** Un Excel cuyas columnas no calzan por nombre: espera que se elija cuál es cuál. */
type PorEmparejar = { archivo: File; emparejamiento: EmparejamientoDeColumnas; leyendo: boolean; error: string | null };

/** La base de la ronda que se mira, con subir y quitar. Una sola máquina de estados por cada eje. */
export function useBaseDelCliente(campaignId: string, ronda: number, alSubir?: () => void) {
  const [lectura, setLectura] = useState<Lectura>({ fase: "leyendo" });
  const [accion, setAccion] = useState<Accion>({ tipo: "quieta" });

  useEffect(() => {
    let vivo = true;
    setLectura({ fase: "leyendo" });
    setAccion({ tipo: "quieta" });
    apiMaterialTelefonicaBaseCliente(campaignId, ronda)
      .then((estado) => { if (vivo) setLectura({ fase: "lista", estado }); })
      .catch((e: unknown) => { if (vivo) setLectura({ fase: "error", causa: errorLegible(e).causa }); });
    return () => { vivo = false; };
  }, [campaignId, ronda]);

  const [porEmparejar, setPorEmparejar] = useState<PorEmparejar | null>(null);

  const leer = useCallback(async (archivo: File, columnas?: Record<string, string>) => {
    setLectura({ fase: "lista", estado: await apiMaterialTelefonicaSubirBaseCliente(campaignId, ronda, archivo, columnas) });
    setAccion({ tipo: "quieta" });
    // Sin casos declarados, la base los declara en el backend: la configuración se vuelve a leer.
    alSubir?.();
  }, [campaignId, ronda, alSubir]);

  // Primero los encabezados: si no calzan por nombre, se pregunta cuál es cuál antes de leer.
  const subir = useCallback(async (archivo: File) => {
    setAccion({ tipo: "subiendo" });
    try {
      const emparejamiento = await apiMaterialTelefonicaColumnasBaseCliente(campaignId, archivo);
      if (emparejamiento && hayQuePreguntar(emparejamiento.pedidas, emparejamiento.columnas)) {
        setPorEmparejar({ archivo, emparejamiento, leyendo: false, error: null });
        setAccion({ tipo: "quieta" });
        return;
      }
      await leer(archivo);
    } catch (e: unknown) {
      setAccion({ tipo: "fallo", causa: errorLegible(e).causa });
    }
  }, [campaignId, leer]);

  const leerEmparejado = useCallback(async (columnas: Record<string, string>) => {
    if (!porEmparejar) return;
    setPorEmparejar({ ...porEmparejar, leyendo: true, error: null });
    try {
      await leer(porEmparejar.archivo, columnas);
      setPorEmparejar(null);
    } catch (e: unknown) {
      setPorEmparejar({ ...porEmparejar, leyendo: false, error: errorLegible(e).causa });
    }
  }, [porEmparejar, leer]);

  const quitar = useCallback(async (): Promise<boolean> => {
    setAccion({ tipo: "quitando" });
    try {
      await apiMaterialTelefonicaQuitarBaseCliente(campaignId, ronda);
      setLectura({ fase: "lista", estado: { disponible: false, ronda, causa: SIN_BASE_DEL_CLIENTE } });
      setAccion({ tipo: "quieta" });
      return true;
    } catch (e: unknown) {
      setAccion({ tipo: "fallo", causa: errorLegible(e).causa });
      return false;
    }
  }, [campaignId, ronda]);

  return { lectura, accion, subir, quitar, porEmparejar, leerEmparejado, cancelarEmparejar: () => setPorEmparejar(null) };
}

const USO_DEL_RESPALDO = [
  [false, "Solo muestra"],
  [true, "Muestra y respaldo"],
] as const;

type Props = {
  config: ConfigTelefonica;
  ronda: number;
  /** Lleva a la llave, los teléfonos y los estratos de la configuración. */
  onEditar: () => void;
  /** Tras subir el Excel: sin casos declarados, la base los declara y la configuración cambia. */
  alSubir?: () => void;
  /** Guarda si la ronda usa respaldo (el reemplazo de la campaña). Sin él, la pregunta se muestra fija. */
  onUsoDelRespaldo?: (usa: boolean) => void;
  guardando?: boolean;
};

export function BaseDelCliente({ config, ronda, onEditar, alSubir, onUsoDelRespaldo, guardando = false }: Props) {
  const { lectura, accion, subir, quitar, porEmparejar, leerEmparejado, cancelarEmparejar } = useBaseDelCliente(config.campaign_id, ronda, alSubir);
  const formato = useGeneracion({ titulo: "Formato de la base del cliente", modulo: MODULO_MATERIAL, formato: "xlsx", articulo: "el" });
  // Cerrar el aviso de la descarga no deshace el paso: el archivo ya está bajado.
  const [formatoBajado, setFormatoBajado] = useState(false);
  useEffect(() => { if (formato.estado.fase === "lista") setFormatoBajado(true); }, [formato.estado.fase]);
  const entrada = useRef<HTMLInputElement>(null);
  const [confirmando, setConfirmando] = useState(false);

  const base: Base | null = lectura.fase === "lista" && lectura.estado.disponible ? lectura.estado.base : null;
  const editable = rondaEditable(config.rondas, ronda);
  const ocupado = accion.tipo === "subiendo" || accion.tipo === "quitando";
  const leyendo = lectura.fase === "leyendo";

  // El orden de la guía: primero se declaran los casos (la llave arma el formato y es la columna que se busca al
  // subir), después el formato, el Excel y la subida.
  const declarados = config.muestra > 0;
  const pasos = [
    {
      titulo: "Declarar los casos",
      detalle: declarados
        ? config.reemplazo
          ? `${config.muestra.toLocaleString("es-PE")} de muestra y ${config.backup.toLocaleString("es-PE")} de respaldo, llave "${config.llave}"`
          : `${config.muestra.toLocaleString("es-PE")} de muestra, llave "${config.llave}"`
        : "Muestra, respaldo y llave, en Casos del barrido",
      hecho: declarados,
      ir: declarados ? undefined : onEditar,
    },
    // El formato bajado en esta pantalla también cuenta: el paso siguiente (llenarlo) ya puede empezar.
    { titulo: "Descargar el formato", detalle: detalleDelFormato(config), hecho: Boolean(base) || formatoBajado },
    {
      titulo: "Llenarlo con la base del cliente",
      detalle: config.reemplazo
        ? "Fuera de la app, una fila por caso; en Origen, muestra o respaldo"
        : "Fuera de la app, una fila por caso",
      hecho: Boolean(base),
    },
    { titulo: "Subir el Excel llenado", detalle: base ? resumenDeLectura(base) : "Sin base del cliente", hecho: Boolean(base) },
  ];

  const acciones = (
    <>
      <PulsoButton
        variant="secondary"
        size="sm"
        disabled={formato.estado.fase === "en_curso"}
        onClick={() => { void formato.ejecutar(() => apiMaterialTelefonicaFormatoBaseCliente(config.campaign_id)); }}
      >
        <FileSpreadsheet size={14} aria-hidden /> Descargar formato
      </PulsoButton>
      <PulsoButton
        variant="primary"
        size="sm"
        disabled={!editable || ocupado || leyendo}
        title={editable ? undefined : `La ronda ${ronda} está cerrada; la base se sube en la ronda en curso.`}
        onClick={() => entrada.current?.click()}
      >
        {accion.tipo === "subiendo" ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <Upload size={14} aria-hidden />}
        {accion.tipo === "subiendo" ? "Leyendo el Excel" : "Subir Excel llenado"}
      </PulsoButton>
    </>
  );

  return (
    <div
      className="rec-tel-base-cliente"
      data-qa-geometry-member
      data-qa-geometry-group="material-campo/telefonica/base-cliente"
      data-qa-geometry-contract="intrinsic"
      aria-busy={leyendo || ocupado}
    >
      <input
        ref={entrada}
        type="file"
        accept=".xlsx,.xls"
        hidden
        aria-label="Excel llenado con la base del cliente"
        onChange={(e) => {
          const archivo = e.target.files?.[0];
          e.target.value = "";
          if (archivo) void subir(archivo);
        }}
      />
      <div className="rec-terr-tarjetas rec-tel-pares" data-qa-geometry-member data-qa-geometry-group="material-campo/telefonica/base-cliente-pares" data-qa-geometry-contract="equal">
        <Panel className="rec-tel-tarjeta" data-entra="sube" data-qa-geometry-member title={<><Phone size={16} aria-hidden /> Base del cliente</>} actions={acciones}>
          {/* Lo primero que se decide: si hay respaldo. Sin respaldo, la columna Origen no se pide. */}
          <div className="rec-tel-respaldo">
            <span id={`rec-tel-respaldo-${ronda}`} className="rec-tel-respaldo-pregunta">¿La ronda usa casos de respaldo?</span>
            <GlidingRadioGroup
              value={config.reemplazo}
              options={USO_DEL_RESPALDO}
              getOptionValue={(o) => o[0]}
              onValueChange={(v) => onUsoDelRespaldo?.(v)}
              className="rec-terr-opciones"
              aria-labelledby={`rec-tel-respaldo-${ronda}`}
              getOptionProps={() => ({ disabled: !onUsoDelRespaldo || guardando || ocupado })}
            >
              {(o) => <span>{o[1]}</span>}
            </GlidingRadioGroup>
            <span className="rec-terr-nota">
              {config.reemplazo
                ? "Quien no contesta se reemplaza con un caso de respaldo. El Excel lleva la columna Origen."
                : "Solo se llama a la muestra. El Excel no necesita la columna Origen."}
              {!config.reemplazo && base && base.respaldo > 0
                ? ` La base subida trae ${base.respaldo === 1 ? "1 caso" : `${fmt(base.respaldo)} casos`} de respaldo, que quedan fuera del libro.`
                : ""}
            </span>
          </div>
          <ol className="rec-tel-pasos" data-qa-geometry-group="material-campo/telefonica/base-cliente-pasos" data-qa-geometry-contract="intrinsic">
            {pasos.map((p, i) => (
              <li key={p.titulo} className={`rec-tel-paso${p.hecho ? " is-hecho" : ""}`} data-qa-geometry-member>
                <span className="rec-tel-paso-marca" aria-hidden>{p.hecho ? <Check size={11} /> : i + 1}</span>
                <span className="rec-tel-paso-texto">
                  <b>{p.titulo}</b>
                  <span>{p.detalle}</span>
                </span>
                {"ir" in p && p.ir ? (
                  <PulsoButton variant="secondary" size="sm" onClick={p.ir}>Declarar</PulsoButton>
                ) : (
                  <span className="rec-tel-paso-estado">{p.hecho ? "Hecho" : "Pendiente"}</span>
                )}
              </li>
            ))}
          </ol>
          <ContenedorEntregable estado={formato.estado} forma="bloque" onCerrar={formato.cerrar} />
          {accion.tipo === "fallo" ? (
            <p className="rec-terr-error" role="alert">
              {accion.causa}{" "}
              {/llave/i.test(accion.causa) ? <button type="button" className="rec-tel-ir-llave" onClick={onEditar}>Ir a la llave</button> : null}
            </p>
          ) : null}
          {base && editable ? (
            <div className="rec-tel-base-cliente-pie">
              <PulsoButton variant="danger" size="sm" disabled={ocupado} onClick={() => setConfirmando(true)}>
                <Trash2 size={14} aria-hidden /> Quitar la base del cliente
              </PulsoButton>
            </div>
          ) : null}
        </Panel>

        <Panel
          className="rec-tel-tarjeta"
          data-entra="sube"
          data-qa-geometry-member
          data-qa-geometry-capacity="owned"
          title={<><List size={16} aria-hidden /> Casos leídos</>}
          actions={<PulsoButton variant="secondary" size="sm" title="Llave, teléfonos y estratos" onClick={onEditar}><Pencil size={14} aria-hidden /> Editar</PulsoButton>}
        >
          {lectura.fase === "leyendo" ? <CargaDeBloque label="Leyendo la base del cliente" /> : null}
          {lectura.fase === "error" ? <p className="rec-terr-error" role="alert">{lectura.causa}</p> : null}
          {lectura.fase === "lista" && !lectura.estado.disponible ? (
            <EstadoVacio icono={<List size={18} />} titulo="Sin base del cliente" descripcion={lectura.estado.causa} />
          ) : null}
          {base ? <CasosLeidos base={base} declarados={{ muestra: config.muestra, respaldo: config.backup, telefonos: config.telefonos }} /> : null}
        </Panel>
      </div>

      <Panel className="rec-tel-tarjeta" data-entra="sube" data-qa-geometry-member title={<><Columns3 size={16} aria-hidden /> Columnas del Excel</>}>
        <ColumnasDeLaBase config={config} base={base} />
      </Panel>

      {base && base.problemas.length ? <ProblemasDeLectura base={base} /> : null}
      {base ? <FilasLeidas base={base} /> : null}

      {porEmparejar ? (
        <EmparejarColumnas
          emparejamiento={porEmparejar.emparejamiento}
          leyendo={porEmparejar.leyendo}
          error={porEmparejar.error}
          onLeer={(columnas) => { void leerEmparejado(columnas); }}
          onCancelar={cancelarEmparejar}
        />
      ) : null}

      <Dialog
        open={confirmando}
        onOpenChange={(abierto) => { if (!abierto && accion.tipo !== "quitando") setConfirmando(false); }}
        size="sm"
        tono="peligro"
        icon={<Trash2 size={16} />}
        title="Quitar la base del cliente"
        dismissible={accion.tipo !== "quitando"}
        closeOnOutside={false}
        footer={(
          <>
            <PulsoButton variant="ghost" size="sm" disabled={accion.tipo === "quitando"} onClick={() => setConfirmando(false)}>Cancelar</PulsoButton>
            <PulsoButton
              variant="danger"
              confirm
              size="sm"
              disabled={accion.tipo === "quitando"}
              onClick={() => { void quitar().then((ok) => { if (ok) setConfirmando(false); }); }}
            >
              {accion.tipo === "quitando" ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <Trash2 size={14} aria-hidden />}
              {accion.tipo === "quitando" ? "Quitando" : "Quitar la base"}
            </PulsoButton>
          </>
        )}
      >
        <p className="rec-tel-base-cliente-confirmar">
          {base
            ? `Se quita ${base.archivo || "el Excel"} de la ronda ${ronda} (${base.filas === 1 ? "1 fila" : `${fmt(base.filas)} filas`}). Sin base del cliente, el libro de barrido sale de la selección de Cálculo de muestra.`
            : `La ronda ${ronda} no tiene base del cliente.`}
        </p>
        {accion.tipo === "fallo" ? <p className="rec-terr-error" role="alert">{accion.causa}</p> : null}
      </Dialog>
    </div>
  );
}

function Columnas({ nombres }: { nombres: readonly string[] }) {
  if (!nombres.length) return <span className="rec-tel-kv-vacio">Ninguna</span>;
  return <span className="rec-tel-columnas">{nombres.map((c) => <span key={c} className="rec-tel-col">{c}</span>)}</span>;
}

/**
 * Lo que se leyó del Excel. Muestra y respaldo ya están en la fila de cifras de la pestaña (lo declarado);
 * aquí solo aparecen cuando el Excel trae otra cantidad, con lo declarado al lado.
 */
function CasosLeidos({ base, declarados }: { base: Base; declarados: { muestra: number; respaldo: number; telefonos: number } }) {
  const otraMuestra = declarados.muestra > 0 && base.muestra !== declarados.muestra;
  const otroRespaldo = declarados.muestra > 0 && base.respaldo !== declarados.respaldo;
  return (
    <dl className="rec-tel-kv">
      {otraMuestra ? <><dt>Casos de muestra</dt><dd className="is-cifra">{`${fmt(base.muestra)} (se declararon ${fmt(declarados.muestra)})`}</dd></> : null}
      {otroRespaldo ? <><dt>Respaldo</dt><dd className="is-cifra">{`${fmt(base.respaldo)} (se declararon ${fmt(declarados.respaldo)})`}</dd></> : null}
      <dt>Llave del caso</dt><dd>{base.llave || "Sin llave"}</dd>
      {/* Lo declarado arriba y lo leído aquí no se contradicen en silencio: si cambió después de subir el Excel, se dice. */}
      <dt>Teléfonos por caso</dt><dd>{base.telefonos !== declarados.telefonos && declarados.telefonos > 0
        ? `${textoDeTelefonos(base.telefonos)} (se declararon ${fmt(declarados.telefonos)})`
        : textoDeTelefonos(base.telefonos)}</dd>
      <dt><Termino>Estratos</Termino></dt><dd><Columnas nombres={base.estratos} /></dd>
      <dt>Otras columnas</dt><dd><Columnas nombres={base.otras_columnas} /></dd>
    </dl>
  );
}

function ProblemasDeLectura({ base }: { base: Base }) {
  return (
    <Panel
      className="rec-tel-tarjeta"
      data-entra="sube"
      data-qa-geometry-member
      title={<><AlertTriangle size={16} aria-hidden /> Problemas de lectura</>}
      actions={<span className="rec-tel-problemas-cuenta">{textoDeProblemas(base.problemas.length)}</span>}
    >
      <ul className="rec-tel-problemas" data-qa-geometry-group="material-campo/telefonica/base-cliente-problemas" data-qa-geometry-contract="intrinsic">
        {base.problemas.map((p, i) => (
          <li key={`${p.tipo}-${i}`} className="rec-tel-problema" data-qa-geometry-member>
            <AlertTriangle size={14} aria-hidden className="rec-tel-problema-icono" />
            <span className="rec-tel-problema-texto">
              <b>{rotuloDeProblema(p.tipo)}</b>
              {p.detalle ? <span>{p.detalle}</span> : null}
              {p.filas.length ? <span className="rec-tel-problema-filas">{textoDeFilas(p.filas)}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

type FilaDeVista = { id: string; valores: Record<string, string> };

function FilasLeidas({ base }: { base: Base }) {
  const { columnas, filas } = base.vista_previa;
  const tabla: PulsoTableColumna<FilaDeVista>[] = columnas.map((c) => ({
    id: c,
    encabezado: c,
    ancho: Math.min(240, Math.max(120, c.length * 9 + 32)),
    celda: (f) => f.valores[c] ?? "",
  }));
  const datos = filas.map((valores, i) => ({ id: String(i), valores }));
  return (
    <Panel className="rec-tel-tarjeta" data-entra="sube" data-qa-geometry-member title={<><Table2 size={16} aria-hidden /> Filas leídas</>}>
      <p className="rec-terr-nota">{textoDeVistaPrevia(filas.length, base.filas)}</p>
      {columnas.length ? (
        <PulsoTable columnas={tabla} filas={datos} idDeFila={(f) => f.id} ariaLabel="Primeras filas del Excel" densidad="compacta" />
      ) : (
        <EstadoVacio icono={<Table2 size={18} />} titulo="Sin filas para mostrar" descripcion="La lectura no trajo las primeras filas del Excel." />
      )}
    </Panel>
  );
}

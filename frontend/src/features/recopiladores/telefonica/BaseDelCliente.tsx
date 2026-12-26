// Telefónica › Preparación › Casos: la base del cliente de una ronda (ADR 0156). Se empieza por el Excel: la app lee
// sus columnas, propone para qué se usa cada una (UsosDeLasColumnas) y con lo confirmado queda configurada la campaña.
// Con una base leída, la pestaña muestra de qué columna salió cada dato, los problemas de lectura con sus filas y las
// primeras filas. Una fila con problema no se descarta: se cuenta y se lista. Con el mismo formato de la ronda
// anterior, el Excel se lee sin preguntar.
//
// Contrato de Superficie: "Base del cliente" y "Columnas del Excel" son pares (equal); problemas y filas leídas son
// secciones independientes. Sin base, un solo panel con la zona donde se suelta el archivo. La readiness es la del
// shell (la configuración); la lectura de la base se marca con `aria-busy`.

import { useCallback, useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";

import { Termino } from "../../../components/Termino";
import {
  apiMaterialTelefonicaBaseCliente,
  apiMaterialTelefonicaColumnasBaseCliente,
  apiMaterialTelefonicaFormatoBaseCliente,
  apiMaterialTelefonicaQuitarBaseCliente,
  apiMaterialTelefonicaSubirBaseCliente,
  SIN_BASE_DEL_CLIENTE,
  type BaseDelCliente as Base,
  type CambioTelefonico,
  type ColumnasDelExcel,
  type ConfigTelefonica,
  type EstadoBaseDelCliente,
} from "../../../api/materialTelefonica";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { Dialog } from "../../../components/Dialog";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { errorLegible } from "../../../components/entregables/generacionModelo";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { AlertTriangle, Columns3, FileSpreadsheet, Loader2, Phone, Table2, Trash2, Upload } from "../../../vendor/lucide-react";
import { fechaConAnio } from "../../../lib/formatoFecha";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import { UsosDeLasColumnas } from "./UsosDeLasColumnas";
import {
  rondaEditable,
  rotuloDeProblema,
  textoDeCasos,
  textoDeFilas,
  textoDeProblemas,
  textoDeVistaPrevia,
  type Usos,
} from "./modeloBaseCliente";
import "./baseCliente.css";

const fmt = (n: number) => n.toLocaleString("es-PE");

type Lectura =
  | { fase: "leyendo" }
  | { fase: "error"; causa: string }
  | { fase: "lista"; estado: EstadoBaseDelCliente };

type Accion = { tipo: "quieta" } | { tipo: "subiendo" } | { tipo: "columnas" } | { tipo: "quitando" } | { tipo: "fallo"; causa: string };

/** Las columnas por confirmar: de un Excel recién elegido o (`archivo` nulo) de la base que la ronda ya tiene. */
type PorConfirmar = { archivo: File | null; excel: ColumnasDelExcel; leyendo: boolean; error: string | null };

/** La base de la ronda que se mira, con subir, corregir columnas y quitar. Una sola máquina de estados por cada eje. */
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

  const [porConfirmar, setPorConfirmar] = useState<PorConfirmar | null>(null);

  const leer = useCallback(async (archivo: File | null, usos?: Usos, hoja?: string) => {
    setLectura({ fase: "lista", estado: await apiMaterialTelefonicaSubirBaseCliente(campaignId, ronda, archivo, usos, hoja) });
    setAccion({ tipo: "quieta" });
    // La base trae la configuración de la campaña: se vuelve a leer.
    alSubir?.();
  }, [campaignId, ronda, alSubir]);

  const mirarColumnas = useCallback(async (archivo: File | null) => {
    setAccion({ tipo: archivo ? "subiendo" : "columnas" });
    try {
      const excel = await apiMaterialTelefonicaColumnasBaseCliente(campaignId, ronda, archivo);
      if (excel.preguntar) {
        setPorConfirmar({ archivo, excel, leyendo: false, error: null });
        setAccion({ tipo: "quieta" });
        return;
      }
      await leer(archivo);
    } catch (e: unknown) {
      setAccion({ tipo: "fallo", causa: errorLegible(e).causa });
    }
  }, [campaignId, ronda, leer]);

  const confirmar = useCallback(async (usos: Usos) => {
    if (!porConfirmar) return;
    setPorConfirmar({ ...porConfirmar, leyendo: true, error: null });
    try {
      // La hoja va siempre que haya archivo: es la que se vio en el diálogo.
      await leer(porConfirmar.archivo, usos, porConfirmar.archivo ? porConfirmar.excel.hoja : undefined);
      setPorConfirmar(null);
    } catch (e: unknown) {
      setPorConfirmar({ ...porConfirmar, leyendo: false, error: errorLegible(e).causa });
    }
  }, [porConfirmar, leer]);

  const elegirHoja = useCallback(async (hoja: string) => {
    if (!porConfirmar) return;
    setPorConfirmar({ ...porConfirmar, leyendo: true, error: null });
    try {
      const excel = await apiMaterialTelefonicaColumnasBaseCliente(campaignId, ronda, porConfirmar.archivo, hoja);
      setPorConfirmar({ ...porConfirmar, excel, leyendo: false, error: null });
    } catch (e: unknown) {
      setPorConfirmar({ ...porConfirmar, leyendo: false, error: errorLegible(e).causa });
    }
  }, [porConfirmar, campaignId, ronda]);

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

  return { lectura, accion, mirarColumnas, quitar, porConfirmar, confirmar, elegirHoja, cancelar: () => setPorConfirmar(null) };
}

type Props = {
  config: ConfigTelefonica;
  ronda: number;
  /** Tras leer la base, la configuración cambia y se vuelve a leer. */
  alSubir?: () => void;
  /** Guarda las cantidades de la base cuando las declaradas a mano son otras. */
  guardar?: (cambio: CambioTelefonico) => void;
  guardando?: boolean;
  /** Lo que va debajo según haya o no base: los ajustes que no salen del Excel, o la declaración a mano. */
  children?: (conBase: boolean) => ReactNode;
};

export function BaseDelCliente({ config, ronda, alSubir, guardar, guardando = false, children }: Props) {
  const { lectura, accion, mirarColumnas, quitar, porConfirmar, confirmar, elegirHoja, cancelar } = useBaseDelCliente(config.campaign_id, ronda, alSubir);
  const formato = useGeneracion({ titulo: "Formato de la base del cliente", modulo: MODULO_MATERIAL, formato: "xlsx", articulo: "el" });
  const entrada = useRef<HTMLInputElement>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [encima, setEncima] = useState(false);

  const base: Base | null = lectura.fase === "lista" && lectura.estado.disponible ? lectura.estado.base : null;
  const editable = rondaEditable(config.rondas, ronda);
  const ocupado = accion.tipo === "subiendo" || accion.tipo === "columnas" || accion.tipo === "quitando";
  const leyendo = lectura.fase === "leyendo";
  const puede = editable && !ocupado && !leyendo;
  const cerrada = editable ? undefined : `La ronda ${ronda} está cerrada. La base se sube en la ronda en curso.`;

  const elegir = (
    <PulsoButton variant={base ? "secondary" : "primary"} size="sm" disabled={!puede} title={cerrada} onClick={() => entrada.current?.click()}>
      {accion.tipo === "subiendo" ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <Upload size={14} aria-hidden />}
      {accion.tipo === "subiendo" ? "Leyendo el Excel" : base ? "Reemplazar el Excel" : "Elegir el Excel"}
    </PulsoButton>
  );
  const descargar = (
    <PulsoButton
      variant={base ? "ghost" : "secondary"}
      size="sm"
      disabled={formato.estado.fase === "en_curso"}
      onClick={() => { void formato.ejecutar(() => apiMaterialTelefonicaFormatoBaseCliente(config.campaign_id)); }}
    >
      <FileSpreadsheet size={14} aria-hidden /> Descargar formato
    </PulsoButton>
  );
  const avisos = (
    <>
      <ContenedorEntregable estado={formato.estado} forma="bloque" onCerrar={formato.cerrar} />
      {accion.tipo === "fallo" ? <p className="rec-terr-error" role="alert">{accion.causa}</p> : null}
    </>
  );
  const soltar = (e: DragEvent) => {
    e.preventDefault();
    setEncima(false);
    const archivo = e.dataTransfer.files?.[0];
    if (archivo && puede) void mirarColumnas(archivo);
  };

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
        accept=".xlsx,.xlsm,.xls,.csv"
        hidden
        aria-label="Excel con la base del cliente"
        onChange={(e) => {
          const archivo = e.target.files?.[0];
          e.target.value = "";
          if (archivo) void mirarColumnas(archivo);
        }}
      />
      {base ? (
        <div className="rec-terr-tarjetas rec-tel-pares" data-qa-geometry-member data-qa-geometry-group="material-campo/telefonica/base-cliente-pares" data-qa-geometry-contract="equal">
          <Panel
            className="rec-tel-tarjeta"
            data-entra="sube"
            data-qa-geometry-member
            data-qa-geometry-capacity="owned"
            title={<><Phone size={16} aria-hidden /> Base del cliente</>}
            actions={<>{descargar}{elegir}</>}
          >
            <ArchivoLeido base={base} config={config} guardar={editable ? guardar : undefined} guardando={guardando} />
            {avisos}
            {editable ? (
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
            title={<><Columns3 size={16} aria-hidden /> Columnas del Excel</>}
            actions={(
              <PulsoButton variant="secondary" size="sm" disabled={!puede} title={cerrada} onClick={() => { void mirarColumnas(null); }}>
                {accion.tipo === "columnas" ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : null}
                Corregir columnas
              </PulsoButton>
            )}
          >
            <ColumnasLeidas base={base} />
          </Panel>
        </div>
      ) : (
        <Panel className="rec-tel-tarjeta" data-entra="sube" data-qa-geometry-member title={<><Phone size={16} aria-hidden /> Base del cliente</>}>
          {leyendo ? <CargaDeBloque label="Leyendo la base del cliente" /> : null}
          {lectura.fase === "error" ? <p className="rec-terr-error" role="alert">{lectura.causa}</p> : null}
          {lectura.fase === "lista" ? (
            <div
              className={`rec-tel-soltar${encima ? " is-encima" : ""}`}
              onDragOver={(e) => { e.preventDefault(); if (puede) setEncima(true); }}
              onDragLeave={() => setEncima(false)}
              onDrop={soltar}
            >
              <FileSpreadsheet size={28} aria-hidden />
              <b>Excel con los contactos del cliente</b>
              <span>
                {!lectura.estado.disponible && lectura.estado.causa !== SIN_BASE_DEL_CLIENTE ? `${lectura.estado.causa} ` : ""}
                Una fila por persona, con los nombres de columna que traiga. La app propone cuál es el código, el nombre, los teléfonos y los estratos.
              </span>
              <div className="rec-tel-soltar-acciones">{elegir}{descargar}</div>
            </div>
          ) : null}
          {avisos}
        </Panel>
      )}

      {base && base.problemas.length ? <ProblemasDeLectura base={base} /> : null}
      {base ? <FilasLeidas base={base} /> : null}
      {lectura.fase === "lista" ? children?.(Boolean(base)) : null}

      {porConfirmar ? (
        <UsosDeLasColumnas
          key={porConfirmar.excel.hoja}
          excel={porConfirmar.excel}
          config={config}
          corrige={porConfirmar.archivo === null}
          leyendo={porConfirmar.leyendo}
          error={porConfirmar.error}
          onLeer={(usos) => { void confirmar(usos); }}
          onElegirHoja={(hoja) => { void elegirHoja(hoja); }}
          onCancelar={cancelar}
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
            ? `Se quita ${base.archivo || "el Excel"}${config.rondas.length > 1 ? ` de la ronda ${ronda}` : ""} (${base.filas === 1 ? "1 fila" : `${fmt(base.filas)} filas`}). El libro de barrido saldrá de la selección de Cálculo de muestra, si la hay.`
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

/** El archivo, cuántos casos trae y, si se declararon otros a mano, la diferencia con su arreglo. */
function ArchivoLeido({ base, config, guardar, guardando }: { base: Base; config: ConfigTelefonica; guardar?: (cambio: CambioTelefonico) => void; guardando: boolean }) {
  const otras = config.muestra + config.backup > 0 && (config.muestra !== base.muestra || config.backup !== base.respaldo);
  const leida = base.leida_en ? new Date(base.leida_en) : null;
  return (
    <>
      <dl className="rec-tel-kv">
        <dt>Archivo</dt><dd>{base.archivo || "Sin nombre"}</dd>
        {base.hoja ? <><dt>Hoja</dt><dd>{base.hoja}</dd></> : null}
        {leida && !Number.isNaN(leida.getTime()) ? <><dt>Leído</dt><dd>{fechaConAnio(leida)}</dd></> : null}
        <dt>Casos</dt><dd className="is-cifra">{textoDeCasos(base)}</dd>
      </dl>
      {base.avisos.length ? <ul className="rec-tel-avisos-lectura">{base.avisos.map((a) => <li key={a}>{a}</li>)}</ul> : null}
      {base.respaldo > 0 && !config.reemplazo ? (
        <p className="rec-terr-nota">La campaña no usa reemplazo: {base.respaldo === 1 ? "el caso de respaldo queda" : `los ${fmt(base.respaldo)} casos de respaldo quedan`} fuera del libro.</p>
      ) : null}
      {otras ? (
        <div className="rec-tel-otras">
          <span>La campaña declara {fmt(config.muestra)} de muestra y {fmt(config.backup)} de respaldo.</span>
          {guardar ? (
            <PulsoButton variant="secondary" size="sm" disabled={guardando} onClick={() => guardar({ muestra: base.muestra, backup: base.respaldo })}>
              Usar las cantidades de la base
            </PulsoButton>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

/** Para qué se usa cada columna, con el nombre que tenía en el Excel cuando es otro. */
function ColumnasLeidas({ base }: { base: Base }) {
  const enExcel = new Map(base.columnas_emparejadas.map((c) => [c.columna, c.del_excel] as const));
  const nombre = (c: string) => enExcel.get(c) ?? c;
  const vistas = base.vista_previa.columnas;
  // Un nombre armado con varias columnas llega unido con " + " (.mtbc_aplicar_usos): cada una se muestra aparte y no es "Sin uso".
  const delNombre = vistas.includes("Nombre") ? nombre("Nombre").split(" + ") : [];
  const telefonos = vistas.filter((c) => /^Teléfono \d+$/.test(c)).map(nombre);
  // Una columna con dos números por celda da dos teléfonos y se nombra una vez.
  return (
    <dl className="rec-tel-kv">
      <dt>Código del caso</dt><dd><Columnas nombres={base.llave ? [nombre(base.llave)] : []} /></dd>
      <dt>Nombre</dt><dd><Columnas nombres={delNombre} /></dd>
      <dt>Teléfonos</dt><dd><Columnas nombres={[...new Set(telefonos)]} /></dd>
      {base.origen_supuesto ? null : <><dt>Muestra o respaldo</dt><dd><Columnas nombres={[nombre("Origen")]} /></dd></>}
      <dt><Termino>Estratos</Termino></dt><dd><Columnas nombres={base.estratos.map(nombre)} /></dd>
      <dt>Sin uso</dt><dd><Columnas nombres={base.otras_columnas.filter((c) => !delNombre.includes(c))} /></dd>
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
    // El nombre de la persona es más largo que su encabezado.
    ancho: c === "Nombre" ? 190 : Math.min(240, Math.max(120, c.length * 9 + 32)),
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

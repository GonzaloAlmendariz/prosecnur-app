/**
 * Publicación > Publicados, enlaces públicos (contrato de publicación en Cloudflare, 3.7): cada enlace con copiar y
 * abrir, la fecha de publicación, "En línea desde", su aviso (desactualizado, ya no está en la cuenta o de otro
 * proyecto) y las acciones "Reemplazar" y "Retirar". "Retirar" es discreto en la fila y pide confirmación, en rojo, con la dirección que
 * se borra.
 *
 * La lista sale de `GET /enlaces`: la cuenta unida con el registro del proyecto. Sin credencial la lista es solo
 * del proyecto y lo dice; si la cuenta no respondió, lo dice con la causa y se puede volver a pedir. Reemplazar
 * y retirar necesitan la cuenta: sin ella se ven apagados con su causa.
 */

import { useState } from "react";

import { Alert } from "../../../../components/Alert";
import { Dialog } from "../../../../components/Dialog";
import { EstadoChip } from "../../../../components/EstadoChip";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoTable, type PulsoTableColumna } from "../../../../components/PulsoTable";
import { EmptyState, ErrorBlock, LoadingBlock } from "../../../../components/States";
import type { EnlacePublicado } from "../../../../api/publicacionCloudflare";
import { Globe2, KeyRound, RefreshCw, Trash2, UploadCloud } from "../../../../vendor/lucide-react";
import { AccionesDeEnlace } from "./AccionesDeEnlace";
import { avisoDeLaFila, direccionVisible, enLineaDesde, textoDeRetiro } from "./modeloEnlace";
import { fechaDePublicacion } from "./fechaDePublicacion";
import { usePublicacionStore } from "./usePublicacionStore";

const SIN_CUENTA = "Falta conectar Cloudflare en Ajustes";

/** Confirmación de "Retirar": la dirección que se borra y la causa si Cloudflare no la borró. */
function ConfirmarRetiro({ enlace, onCerrar }: { enlace: EnlacePublicado | null; onCerrar: () => void }) {
  const [retirando, setRetirando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cerrar = () => { if (!retirando) { setError(null); onCerrar(); } };
  const retirar = async () => {
    if (!enlace) return;
    setRetirando(true);
    setError(null);
    const r = await usePublicacionStore.getState().retirarEnlace(enlace.nombre);
    setRetirando(false);
    if (r.ok) onCerrar();
    else setError(r.causa);
  };
  return (
    <Dialog
      open={enlace !== null}
      onOpenChange={(a) => { if (!a) cerrar(); }}
      size="sm"
      tono="peligro"
      title="Retirar el enlace"
      closeLabel="Cerrar la confirmación"
      dismissible={!retirando}
      footer={(
        <>
          <PulsoButton variant="secondary" size="sm" onClick={cerrar} disabled={retirando}>Cancelar</PulsoButton>
          <PulsoButton variant="danger" confirm size="sm" onClick={() => void retirar()} disabled={retirando}>
            <Trash2 size={14} aria-hidden="true" />
            Retirar
          </PulsoButton>
        </>
      )}
    >
      {enlace ? <p className="tablero-publicacion-confirmacion">{textoDeRetiro(enlace.url, enlace.nombre)}</p> : null}
      {error ? <p className="tablero-publicacion-causa" role="alert">{error}</p> : null}
    </Dialog>
  );
}

export function TablaDeEnlaces({ onAbrirConexiones }: { onAbrirConexiones: () => void }) {
  const carga = usePublicacionStore((s) => s.cargaDeEnlaces);
  const lista = usePublicacionStore((s) => s.enlaces);
  const error = usePublicacionStore((s) => s.errorDeEnlaces);
  const [porRetirar, setPorRetirar] = useState<EnlacePublicado | null>(null);
  const recargar = () => void usePublicacionStore.getState().cargarEnlaces();

  if (!lista && carga === "error") {
    return (
      <ErrorBlock
        label="No se pudieron leer los enlaces"
        causa={error ?? "El motor no respondió."}
        acciones={<PulsoButton variant="secondary" size="sm" onClick={recargar}>Reintentar</PulsoButton>}
      />
    );
  }
  if (!lista) return <LoadingBlock label="Leyendo los enlaces" variant="inline" />;

  const sinCredencial = lista.avisos.some((a) => a.codigo === "sin_credencial");
  const noDisponible = lista.avisos.find((a) => a.codigo === "cuenta_no_disponible") ?? null;
  const conCuenta = lista.cuenta !== null;
  const causaSinCuenta = sinCredencial ? SIN_CUENTA : "No se pudo consultar la cuenta de Cloudflare";

  const columnas: PulsoTableColumna<EnlacePublicado>[] = [
    {
      id: "enlace",
      encabezado: "Enlace",
      ancho: 360,
      celda: (e) => {
        const aviso = avisoDeLaFila(e);
        return (
          <span className="tablero-publicacion-enlace-fila">
            <span className="tablero-publicacion-enlace-dir">
              <strong>{e.url ? direccionVisible(e.url) : e.nombre}</strong>
              {e.url ? <AccionesDeEnlace url={e.url} compacta /> : null}
            </span>
            {aviso ? <EstadoChip label={aviso} tone={e.enLaCuenta === false ? "danger" : e.desactualizado && e.enEsteProyecto ? "warn" : "neutral"} /> : null}
          </span>
        );
      },
      valor: (e) => e.nombre,
    },
    { id: "publicado", encabezado: "Publicado", ancho: 170, celda: (e) => (e.publicadoEn ? fechaDePublicacion(e.publicadoEn) : ""), valor: (e) => e.publicadoEn ?? "" },
    { id: "desde", encabezado: "En línea desde", ancho: 140, celda: (e) => (e.enLaCuenta === false ? "" : enLineaDesde(e.publicadoEn)), valor: (e) => e.publicadoEn ?? "" },
    {
      id: "acciones",
      encabezado: "Acciones",
      ancho: 232,
      celda: (e) => (
        <span className="tablero-publicacion-enlace-acciones">
          {e.enEsteProyecto ? (
            <PulsoButton
              variant="secondary"
              size="sm"
              disabled={!conCuenta}
              ayuda={conCuenta ? undefined : causaSinCuenta}
              onClick={() => void usePublicacionStore.getState().reemplazarEnlace(e.nombre)}
            >
              <UploadCloud size={14} aria-hidden="true" />
              Reemplazar
            </PulsoButton>
          ) : null}
          <PulsoButton
            variant="secondary"
            size="sm"
            className="tablero-publicacion-retirar"
            disabled={!conCuenta}
            ayuda={conCuenta ? undefined : causaSinCuenta}
            onClick={() => setPorRetirar(e)}
          >
            <Trash2 size={14} aria-hidden="true" />
            Retirar
          </PulsoButton>
        </span>
      ),
    },
  ];

  return (
    <div className="tablero-publicacion-enlaces">
      {/* Sin cuenta y sin enlaces, el vacío dice la causa y lleva la acción: una sola superficie (auditoría estética D10). */}
      {sinCredencial && lista.enlaces.length ? (
        <Alert
          kind="warn"
          acciones={(
            <PulsoButton variant="secondary" size="sm" onClick={onAbrirConexiones}>
              <KeyRound size={14} aria-hidden="true" />
              Abrir Cuentas conectadas
            </PulsoButton>
          )}
        >
          Falta conectar Cloudflare en Ajustes, Cuentas conectadas: la lista sale del registro del proyecto y no se puede reemplazar ni retirar.
        </Alert>
      ) : null}
      {noDisponible ? (
        <Alert
          kind="warn"
          acciones={(
            <PulsoButton variant="secondary" size="sm" onClick={recargar}>
              <RefreshCw size={14} aria-hidden="true" />
              Reintentar
            </PulsoButton>
          )}
        >
          {`No se pudo consultar la cuenta de Cloudflare: ${noDisponible.mensaje ?? "no respondió"}. La lista sale del registro del proyecto.`}
        </Alert>
      ) : null}
      {lista.enlaces.length ? (
        <PulsoTable columnas={columnas} filas={lista.enlaces} idDeFila={(e) => e.nombre} ariaLabel="Enlaces públicos del tablero" altoMaximo={100000} />
      ) : (
        <EmptyState
          icon={<Globe2 size={22} aria-hidden="true" />}
          title="Ningún enlace público"
          hint={
            sinCredencial
              ? "Para publicar un enlace falta conectar Cloudflare en Ajustes, Cuentas conectadas."
              : conCuenta
                ? "Se crea al publicar con el destino Enlace público."
                : "Este proyecto no registra enlaces publicados."
          }
          cta={sinCredencial ? (
            <PulsoButton variant="secondary" size="sm" onClick={onAbrirConexiones}>
              <KeyRound size={14} aria-hidden="true" />
              Abrir Cuentas conectadas
            </PulsoButton>
          ) : undefined}
          variant="en-superficie"
        />
      )}
      <ConfirmarRetiro enlace={porRetirar} onCerrar={() => setPorRetirar(null)} />
    </div>
  );
}

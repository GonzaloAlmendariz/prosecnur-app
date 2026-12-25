// Material de campo › Importar de otro estudio (ADR 0167).
//
// Lo que el equipo ya escribió en un estudio anterior (guion, Status, códigos, fichas, correos) se copia a este. Dos
// pasos en el mismo diálogo: de qué estudio, y qué elementos con su campaña de destino. El otro `.pulso` solo se lee.
// `?panel=traer-de-otro-estudio`, con `&foco=<pieza>` cuando se abre desde la pestaña de esa pieza.
//
// Contrato de Superficie: C1 `material-campo/importar-de-otro-estudio` (intrinsic); C2 alto fijo del diálogo; C3 lectura,
// vacío y error dentro del cuerpo; C4 desplaza el cuerpo del diálogo.

import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { apiCopiarPiezas, apiDeshacerCopia, apiOfertaDeEstudio, type OfertaDeEstudio, type ResultadoDeCopia } from "../../../api/materialTraer";
import { mensajeDeError } from "../../../components/errorPresentation";
import { avisarConDeshacer } from "../../../components/avisoConDeshacer";
import { Dialog } from "../../../components/Dialog";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { toast } from "../../../components/toasterStore";
import { conNivel } from "../../../lib/navegacion/direccion";
import { usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { AlertTriangle, FolderOpen, Loader2 } from "../../../vendor/lucide-react";
import { PANEL_TRAER_DE_OTRO_ESTUDIO } from "../campanas/panelesCampanas";
import { ElegirEstudio } from "./ElegirEstudio";
import { ElementosDelEstudio } from "./ElementosDelEstudio";
import { avisoDeLaCopia, choque, eleccionInicial, rotuloDeCopiar, type Eleccion } from "./modeloTraer";
import "./traer.css";

type Props = {
  /** Hay más de una campaña telefónica: también se copia de una a otra. */
  entreCampanas: boolean;
  /** Lo copiado o lo deshecho cambió el estudio: relee el registro y la campaña abierta. */
  onCambio: (resultado: ResultadoDeCopia | null) => void | Promise<unknown>;
};

const causaDe = (e: unknown, porDefecto: string) => (mensajeDeError(e, porDefecto));

export function TraerDeOtroEstudio({ entreCampanas, onCambio }: Props) {
  const panel = usePanelDireccionable(PANEL_TRAER_DE_OTRO_ESTUDIO);
  const location = useLocation();
  const navigate = useNavigate();
  const pedida = new URLSearchParams(location.search).get("foco");
  const [origen, setOrigen] = useState<{ path: string | null; oferta: OfertaDeEstudio } | null>(null);
  const [eleccion, setEleccion] = useState<Eleccion>({});
  const [ocupado, setOcupado] = useState<"leyendo" | "copiando" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (panel.abierto) return;
    setOrigen(null);
    setEleccion({});
    setError("");
  }, [panel.abierto]);

  const cerrar = () => {
    const search = conNivel(conNivel(location.search, "panel", null), "foco", null);
    navigate({ pathname: location.pathname, search }, { replace: true });
  };

  const leer = async (path: string | null) => {
    setOcupado("leyendo");
    setError("");
    try {
      const oferta = await apiOfertaDeEstudio(path);
      setOrigen({ path, oferta });
      setEleccion(eleccionInicial(oferta, pedida));
    } catch (e) {
      setError(causaDe(e, "No se pudo leer ese estudio."));
    } finally {
      setOcupado(null);
    }
  };

  const copiar = async () => {
    if (!origen) return;
    setOcupado("copiando");
    setError("");
    try {
      const r = await apiCopiarPiezas(origen.path, Object.entries(eleccion).map(([id, destino]) => ({ id, destino })));
      await onCambio(r);
      const aviso = avisoDeLaCopia(r);
      cerrar();
      avisarConDeshacer(aviso.mensaje, async () => {
        await apiDeshacerCopia(r.deshacer);
        await onCambio(null);
      });
      if (aviso.revisar) {
        const correo = r.campanas.find((id) => id.startsWith("correo."));
        toast.info("Correos por revisar", {
          detalle: aviso.revisar,
          duracion: 0,
          accion: correo ? { label: "Abrir correo", onSelect: () => navigate(`/material-campo?modo=correo&campana=${encodeURIComponent(correo)}&seccion=preparacion&pestana=editor`) } : undefined,
        });
      }
    } catch (e) {
      setError(causaDe(e, "No se pudo importar. El estudio quedó como estaba."));
    } finally {
      setOcupado(null);
    }
  };

  const elegidas = Object.keys(eleccion).length;
  const impedimento = origen ? choque(origen.oferta, eleccion) : null;
  const vacio = origen !== null && !origen.oferta.piezas.length;

  return (
    <Dialog
      size="md"
      alto="fijo"
      open={panel.abierto}
      onOpenChange={(v) => { if (!v) cerrar(); }}
      dismissible={ocupado !== "copiando"}
      icon={<FolderOpen size={16} aria-hidden="true" />}
      title="Importar de otro estudio"
      subtitle={!origen ? "Se copian textos y diseños. Casos, destinatarios, enlaces y fechas no se copian."
        : origen.oferta.propio ? "Otra campaña de este estudio" : `De "${origen.oferta.estudio}"`}
      footerStatus={ocupado === "copiando" ? <span role="status">Importando</span>
        : error || impedimento ? <span className="rec-traer-error" role="alert"><AlertTriangle size={14} aria-hidden="true" /> {error || impedimento}</span>
        : origen && !vacio && !elegidas ? <span>Ningún elemento elegido</span> : null}
      footer={(
        <>
          {origen ? <PulsoButton variant="ghost" size="sm" onClick={() => { setOrigen(null); setError(""); }} disabled={ocupado !== null}>Elegir otro estudio</PulsoButton> : null}
          <PulsoButton variant="secondary" size="sm" onClick={cerrar} disabled={ocupado === "copiando"}>Cancelar</PulsoButton>
          {origen && !vacio ? (
            <PulsoButton variant="primary" size="sm" onClick={() => { void copiar(); }} disabled={ocupado !== null || !elegidas || impedimento !== null}>
              {ocupado === "copiando" ? <Loader2 size={14} className="pulso-spin" aria-hidden="true" /> : null} {rotuloDeCopiar(elegidas)}
            </PulsoButton>
          ) : null}
        </>
      )}
    >
      <div
        className="rec-traer"
        {...panel.props}
        data-audit-ready={ocupado === "leyendo" ? "cargando" : "true"}
        aria-busy={ocupado !== null || undefined}
        data-qa-geometry-group="material-campo/importar-de-otro-estudio"
        data-qa-geometry-contract="intrinsic"
      >
        {!origen ? (
          <ElegirEstudio ocupado={ocupado !== null} entreCampanas={entreCampanas} onElegir={(path) => { void leer(path); }} />
        ) : vacio ? (
          <EstadoVacio
            tamano="normal"
            icono={<FolderOpen size={18} />}
            titulo={origen.oferta.propio ? "Las otras campañas no tienen textos propios" : "Ese estudio no tiene textos ni diseños propios"}
            descripcion="Usa los que trae la aplicación, que este estudio ya tiene."
          />
        ) : (
          <ElementosDelEstudio oferta={origen.oferta} eleccion={eleccion} ocupado={ocupado !== null} onCambiar={setEleccion} />
        )}
      </div>
    </Dialog>
  );
}

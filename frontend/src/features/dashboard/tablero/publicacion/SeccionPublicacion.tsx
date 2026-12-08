/**
 * Sección Publicación del tablero (plan de construcción, etapa E8): pestañas Paquete y Publicados, reales (tablist y
 * tabpanel) y en la dirección (`pestana=`), como las de Datos. Pide el resumen previo al abrirse y otra vez cuando
 * cambia la revisión guardada del tablero.
 *
 * El estado de la conexión con Cloudflare se pide al abrir la sección, al abrir la revisión y cuando la tarjeta de
 * Conexiones avisa que cambió (`EVENTO_CONEXION_CLOUDFLARE`); la lista de enlaces, al entrar a Publicados.
 */

import { useCallback, useEffect, useMemo } from "react";

import { GlidingTabList } from "../../../../components/GlidingTabList";
import { PulsoButton } from "../../../../components/PulsoButton";
import { ErrorBlock } from "../../../../components/States";
import { TABLERO_PESTANAS_PUBLICACION, type TableroPublicacionPestanaId } from "../../../../lib/navegacion/catalogos/dashboard";
import { rotuloCorto } from "../modelo/rotulos";
import type { FuenteDelTablero, Tablero } from "../modelo/tipos";
import { laminasConAvisos } from "./AvisosDeRecorridos";
import { DialogoPublicar } from "./DialogoPublicar";
import { EsqueletoDelPaquete } from "./EsqueletoDelPaquete";
import { PestanaPaquete } from "./PestanaPaquete";
import { PestanaPublicados } from "./PestanaPublicados";
import { useArmadoDelPaquete } from "./useArmadoDelPaquete";
import { useAbrirConfiguracion } from "../../../home/useAbrirConfiguracion";
import { EVENTO_CONEXION_CLOUDFLARE } from "../../../home/eventoConexionCloudflare";
import { usePublicacionStore } from "./usePublicacionStore";
import "../datos/datos.css";
import "./publicacion.css";
import { capasPredeterminadas, rotuloPropioDelFiltro } from "../modelo/bases";
import { bloquesSinTerminar, conBloquesSinCalcular } from "../modelo/bloquesSinTerminar";
import { useBloquesSinCalcular } from "./useBloquesSinCalcular";
import { tituloDelBloque } from "../bloques/BloqueMarco";

export type PestanaPublicacion = TableroPublicacionPestanaId;

export function pestanaPublicacion(pedida: string | null | undefined): PestanaPublicacion {
  return TABLERO_PESTANAS_PUBLICACION.find((p) => p.id === pedida)?.id ?? "paquete";
}

const ID_PANEL = "tablero-publicacion-panel";

export type SeccionPublicacionProps = {
  tablero: Tablero;
  /** Revisión guardada: el resumen se vuelve a pedir cuando cambia. */
  revision: number;
  fuente: FuenteDelTablero | null;
  pestana: PestanaPublicacion;
  onPestana: (id: PestanaPublicacion) => void;
  onIrA: (seccion: "recorridos" | "datos" | "diseno") => void;
};

export function SeccionPublicacion({ tablero, revision, fuente, pestana, onPestana, onIrA }: SeccionPublicacionProps) {
  const carga = usePublicacionStore((s) => s.cargaDelResumen);
  const resumen = usePublicacionStore((s) => s.resumen);
  const error = usePublicacionStore((s) => s.errorDelResumen);
  const publicados = usePublicacionStore((s) => s.publicados);
  const enlaces = usePublicacionStore((s) => s.enlaces);
  const dialogo = usePublicacionStore((s) => s.dialogo);
  const { publicar, publicarEnlace, generacion } = useArmadoDelPaquete(tablero.identidad.titulo.trim());
  const abrirConfiguracion = useAbrirConfiguracion();
  const abrirConexiones = useCallback(() => abrirConfiguracion("cloudflare"), [abrirConfiguracion]);

  useEffect(() => {
    void usePublicacionStore.getState().cargarConexion();
    const alCambiar = () => {
      const s = usePublicacionStore.getState();
      void s.cargarConexion();
      if (s.cargaDeEnlaces !== "inicial") void s.cargarEnlaces();
    };
    window.addEventListener(EVENTO_CONEXION_CLOUDFLARE, alCambiar);
    return () => window.removeEventListener(EVENTO_CONEXION_CLOUDFLARE, alCambiar);
  }, []);

  useEffect(() => {
    if (dialogo !== "revision") return;
    const s = usePublicacionStore.getState();
    void s.cargarConexion();
    void s.cargarNombreActual();
  }, [dialogo]);

  useEffect(() => {
    if (pestana === "publicados") void usePublicacionStore.getState().cargarEnlaces();
  }, [pestana]);

  useEffect(() => {
    if (usePublicacionStore.getState().dialogo !== "armando") void usePublicacionStore.getState().cargarResumen();
  }, [revision]);

  useEffect(() => {
    const alCambiar = () => usePublicacionStore.getState().reiniciar();
    window.addEventListener("pulso:session-changed", alCambiar);
    return () => window.removeEventListener("pulso:session-changed", alCambiar);
  }, []);

  const rotulo = useCallback(
    (v: string) => {
      const enunciado = fuente?.variables.find((x) => x.variable === v)?.etiqueta;
      return rotuloPropioDelFiltro(tablero, v) ?? capasPredeterminadas(tablero).rotulos[v] ?? (enunciado ? rotuloCorto(enunciado) : v);
    },
    [tablero, fuente],
  );
  const laminas = useMemo(() => (resumen ? laminasConAvisos(resumen.recorridos.cuerpo, tablero, rotulo) : []), [resumen, tablero, rotulo]);

  // Los bloques que el lector vería sin sus cifras, por estar a medio armar o porque el motor no los puede calcular.
  const sinCalcular = useBloquesSinCalcular(revision);
  const sinTerminar = useMemo(() => {
    const rotulos = capasPredeterminadas(tablero).rotulos;
    const titulo = (b: Parameters<typeof tituloDelBloque>[0]) => tituloDelBloque(b, rotulos);
    return conBloquesSinCalcular(bloquesSinTerminar(tablero, titulo), tablero, sinCalcular, titulo);
  }, [tablero, sinCalcular]);

  let cuerpo;
  if (pestana === "publicados") cuerpo = <PestanaPublicados publicados={publicados} onIrAPaquete={() => onPestana("paquete")} onAbrirConexiones={abrirConexiones} />;
  else if (carga === "error" && !resumen) {
    cuerpo = (
      <ErrorBlock
        label="No se pudo leer lo que tendría el tablero publicado"
        causa={error ?? "El motor no respondió."}
        acciones={<PulsoButton variant="secondary" size="sm" onClick={() => void usePublicacionStore.getState().cargarResumen()}>Reintentar</PulsoButton>}
      />
    );
  } else if (!resumen) cuerpo = <EsqueletoDelPaquete />;
  else {
    cuerpo = (
      <PestanaPaquete
        tablero={tablero}
        fuente={fuente}
        resumen={resumen}
        rotulo={rotulo}
        laminas={laminas}
        onIrA={onIrA}
        sinTerminar={sinTerminar}
        onAbrirConexiones={abrirConexiones}
      />
    );
  }

  return (
    <div className="tablero-datos tablero-publicacion">
      <div className="tablero-paginas tablero-datos-pestanas">
        <GlidingTabList className="tablero-pestanas" role="tablist" aria-label="Publicación del tablero" activeKey={pestana} onRovingKeyChange={(k) => onPestana(pestanaPublicacion(k))}>
          {TABLERO_PESTANAS_PUBLICACION.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              id={`tablero-publicacion-${p.id}`}
              data-gliding-key={p.id}
              aria-selected={p.id === pestana}
              aria-controls={ID_PANEL}
              tabIndex={p.id === pestana ? 0 : -1}
              className={`tablero-pestana${p.id === pestana ? " is-activa" : ""}`}
              onClick={() => onPestana(p.id)}
            >
              {p.label}
              {p.id === "publicados" ? <span className="tablero-pestana-cuenta">{publicados.length + (enlaces?.enlaces.filter((e) => e.enEsteProyecto).length ?? 0)}</span> : null}
            </button>
          ))}
        </GlidingTabList>
      </div>
      <div id={ID_PANEL} role="tabpanel" aria-labelledby={`tablero-publicacion-${pestana}`} className="tablero-datos-cuerpo">
        {cuerpo}
      </div>
      <DialogoPublicar
        generacion={generacion}
        onPublicar={(formato) => void publicar(formato)}
        onPublicarEnlace={(nombre, reemplazar) => void publicarEnlace(nombre, reemplazar)}
        onAbrirConexiones={abrirConexiones}
        laminas={laminas}
        onIrARecorridos={() => onIrA("recorridos")}
        sinTerminar={sinTerminar}
      />
    </div>
  );
}

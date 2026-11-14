/**
 * Pestaña "Histórico" (sección Datos): los estudios anteriores del proyecto y
 * qué rendimiento hereda de ellos el cálculo (ADR 0146).
 *
 * G42/G44: esta pestaña lee lo que dejó el campo de estudios ya aplicados. La
 * base del estudio de referencia se sigue pudiendo subir en Fuentes; los
 * demás estudios se agregan con el asistente "Agregar estudio anterior", que
 * sube el mismo libro agregado por curso-horario (D-6 a).
 *
 * Arriba la lista de estudios y el modo de la tasa; al medio el rendimiento
 * por facultad que publica el motor; abajo la lectura completa del estudio
 * elegido en el selector "Estudio". Nada de esto cambia lo ya sorteado: el
 * cambio rige desde la próxima construcción del marco (ADR 0066).
 */
import { useState } from "react";
import type {
  CalcMuestraAulasState,
  CalcMuestraReferenciaAsistencia,
} from "../../../../api/calcMuestra";
import {
  apiCalcMuestraHistoricoEfectividad,
  apiCalcMuestraHistoricoQuitar,
  apiCalcMuestraHistoricoReferencia,
  CalcMuestraHistoricoError,
  type CalcMuestraHistoricoModo,
  type CalcMuestraHistoricoMutacion,
} from "../../../../api/calcMuestraHistorico";
import { History, Plus } from "../../../../vendor/lucide-react";
import { Alert } from "../../../../components/Alert";
import { EmptyState, LoadingBlock } from "../../../../components/States";
import { CargaDeBloque } from "../../../../components/CargaDeBloque";
import { PulsoButton } from "../../../../components/PulsoButton";
import { HistoricoEstudioPanel } from "./HistoricoEstudioPanel";
import { RankingDesempenoCard } from "./RankingDesempenoCard";
import { useHistoricoStore } from "../historico/historicoStore";
import { EstudiosAnterioresPanel } from "../historico/EstudiosAnterioresPanel";
import { RendimientoPorFacultadPanel } from "../historico/RendimientoPorFacultadPanel";
import { AgregarEstudioAsistente } from "../historico/AgregarEstudioAsistente";
import { LecturaDelEstudio } from "../historico/LecturaDelEstudio";
import { avisoDelSello, eleccionCon, textoQuitarBloqueado } from "../historico/historicoModel";
import "../historico/historico.css";

type ControlAgregar = { abierto: boolean; abrir: () => void; cerrar: () => void };

type Props = {
  aulasState: CalcMuestraAulasState | null;
  referencia: CalcMuestraReferenciaAsistencia | null;
  /** Lleva al paso previo cuando la pestaña todavía no tiene datos. */
  onNavigate?: (section: string, tab?: string) => void;
  /** Reconstruye el marco con el histórico vigente (aviso de sello desfasado). */
  onReconstruir?: () => void;
  puedeReconstruir?: boolean;
};

/**
 * El asistente es un panel EN LÍNEA de la pestaña, no un superpuesto: su
 * apertura es estado UI efímero del store. Hacerlo direccionable
 * (`?panel=agregar-estudio`) pide declararlo en `PANELES_POR_MODULO`
 * (lib/navegacion), fuera del alcance de este cambio.
 */
export function DefHistoricoTab(props: Props) {
  const abierto = useHistoricoStore((s) => s.agregarAbierto);
  const setAbierto = useHistoricoStore((s) => s.setAgregarAbierto);
  return (
    <Contenido
      {...props}
      agregar={{ abierto, abrir: () => setAbierto(true), cerrar: () => setAbierto(false) }}
    />
  );
}

function Contenido({
  aulasState,
  referencia,
  onNavigate,
  onReconstruir,
  puedeReconstruir = false,
  agregar,
}: Props & { agregar: ControlAgregar }) {
  const historico = useHistoricoStore((s) => s.historico);
  const consultado = useHistoricoStore((s) => s.consultado);
  const errorLectura = useHistoricoStore((s) => s.error);
  const ocupado = useHistoricoStore((s) => s.ocupado);
  const setOcupado = useHistoricoStore((s) => s.setOcupado);
  const aplicarMutacion = useHistoricoStore((s) => s.aplicarMutacion);
  const lecturaId = useHistoricoStore((s) => s.lecturaId);
  const setLecturaId = useHistoricoStore((s) => s.setLecturaId);
  const [avisoQuitar, setAvisoQuitar] = useState<{ estudioId: string; texto: string } | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  const marcoConstruido = Boolean(aulasState?.frame);
  const avisoSello = avisoDelSello(historico?.sello);
  const hayEstudios = (historico?.estudios.length ?? 0) > 0;
  const vacio = !hayEstudios && !referencia;

  async function mutar(accion: string, fn: () => Promise<CalcMuestraHistoricoMutacion>, estudioId?: string) {
    setErrorAccion(null);
    setAvisoQuitar(null);
    setOcupado(accion);
    try {
      aplicarMutacion(await fn());
    } catch (e) {
      if (e instanceof CalcMuestraHistoricoError && e.code === "E_CALC_MUESTRA_HISTORICO_REFERENCIA_EN_USO" && estudioId) {
        setAvisoQuitar({ estudioId, texto: textoQuitarBloqueado(e.details, historico) });
      } else {
        setErrorAccion(
          e instanceof CalcMuestraHistoricoError ? e.mensajeMotor : e instanceof Error ? e.message : "No se pudo guardar el cambio.",
        );
      }
    } finally {
      setOcupado(null);
    }
  }

  const asistente = agregar.abierto ? (
    <AgregarEstudioAsistente
      ocupado={Boolean(ocupado)}
      setOcupado={setOcupado}
      onCerrar={agregar.cerrar}
      onAgregado={(m) => {
        aplicarMutacion(m);
        agregar.cerrar();
      }}
    />
  ) : null;

  const readiness = vacio ? "vacio:sin-referencia-historica" : hayEstudios || consultado ? "true" : "false";

  return (
    <section
      className="cmv2-definition-stack cmv2-histv"
      data-audit-ready={readiness}
      data-qa-geometry-group="calc-muestra/definicion-historico"
      data-qa-geometry-contract="intrinsic"
      aria-label="Estudios anteriores"
    >
      {avisoSello && hayEstudios ? (
        <Alert
          kind={avisoSello.tono}
          acciones={avisoSello.reconstruir && onReconstruir ? (
            <PulsoButton variant="secondary" size="sm" disabled={!puedeReconstruir} onClick={onReconstruir}>
              Reconstruir el marco
            </PulsoButton>
          ) : undefined}
        >
          {avisoSello.texto}
        </Alert>
      ) : null}
      {errorAccion ? <Alert kind="error">{errorAccion}</Alert> : null}

      {vacio ? (
        <>
          {/* C3: sin estudio anterior la pestaña dice dónde se carga y ofrece el asistente. */}
          <EmptyState
            icon={<History size={22} aria-hidden="true" />}
            title="Todavía no hay un estudio anterior cargado"
            hint={marcoConstruido
              ? "Sube la base del estudio anterior en Fuentes y aquí verás cuánto rindió cada facultad y cada curso-horario."
              : "Puedes declararla ahora o más tarde: se sube en Fuentes, el marco se construye sin ella y al cargarla se calibra sobre el marco vigente."}
            cta={
              <span className="cmv2-histv-vacio-acciones">
                {onNavigate ? (
                  <button type="button" className="pulso-empty-cta" onClick={() => onNavigate("definicion", "def-bases")}>
                    Ir a Fuentes
                  </button>
                ) : null}
                <PulsoButton variant="secondary" size="sm" onClick={agregar.abrir} aria-expanded={agregar.abierto}>
                  <Plus size={14} aria-hidden="true" />
                  Agregar estudio anterior
                </PulsoButton>
              </span>
            }
          />
          {asistente}
        </>
      ) : historico && hayEstudios ? (
        <>
          <EstudiosAnterioresPanel
            historico={historico}
            ocupado={Boolean(ocupado)}
            avisoQuitar={avisoQuitar}
            lecturaId={lecturaId ?? historico.referencia_id}
            onVerLectura={setLecturaId}
            onUsarReferencia={(id) => void mutar("Marcando la referencia", () => apiCalcMuestraHistoricoReferencia(id))}
            onQuitar={(id) => void mutar("Quitando el estudio", () => apiCalcMuestraHistoricoQuitar(id), id)}
            onModo={(modo: CalcMuestraHistoricoModo) =>
              void mutar("Cambiando el rendimiento", () =>
                apiCalcMuestraHistoricoEfectividad(
                  modo,
                  modo === "por_facultad"
                    ? historico.eleccion_por_facultad.map((e) => ({ facultad_clave: e.facultad_clave, estudio_id: e.estudio_id }))
                    : [],
                ),
              )
            }
            onAgregar={agregar.abierto ? agregar.cerrar : agregar.abrir}
            agregarAbierto={agregar.abierto}
          />
          <div
            className="cmv2-histv-par"
            data-con-asistente={agregar.abierto || undefined}
            data-qa-geometry-group="calc-muestra/historico-par"
            data-qa-geometry-contract="intrinsic"
          >
            {asistente}
            <RendimientoPorFacultadPanel
              historico={historico}
              ocupado={Boolean(ocupado)}
              onElegir={(clave, estudioId) =>
                void mutar("Eligiendo el estudio", () =>
                  apiCalcMuestraHistoricoEfectividad("por_facultad", eleccionCon(historico, clave, estudioId)),
                )
              }
            />
          </div>
          <LecturaDelEstudio
            historico={historico}
            referencia={referencia}
            lecturaId={lecturaId}
            onLectura={setLecturaId}
            aulaFrame={aulasState?.frame?.aula_frame ?? null}
          />
        </>
      ) : referencia ? (
        // Sin la lista (todavía no llega o no se pudo leer) queda la lectura
        // del estudio de referencia, que ya viene en el state.
        <>
          {errorLectura ? <Alert kind="error">{errorLectura}</Alert> : !consultado ? <CargaDeBloque label="Leyendo los estudios anteriores" /> : null}
          <HistoricoEstudioPanel referencia={referencia} />
          <RankingDesempenoCard referencia={referencia} aulaFrame={aulasState?.frame?.aula_frame ?? null} />
        </>
      ) : (
        <LoadingBlock label="Leyendo los estudios anteriores" />
      )}
    </section>
  );
}

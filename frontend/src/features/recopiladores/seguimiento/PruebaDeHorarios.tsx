// Seguimiento > Prueba de horarios: seis pasos en el orden en que se hacen, cada
// uno con su estado (hecho, sigue, pendiente) para que quien llega a mitad sepa
// dónde va. 1 públicos y horario de oficina, 2 asignación al azar, 3 etiquetas en Mailchimp,
// 4 plan de recordatorios, 5 borradores por grupo, 6 resultados (campañas por
// recordatorio y una tarjeta por recordatorio, de la medición de envíos). La
// asignación también se puede importar si se hizo fuera de la app.
//
// La app no envía ni programa: crea borradores y la hora se pone en Mailchimp.
// Contrato de Superficie: `.../horarios/pasos` (intrinsic), un paso por fila.

import { useEffect, useState, type ReactNode } from "react";

import {
  apiEtiquetarGrupos,
  apiGuardarHorario,
  apiLeerEnvios,
  apiSortearHorario,
  normalizeEtiquetasDeGrupo,
  type CambioDeHorario,
  type CampanaSeguimiento,
  type EtiquetasDeGrupo,
  type LecturaDeEnvios,
} from "../../../api/mailSeguimiento";
import { EstadoChip } from "../../../components/EstadoChip";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { PulsoButton } from "../../../components/PulsoButton";
import { PulsoField, PulsoFieldRow } from "../../../components/PulsoField";
import { PulsoInput } from "../../../components/PulsoInput";
import { PulsoSwitch } from "../../../components/PulsoSwitch";
import { PulsoTable, type PulsoTableColumna } from "../../../components/PulsoTable";
import { LoadingBlock } from "../../../components/States";
import { formatoConteo } from "../../../lib/formatoNumero";
import { Loader2, Mail, Search, Shuffle, Tags } from "../../../vendor/lucide-react";
import { MailchimpAvance } from "../correos/MailchimpAvance";
import { correoValido, type Remitente } from "../correos/mailchimpPorApiModel";
import { RemitenteDeOtroEstudio } from "../correos/RemitenteDeOtroEstudio";
import { apiGuardarRemitente } from "../../../api/mailchimpRuta";
import { esperarTrabajo } from "../correos/mailchimpTrabajo";
import {
  ROTULO_DE_ESTADO,
  conteoConPct,
  esHora,
  fechaHoraLegible,
  pasosDeLaPrueba,
  resumenDeEtiquetas,
  semillaDeHoy,
  type PasoDeLaPrueba,
  rotulosDeCampanas,
} from "./modeloSeguimiento";
import { IrA } from "./enlacesDeSeguimiento";
import { pasoAbierto, faltaDelPaso, resumenDelPaso } from "./modeloTablero";
import { Confirmar, Resultado, useConexiones } from "./piezas";
import { BarraDeMedicion } from "./BarraDeMedicion";
import { ImportarAsignacion } from "./ImportarAsignacion";
import { MedicionDeHorarios } from "./MedicionDeHorarios";
import { PlanDeRecordatorios } from "./PlanDeRecordatorios";
import { useSeguimientoStore } from "./store";
import { useEstadoDeLaRuta } from "../correos/useEstadoDeLaRuta";
import { cargarMedicion, useMedicionStore } from "./storeMedicion";
import { useOperacion } from "./useOperacion";

const SIN_REMITENTE: Remitente = { from_name: "", reply_to: "" };

export function PruebaDeHorarios() {
  const estado = useSeguimientoStore((s) => s.estado);
  const carga = useSeguimientoStore((s) => s.carga);
  const pedidos = useSeguimientoStore((s) => s.pasosAbiertos);
  const hayResultados = useMedicionStore((s) => Boolean(s.resultados?.recordatorios.length));
  const leidas = useMedicionStore((s) => (s.estado?.resumen.campanas_leidas ?? 0) > 0);
  // Vale siempre el remitente del estudio (el mismo de Envío por Mailchimp, en el .pulso). El último usado en este
  // equipo puede ser de otro cliente: se propone con el nombre de su estudio y no se aplica solo.
  const ruta = useEstadoDeLaRuta(estado?.campanas[0]?.campaign_id ?? null);
  const delEstudio = ruta.estado?.remitente ?? null;
  const [guardado, setGuardado] = useState<Remitente | null>(null);
  const remitente = guardado ?? delEstudio ?? SIN_REMITENTE;
  // La medición se lee al entrar a la pestaña, no al abrir el paso 6: la cabecera la
  // muestra y el paso 6 se abre solo cuando hay datos (si se leyera al abrirlo, nunca se abriría).
  useEffect(() => { cargarMedicion(); }, []);
  if (!estado) return carga === "error" ? null : <LoadingBlock label="Leyendo la prueba de horarios" />;
  const pasos = pasosDeLaPrueba(estado.horario);
  const contenido: Record<PasoDeLaPrueba["id"], ReactNode> = {
    publicos: <PasoPublicos />,
    asignacion: <PasoSorteo />,
    etiquetas: <PasoEtiquetas />,
    plan: <PlanDeRecordatorios remitente={remitente} />,
    borradores: <PasoBorradores remitente={remitente} leido={delEstudio !== null} onGuardado={setGuardado} />,
    resultados: <MedicionDeHorarios />,
  };

  return (
    <>
      <BarraDeMedicion informe={leidas} />
      <ol
        className="rec-seg-pasos"
        aria-label="Pasos de la prueba de horarios"
        data-qa-geometry-group="material-campo/correo/seguimiento/horarios/pasos"
        data-qa-geometry-contract="intrinsic"
      >
        {pasos.map((paso) => {
          const forzado = paso.estado === "sigue" || (paso.id === "resultados" && hayResultados);
          const abierto = pasoAbierto(paso.id, paso.estado, pedidos, hayResultados);
          return (
            <Paso
              key={paso.id}
              paso={paso}
              abierto={abierto}
              forzado={forzado}
              linea={paso.estado === "hecho" ? resumenDelPaso(paso.id, estado) : faltaDelPaso(paso.id, estado)}
              onAlternar={() => useSeguimientoStore.getState().alternarPaso(paso.id, !abierto)}
            >
              {contenido[paso.id]}
            </Paso>
          );
        })}
      </ol>
    </>
  );
}

const TONO_DEL_PASO = { hecho: "success", sigue: "info", pendiente: "neutral" } as const;

/**
 * Un paso en la línea de tiempo. El que sigue va abierto y destacado; uno hecho se
 * pliega a su resumen con "Cambiar"; uno pendiente se ve atenuado con lo que le falta y
 * "Ver". Abrir o cerrar es estado de la vista (store), no dirección.
 */
function Paso({ paso, abierto, forzado, linea, onAlternar, children }: {
  paso: PasoDeLaPrueba;
  abierto: boolean;
  forzado: boolean;
  linea: string;
  onAlternar: () => void;
  children: ReactNode;
}) {
  const id = `rec-seg-paso-${paso.id}`;
  return (
    <li
      className={`rec-seg-paso is-${paso.estado}${abierto ? " is-abierto" : ""}`}
      aria-labelledby={id}
      aria-current={paso.estado === "sigue" ? "step" : undefined}
    >
      <span className="rec-seg-num" aria-hidden>{paso.numero}</span>
      <div className="rec-seg-paso-cuerpo">
        <header className="rec-seg-paso-cabeza">
          <h3 id={id} className="rec-seg-titulo">{paso.titulo}</h3>
          <EstadoChip label={ROTULO_DE_ESTADO[paso.estado]} tone={TONO_DEL_PASO[paso.estado]} />
          {forzado ? null : (
            <PulsoButton
              variant="ghost"
              size="sm"
              className="rec-seg-paso-alternar"
              aria-expanded={abierto}
              aria-controls={`${id}-contenido`}
              onClick={onAlternar}
            >
              {abierto ? "Cerrar" : paso.estado === "hecho" ? "Cambiar" : "Ver"}
            </PulsoButton>
          )}
        </header>
        {abierto ? (
          <div id={`${id}-contenido`} className="rec-seg-paso-contenido">{children}</div>
        ) : (
          <p className="rec-seg-paso-linea">{linea}</p>
        )}
      </div>
    </li>
  );
}

/** Guarda un cambio del horario y adopta el estado que devuelve. */
function useGuardarHorario() {
  const op = useOperacion<void>();
  const guardar = (cambio: CambioDeHorario) => op.correr(async () => {
    useSeguimientoStore.getState().aplicar(await apiGuardarHorario(cambio));
  }, "No se pudo guardar.");
  return { ...op, guardar };
}

// ---- 1. Públicos y horario de oficina ----------------------------------------------------

function PasoPublicos() {
  const estado = useSeguimientoStore((s) => s.estado);
  const op = useGuardarHorario();
  const [horas, setHoras] = useState<{ desde: string; hasta: string } | null>(null);
  const h = estado?.horario;
  const sorteado = Boolean(h?.sorteado_en);
  const rotulos = rotulosDeCampanas(estado?.campanas ?? []);

  const columnas = ((): PulsoTableColumna<CampanaSeguimiento>[] => {
    if (!h) return [];
    const alternar = (lista: readonly string[], id: string, on: boolean) => (on ? [...new Set([...lista, id])] : lista.filter((x) => x !== id));
    return [
      { id: "publico", encabezado: "Campaña", ancho: 240, celda: (c) => rotulos[c.campaign_id], valor: (c) => rotulos[c.campaign_id] },
      {
        id: "prueba", encabezado: "En la prueba", ancho: 130,
        celda: (c) => (
          <PulsoSwitch
            size="sm"
            ariaLabel={`${rotulos[c.campaign_id]} en la prueba`}
            checked={h.campanas.includes(c.campaign_id)}
            disabled={op.corriendo || sorteado}
            title={sorteado ? "Los grupos ya se asignaron: para cambiar los públicos hay que volver a asignarlos." : undefined}
            onCheckedChange={(v) => { void op.guardar({ campanas: alternar(h.campanas, c.campaign_id, v) }); }}
          />
        ),
      },
      {
        id: "oficina", encabezado: "Horario de oficina", ancho: 160,
        celda: (c) => (
          <PulsoSwitch
            size="sm"
            ariaLabel={`${rotulos[c.campaign_id]} con horario de oficina`}
            checked={h.oficina.includes(c.campaign_id)}
            disabled={op.corriendo || !h.campanas.includes(c.campaign_id)}
            onCheckedChange={(v) => { void op.guardar({ oficina: alternar(h.oficina, c.campaign_id, v) }); }}
          />
        ),
      },
      {
        id: "enlace", encabezado: "Con enlace", ancho: 130, tipo: "cifra",
        celda: (c) => (c.contactos ? formatoConteo(c.con_enlace) : "Sin contactos"), valor: (c) => c.con_enlace,
      },
    ];
  })();

  if (!estado || !h) return null;
  if (!estado.campanas.length) {
    return (
      <EstadoVacio
        icono={<Mail size={18} />}
        titulo="La prueba no tiene públicos"
        descripcion="Cada público es una campaña de correo en Mailchimp, y el estudio todavía no tiene ninguna."
        accion={<IrA href="/material-campo">Ir a Campañas</IrA>}
      />
    );
  }
  const desde = horas?.desde ?? h.oficina_desde;
  const hasta = horas?.hasta ?? h.oficina_hasta;
  const horasValidas = esHora(desde) && esHora(hasta) && desde < hasta;
  const guardarHoras = () => {
    if (!horasValidas || (desde === h.oficina_desde && hasta === h.oficina_hasta)) { setHoras(null); return; }
    void op.guardar({ oficina_desde: desde, oficina_hasta: hasta }).then(() => setHoras(null));
  };

  return (
    <>
      <PulsoTable
        ariaLabel="Públicos de la prueba"
        columnas={columnas}
        filas={estado.campanas}
        idDeFila={(c) => c.campaign_id}
        vacio="El estudio no tiene campañas de correo en Mailchimp."
      />
      <PulsoFieldRow geometryGroup="material-campo/correo/seguimiento/horarios/oficina" ariaLabel="Horario de oficina" role="group">
        <PulsoField label="Oficina desde" error={horasValidas ? undefined : "La oficina termina después de empezar."}>
          <PulsoInput type="time" value={desde} disabled={op.corriendo} onChange={(e) => setHoras({ desde: e.target.value, hasta })} onBlur={guardarHoras} />
        </PulsoField>
        <PulsoField label="Oficina hasta">
          <PulsoInput type="time" value={hasta} disabled={op.corriendo} onChange={(e) => setHoras({ desde, hasta: e.target.value })} onBlur={guardarHoras} />
        </PulsoField>
      </PulsoFieldRow>
      <p className="rec-seg-nota">Los públicos con horario de oficina solo reciben dentro de ese horario.</p>
      {op.error ? <p className="rec-seg-error" role="alert">{op.error}</p> : null}
    </>
  );
}

// ---- 2. Asignación al azar de los grupos -----------------------------------------------------------------

const SORTEADA = "E_COLLECTION_MAIL_PRUEBA_SORTEADA";

function PasoSorteo() {
  const estado = useSeguimientoStore((s) => s.estado);
  const op = useOperacion<void>();
  const [semilla, setSemilla] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  if (!estado) return null;
  const h = estado.horario;
  const valor = semilla ?? String(h.semilla ?? semillaDeHoy());
  const valida = /^\d+$/.test(valor) && Number(valor) >= 1;
  const sorteado = Boolean(h.sorteado_en);

  const sortear = async (rehacer: boolean) => {
    const ok = await op.correr(async () => {
      await apiSortearHorario({ semilla: Number(valor), rehacer });
      await useSeguimientoStore.getState().cargar({ silencioso: true });
    }, "No se pudieron asignar los grupos.");
    if (ok !== null) { setConfirmar(false); setSemilla(null); }
  };
  const pideConfirmar = confirmar || op.codigo === SORTEADA;
  const rotulos = rotulosDeCampanas(estado.campanas);
  const enPrueba = estado.campanas.filter((c) => h.campanas.includes(c.campaign_id));

  return (
    <>
      <div className="rec-seg-fila">
        <PulsoField label="Semilla" error={valida ? undefined : "Un número entero positivo."}>
          <PulsoInput numeric inputMode="numeric" className="rec-seg-semilla" value={valor} disabled={op.corriendo} onChange={(e) => setSemilla(e.target.value)} />
        </PulsoField>
        <span className="rec-seg-acciones">
          {sorteado ? (
            <PulsoButton variant="secondary" size="sm" disabled={op.corriendo || !valida} onClick={() => setConfirmar(true)}>
              <Shuffle size={14} aria-hidden /> Volver a asignar
            </PulsoButton>
          ) : (
            <PulsoButton variant="primary" size="sm" disabled={op.corriendo || !valida || !h.campanas.length} onClick={() => void sortear(false)}>
              {op.corriendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <Shuffle size={14} aria-hidden />} Asignar los grupos
            </PulsoButton>
          )}
        </span>
      </div>
      {!h.campanas.length ? <p className="rec-seg-nota">Marca primero los públicos de la prueba.</p> : null}
      {pideConfirmar ? (
        <Confirmar
          accion="Sí, volver a asignar"
          ocupado={op.corriendo}
          texto="Cada persona conserva su grupo durante toda la prueba. Volver a asignar cambia los grupos y obliga a poner de nuevo las etiquetas en Mailchimp."
          onCancelar={() => { setConfirmar(false); op.limpiar(); }}
          onConfirmar={() => void sortear(true)}
        />
      ) : null}
      {op.error && op.codigo !== SORTEADA ? <p className="rec-seg-error" role="alert">{op.error}</p> : null}
      {sorteado ? (
        <Resultado
          titulo={`Asignados el ${fechaHoraLegible(h.sorteado_en)} con la semilla ${h.semilla ?? ""}.`}
          lineas={enPrueba.map((c) => ({
            id: c.campaign_id,
            texto: `${rotulos[c.campaign_id]}: grupo A ${conteoConPct(c.grupos.A, c.grupos.A + c.grupos.B)}, grupo B ${conteoConPct(c.grupos.B, c.grupos.A + c.grupos.B)}.`,
          }))}
        />
      ) : null}
      <ImportarAsignacion />
    </>
  );
}

// ---- 3. Etiquetas en Mailchimp -----------------------------------------------------------

function PasoEtiquetas() {
  const estado = useSeguimientoStore((s) => s.estado);
  const conexiones = useConexiones();
  const guardado = useGuardarHorario();
  const op = useOperacion<EtiquetasDeGrupo>();
  const [nombres, setNombres] = useState<{ A: string; B: string } | null>(null);
  if (!estado) return null;
  const h = estado.horario;
  const actual = nombres ?? h.etiquetas;
  const validos = actual.A.trim() && actual.B.trim() && actual.A.trim() !== actual.B.trim();
  const guardarNombres = () => {
    if (!validos || (actual.A === h.etiquetas.A && actual.B === h.etiquetas.B)) { setNombres(null); return; }
    void guardado.guardar({ etiquetas: { A: actual.A.trim(), B: actual.B.trim() } }).then(() => setNombres(null));
  };
  const falta = !h.sorteado_en ? "Asigna primero los grupos." : !estado.config.list_id ? "Falta la audiencia de Mailchimp: se elige en Salida a campo, Envío por Mailchimp, paso Audiencia." : !conexiones.mailchimp ? "Falta conectar Mailchimp." : "";

  const etiquetar = () => op.correr(async (onAvance) => {
    const { job_id } = await apiEtiquetarGrupos();
    const r = normalizeEtiquetasDeGrupo(await esperarTrabajo(job_id, onAvance));
    await useSeguimientoStore.getState().cargar({ silencioso: true });
    return r;
  }, "No se pudieron poner las etiquetas.");

  return (
    <>
      <PulsoFieldRow geometryGroup="material-campo/correo/seguimiento/horarios/etiquetas" ariaLabel="Etiquetas de los grupos" role="group">
        <PulsoField label="Etiqueta del grupo A" error={validos ? undefined : "Las dos etiquetas son distintas y no van vacías."}>
          <PulsoInput value={actual.A} maxLength={60} disabled={guardado.corriendo || op.corriendo} onChange={(e) => setNombres({ ...actual, A: e.target.value })} onBlur={guardarNombres} />
        </PulsoField>
        <PulsoField label="Etiqueta del grupo B">
          <PulsoInput value={actual.B} maxLength={60} disabled={guardado.corriendo || op.corriendo} onChange={(e) => setNombres({ ...actual, B: e.target.value })} onBlur={guardarNombres} />
        </PulsoField>
      </PulsoFieldRow>
      <span className="rec-seg-acciones">
        <PulsoButton
          variant={h.etiquetado_en ? "secondary" : "primary"}
          size="sm"
          disabled={Boolean(falta) || op.corriendo}
          title={falta || undefined}
          onClick={() => void etiquetar()}
        >
          {op.corriendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <Tags size={14} aria-hidden />} Poner las etiquetas en Mailchimp
        </PulsoButton>
      </span>
      {falta ? <p className="rec-seg-nota">{falta}</p> : null}
      {op.corriendo ? <MailchimpAvance avance={op.avance} rotulo="Etiquetando" /> : null}
      {op.error ? <p className="rec-seg-error" role="alert">{op.error}</p> : null}
      {guardado.error ? <p className="rec-seg-error" role="alert">{guardado.error}</p> : null}
      {op.resultado ? (
        <Resultado titulo="Etiquetas puestas en Mailchimp." lineas={resumenDeEtiquetas(op.resultado).map((texto) => ({ texto }))} />
      ) : h.etiquetado_en ? (
        <p className="rec-seg-nota">Puestas el {fechaHoraLegible(h.etiquetado_en)}.</p>
      ) : null}
    </>
  );
}

// ---- 5. Borradores por grupo ---------------------------------------------------------------

function PasoBorradores({ remitente, leido, onGuardado }: { remitente: Remitente; leido: boolean; onGuardado: (r: Remitente) => void }) {
  const estado = useSeguimientoStore((s) => s.estado);
  const op = useOperacion<LecturaDeEnvios>();
  const guardando = useOperacion<void>();
  const [borrador, setBorrador] = useState<Remitente | null>(null);
  const r = borrador ?? remitente;
  const correoMal = r.reply_to.trim() !== "" && !correoValido(r.reply_to);
  // Se guarda en el estudio al salir del campo, como el resto de los pasos.
  const guardar = (valor: Remitente) => {
    const limpio = { from_name: valor.from_name.trim(), reply_to: valor.reply_to.trim() };
    if (limpio.reply_to && !correoValido(limpio.reply_to)) return;
    if (limpio.from_name === remitente.from_name && limpio.reply_to === remitente.reply_to) { setBorrador(null); return; }
    void guardando.correr(async () => {
      const final = await apiGuardarRemitente(limpio);
      onGuardado({ from_name: final.from_name, reply_to: final.reply_to });
      setBorrador(null);
    }, "No se pudo guardar el remitente.");
  };
  if (!estado) return null;
  const conHora = estado.horario.plan.filter((f) => f.programado);
  const creados = conHora.filter((f) => f.mailchimp_id).length;
  const conId = estado.horario.plan.some((f) => f.mailchimp_id);

  const leer = () => op.correr(async () => {
    const r = await apiLeerEnvios();
    await useSeguimientoStore.getState().cargar({ silencioso: true });
    return r;
  }, "No se pudieron leer los envíos.");

  return (
    <>
      {leido && !r.from_name && !r.reply_to ? <RemitenteDeOtroEstudio deshabilitado={guardando.corriendo} onUsar={guardar} /> : null}
      <PulsoFieldRow geometryGroup="material-campo/correo/seguimiento/horarios/remitente" ariaLabel="Remitente de los borradores" role="group">
        <PulsoField label="Remitente">
          <PulsoInput
            value={r.from_name}
            disabled={!leido || guardando.corriendo}
            maxLength={100}
            placeholder="El nombre que ve la persona"
            autoComplete="organization"
            onChange={(e) => setBorrador({ ...r, from_name: e.target.value })}
            onBlur={() => guardar(r)}
          />
        </PulsoField>
        <PulsoField label="Correo de respuesta" error={correoMal ? "Escribe un correo de respuesta válido." : undefined}>
          <PulsoInput
            type="email"
            value={r.reply_to}
            disabled={!leido || guardando.corriendo}
            maxLength={200}
            placeholder="Un correo de un dominio verificado en Mailchimp"
            autoComplete="email"
            onChange={(e) => setBorrador({ ...r, reply_to: e.target.value })}
            onBlur={() => guardar(r)}
          />
        </PulsoField>
      </PulsoFieldRow>
      {guardando.error ? <p className="rec-seg-error" role="alert">{guardando.error}</p> : null}
      <p className="rec-seg-nota">
        {conHora.length
          ? `${formatoConteo(creados)} de ${formatoConteo(conHora.length)} ${conHora.length === 1 ? "borrador creado" : "borradores creados"}. Cada uno se crea desde su celda del plan.`
          : "Los borradores se crean desde cada celda del plan, cuando tiene su hora."}
      </p>
      <span className="rec-seg-acciones">
        <PulsoButton variant="secondary" size="sm" disabled={!conId || op.corriendo} title={conId ? undefined : "Todavía no hay borradores en Mailchimp."} onClick={() => void leer()}>
          {op.corriendo ? <Loader2 size={14} className="pulso-spin" aria-hidden /> : <Search size={14} aria-hidden />} Leer envíos de Mailchimp
        </PulsoButton>
      </span>
      {op.error ? <p className="rec-seg-error" role="alert">{op.error}</p> : null}
      {op.resultado ? (
        <Resultado
          titulo={`${formatoConteo(op.resultado.leidas)} de ${formatoConteo(op.resultado.con_campana)} ${op.resultado.con_campana === 1 ? "borrador ya salió" : "borradores ya salieron"}.`}
          lineas={[]}
        />
      ) : null}
      <p className="rec-mc-nota">La app no envía: revisa, programa y envía en Mailchimp.</p>
    </>
  );
}

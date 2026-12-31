// Informe, Mediciones anteriores (ADR 0171): las preguntas que el estudio compara con otras mediciones y, por pregunta,
// una tabla de públicos y mediciones. Las cifras se escriben, se pegan desde Excel o se leen de otra base; la columna de
// la medición actual la calcula el motor.

import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Alert } from "../../../../components/Alert";
import { CargaDeModulo } from "../../../../components/CargaDeModulo";
import { EstadoVacio } from "../../../../components/EstadoVacio";
import { ListaPartes } from "../../../../components/ListaPartes";
import { Panel } from "../../../../components/Panel";
import { PulsoButton } from "../../../../components/PulsoButton";
import { PulsoSelect } from "../../../../components/PulsoSelect";
import { PulsoSwitch } from "../../../../components/PulsoSwitch";
import { conNivel } from "../../../../lib/navegacion/direccion";
import { usePanelDireccionable } from "../../../../lib/navegacion/paneles";
import { enumerar } from "../../../../lib/enumerar";
import { CalendarDays, ClipboardList, Plus, Presentation, Trash2 } from "../../../../vendor/lucide-react";
import { PANEL_AGREGAR_MEDICION, PANEL_PEGAR_MEDICIONES, PANEL_PREGUNTAS_COMPARADAS } from "../../panelesGraficos";
import { usePlanStore } from "../../store";
import { AgregarMedicionDialog } from "./AgregarMedicionDialog";
import { DetalleMedicionDialog } from "./DetalleMedicionDialog";
import { PegarMedicionesDialog } from "./PegarMedicionesDialog";
import { PreguntasComparadasDialog } from "./PreguntasComparadasDialog";
import { TextosPorMedicion } from "./TextosPorMedicion";
import { TablaMediciones } from "./TablaMediciones";
import { alternarRespuesta, codigosDeCorte, conCorte, conDetalle, laminaDe, respuestasTomadas, sinPregunta, tieneCifras } from "./modeloMediciones";
import { useMediciones } from "./useMediciones";
import "./mediciones.css";

const ID_PREGUNTA = "graficos-mediciones-pregunta";

export function MedicionesAnteriores() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const control = useMediciones();
  const { vista, error, cambiar } = control;
  const [elegida, setElegida] = useState("");
  const [detalle, setDetalle] = useState("");
  const [releer, setReleer] = useState("");
  const agregar = usePanelDireccionable(PANEL_AGREGAR_MEDICION);
  const preguntas = usePanelDireccionable(PANEL_PREGUNTAS_COMPARADAS);
  const pegar = usePanelDireccionable(PANEL_PEGAR_MEDICIONES);

  if (error) {
    return (
      <Alert kind="error">
        No se pudieron leer las mediciones anteriores. {error}{" "}
        <PulsoButton variant="link" size="sm" onClick={control.recargar}>Reintentar</PulsoButton>
      </Alert>
    );
  }
  if (!vista) return <CargaDeModulo label="Leyendo las mediciones anteriores" />;

  const q = vista.preguntas.find((p) => p.id === elegida) ?? vista.preguntas[0];
  const candidata = q ? vista.candidatas.find((c) => c.variable === q.variable) : undefined;
  const nombreDe = (p: { variable: string; rotulo: string }) => p.rotulo || vista.candidatas.find((c) => c.variable === p.variable)?.rotulo || p.variable;
  const respuestasDe = (p: { variable: string; corte: string }) => {
    const c = vista.candidatas.find((x) => x.variable === p.variable);
    const rotulos = codigosDeCorte(p.corte).map((k) => c?.opciones.find((o) => o.codigo === k)?.rotulo ?? k);
    return rotulos.length ? enumerar(rotulos) : "Sin respuestas elegidas";
  };

  const dialogos = (
    <>
      <PreguntasComparadasDialog vista={vista} cambiar={cambiar} onAgregadas={setElegida} />
      <AgregarMedicionDialog vista={vista} control={control} medicion={releer} onCerrar={() => setReleer("")} />
      {q && <PegarMedicionesDialog vista={vista} pregunta={q.id} nombre={nombreDe(q)} cambiar={cambiar} />}
      <DetalleMedicionDialog vista={vista} id={detalle} pregunta={q} nombre={q ? nombreDe(q) : ""} cambiar={cambiar} onCerrar={() => setDetalle("")}
        onReleer={(id) => { setDetalle(""); setReleer(id); agregar.abrir(); }} />
    </>
  );

  if (!q) {
    return (
      <Panel title="Mediciones anteriores" className="pulso-salida-bloque" aria-label="Mediciones anteriores" data-qa-geometry-member>
        <EstadoVacio tamano="normal" icono={<CalendarDays size={20} />} titulo="Sin preguntas para comparar"
          descripcion="Elige las preguntas que también se hicieron en otras mediciones. Después agrega sus resultados."
          accion={<PulsoButton variant="primary" data-pulso-abre-panel={PANEL_PREGUNTAS_COMPARADAS.id} onClick={preguntas.abrir} disabled={!vista.candidatas.length}><Plus size={15} aria-hidden="true" /> Agregar pregunta</PulsoButton>} />
        {dialogos}
      </Panel>
    );
  }

  const codigos = codigosDeCorte(q.corte);
  const tomadas = candidata?.tipo === "varias" ? respuestasTomadas(vista.preguntas, q.variable, q.id) : [];
  const hayAnteriores = vista.anteriores.some((m) => tieneCifras(m, q.id));
  const elegirRespuesta = (codigo: string) => {
    if (!candidata) return;
    // Se calcula sobre lo último pedido: dos respuestas pulsadas seguidas cuentan las dos.
    let n = 0;
    void cambiar((m) => {
      const r = conCorte(m, q.id, alternarRespuesta(candidata, m.preguntas.find((p) => p.id === q.id)?.corte ?? "", codigo));
      n = r.retiradas;
      return r.mediciones;
    }, () => n ? `${n === 1 ? "Se retiró 1 cifra escrita" : `Se retiraron ${n} cifras escritas`}: correspondían a otras respuestas` : undefined);
  };
  const crearLamina = () => {
    if (!candidata) return;
    const plan = usePlanStore.getState();
    plan.insertSlideAt("p_slide_1_grafico", { ...laminaDe(candidata, q.corte, vista.bases_del_estudio.length > 1), titulo: nombreDe(q) }, plan.plan.slides.length);
    navigate({ pathname, search: conNivel(conNivel(search, "foco", null), "pestana", "laminas") });
  };
  const avisos = vista.anteriores.flatMap((m) => {
    const e = m.estados.find((x) => x.pregunta === q.id);
    return e && e.avisos.length && tieneCifras(m, q.id) ? [{ m, e }] : [];
  });

  return (
    <Panel title="Mediciones anteriores" className="pulso-salida-bloque pulso-mediciones" aria-label="Mediciones anteriores" data-qa-geometry-member
      actions={(
        <div className="pulso-mediciones-acciones">
          <PulsoButton variant="secondary" size="sm" data-pulso-abre-panel={PANEL_PREGUNTAS_COMPARADAS.id} onClick={preguntas.abrir}><Plus size={14} aria-hidden="true" /> Agregar pregunta</PulsoButton>
          <PulsoButton variant="primary" size="sm" data-pulso-abre-panel={PANEL_AGREGAR_MEDICION.id} onClick={() => { setReleer(""); agregar.abrir(); }}><Plus size={14} aria-hidden="true" /> Agregar medición</PulsoButton>
        </div>
      )}>
      <div className="pulso-mediciones-rejilla">
        <div className="pulso-mediciones-lista">
          <ListaPartes etiqueta="Preguntas que se comparan" detalleLineas={2} actual={q.id} onElegir={setElegida} idPanel={ID_PREGUNTA} prefijoId="mediciones"
            grupos={[{ id: "preguntas", titulo: "Preguntas", partes: vista.preguntas.map((p) => ({ clave: p.id, rotulo: nombreDe(p), detalle: respuestasDe(p) })) }]} />
        </div>
        <section id={ID_PREGUNTA} className="pulso-mediciones-pregunta" aria-label={nombreDe(q)}>
          <header>
            <h3>{nombreDe(q)}</h3>
            <div className="pulso-mediciones-selector">
              <PulsoSelect size="sm" ariaLabel="Pregunta que se compara" value={q.id} onValueChange={setElegida} options={vista.preguntas.map((p) => ({ value: p.id, label: vista.preguntas.some((x) => x.id !== p.id && x.variable === p.variable) ? `${nombreDe(p)}: ${respuestasDe(p)}` : nombreDe(p) }))} />
            </div>
            <div className="pulso-mediciones-acciones">
              <PulsoButton variant="secondary" size="sm" disabled={!codigos.length} data-pulso-abre-panel={PANEL_PEGAR_MEDICIONES.id} onClick={pegar.abrir}><ClipboardList size={14} aria-hidden="true" /> Pegar desde Excel</PulsoButton>
              <PulsoButton variant="secondary" size="sm" disabled={!hayAnteriores || !codigos.length} title={hayAnteriores ? undefined : "Faltan los resultados de una medición anterior"} onClick={crearLamina}><Presentation size={14} aria-hidden="true" /> Crear lámina</PulsoButton>
              <PulsoButton variant="icon" intent="remove" size="sm" aria-label={`Quitar "${nombreDe(q)}" de la comparación`}
                onClick={() => { void cambiar((m) => sinPregunta(m, q.id), "Pregunta retirada de la comparación"); }}><Trash2 size={14} aria-hidden="true" /></PulsoButton>
            </div>
          </header>
          {!candidata ? (
            <Alert kind="warn">Esta pregunta ya no está en la base actual. Sus cifras anteriores se conservan.</Alert>
          ) : (
            <>
              <div className="pulso-mediciones-respuestas" role="group" aria-label={candidata.tipo === "varias" ? "Respuesta que se compara" : "Respuestas que suman"}>
                <span>{candidata.tipo === "varias" ? "Respuesta que se compara" : "Respuestas que suman"}</span>
                {candidata.opciones.map((o) => (
                  <PulsoSwitch key={o.codigo} variant="chip" label={o.rotulo} checked={codigos.includes(o.codigo)}
                    disabled={tomadas.includes(o.codigo) && !codigos.includes(o.codigo)} title={tomadas.includes(o.codigo) ? "Esta respuesta ya se compara por separado" : undefined} onCheckedChange={() => elegirRespuesta(o.codigo)} />
                ))}
              </div>
              {codigos.length ? (
                <TablaMediciones vista={vista} pregunta={q} cambiar={cambiar} onDetalle={setDetalle} />
              ) : (
                <p className="pulso-salida-nota" role="status">Falta elegir las respuestas que suman el resultado.</p>
              )}
              {codigos.length > 0 && !vista.anteriores.length && (
                <p className="pulso-salida-nota">Todavía no hay mediciones anteriores.</p>
              )}
              {vista.publicos.length === 1 && (
                <p className="pulso-mediciones-un-publico">
                  <span>El estudio va como un solo público.</span>
                  <PulsoButton variant="link" size="sm" className="pulso-mediciones-registrar" onClick={() => navigate({ pathname, search: conNivel(search, "foco", "compara") })}>Separar por grupos</PulsoButton>
                </p>
              )}
              {hayAnteriores && <TextosPorMedicion vista={vista} pregunta={q} actual={candidata} onDetalle={setDetalle} />}
              {avisos.map(({ m, e }) => (
                <div key={m.id} className="pulso-mediciones-aviso" data-estado={e.estado} role="note">
                  <p><strong>{m.rotulo}.</strong> {e.avisos.join(" ")}{e.se_dibuja ? "" : " Su resultado no se dibuja."}</p>
                  <PulsoSwitch size="sm" label="Mostrar en la lámina" checked={e.se_dibuja} onCheckedChange={(mostrar) => { void cambiar((x) => conDetalle(x, m.id, q.id, { mostrar })); }} />
                </div>
              ))}
            </>
          )}
        </section>
      </div>
      {dialogos}
    </Panel>
  );
}

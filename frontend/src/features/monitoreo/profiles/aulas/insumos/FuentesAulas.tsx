import { memo, useState } from "react";
import { BookOpen, Database, FileSpreadsheet, Lock, Upload, Users } from "lucide-react";

import type { MonitoreoAulasDashboard } from "../../../../../api/monitoreo";
import type { ContextoDeInsumos } from "./contextoDeInsumos";
import { fmt } from "../kpisDeAulas";
import { EntregaDeMaterial } from "./EntregaDeMaterial";
import { TablasDeMaterial } from "./TablasDeMaterial";
import { construirFuentes, readinessDeFuentes, type FilaDeFuente } from "./fuentesModelo";
import { EstadoChip } from "../../../../../components/EstadoChip";
import { TarjetaDeConexion } from "../../../fuentes/TarjetaDeConexion";
import { PanelConectarFuente } from "../../../fuentes/PanelConectarFuente";
import { tonoDeEstadoChip } from "../tonoDeEstadoChip";
import "./insumos.css";

const ICONO: Record<string, typeof Database> = {
  plan: FileSpreadsheet,
  libro: BookOpen,
  padron: Users,
};


function mayuscula(texto: string) {
  return texto ? texto[0].toLocaleUpperCase("es") + texto.slice(1) : texto;
}

function Fila({ f }: { f: FilaDeFuente }) {
  return (
    <TarjetaDeConexion
      clave={f.clave}
      icono={ICONO[f.clave] ?? Database}
      papel={mayuscula(f.trae)}
      marcas={f.condicional ? [{ texto: "Condicional" }] : []}
      nombre={f.fuente}
      detalle={f.sub || null}
      estado={{ texto: f.estado.texto, tono: tonoDeEstadoChip(f.estado.tono) }}
      datos={[
        { rotulo: "Volumen", valor: f.volumen || "Sin dato", cifra: Boolean(f.volumen) },
        { rotulo: "Última lectura", valor: f.lectura || "Sin leer" },
      ]}
    />
  );
}

/**
 * Insumos › Fuentes (ficha I1). Izquierda: "Fuentes del estudio" y el recibo de
 * la última lectura del libro. Derecha: el libro del operativo (qué hojas son
 * del equipo y cuáles escribe la app) y cómo se une cada respuesta a su
 * curso-horario. Ningún botón de esta pestaña escribe en un Sheets.
 */
function FuentesAulasImpl({ dashboard, cargando, contexto }: {
  dashboard: MonitoreoAulasDashboard | null;
  cargando: boolean;
  contexto: ContextoDeInsumos;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const m = construirFuentes(dashboard, contexto.config, contexto.fuentes);

  return (
    <section
      className="aulas-ins"
      aria-label="Fuentes"
      aria-busy={cargando || undefined}
      data-audit-ready={readinessDeFuentes(cargando)}
      data-qa-geometry-group="aulas-insumos-fuentes"
      data-qa-geometry-contract="intrinsic"
    >
      <div className="aulas-ins-izquierda" data-qa-geometry-member="izquierda" data-qa-geometry-group="aulas-insumos-fuentes-izquierda" data-qa-geometry-contract="intrinsic">
        <section className="aulas-ins-panel" aria-labelledby="aulas-ins-fuentes-titulo" data-qa-geometry-member="fuentes">
          <header className="aulas-ins-cabecera">
            <h3 id="aulas-ins-fuentes-titulo">Fuentes del estudio</h3>
            <span className="aulas-ins-acciones">
              <button
                type="button"
                className="pulso-button pulso-button--secondary pulso-button--sm"
                onClick={() => setConfirmando(true)}
                disabled={contexto.ocupado}
              >
                <Upload size={14} aria-hidden="true" /> Importar plan
              </button>
              {/* El formulario del aula (Kobo o SurveyMonkey) se conecta aquí, como en los demás modos: sin él no
                  había cómo leer respuestas en un estudio que arranca de cero. Con respuestas ya conectadas pasa a
                  secundario y "Importar plan" sigue al lado. */}
              <PanelConectarFuente
                sources={[...contexto.fuentes]}
                familia="aulas_universitarias"
                actoresSugeridos={[]}
                papelInicial="respuestas"
                secundario={contexto.fuentes.some((f) => f.enabled && (f.role ?? "respuestas") === "respuestas")}
                onStateChange={contexto.onEstado}
                pequeno
                deshabilitado={contexto.ocupado}
              />
            </span>
          </header>
          {/* R6: dos entradas, cada una manda en lo suyo. */}
          <p className="aulas-ins-nota">
            Las metas y el plan llegan de Cálculo de muestra; lo que campo registra, de Material. El seguimiento es de Monitoreo.
          </p>
          {confirmando ? (
            <div className="aulas-ins-confirmar" role="alertdialog" aria-label="Confirmar importación del plan">
              <p>
                {m.planImportado && m.cursosDelPlan
                  ? `Reemplaza los ${fmt(m.cursosDelPlan)} cursos-horario del plan con la selección vigente de Cálculo de muestra. Lo registrado en campo se conserva.`
                  : "Trae titulares, reservas y banco de la selección vigente de Cálculo de muestra."}
              </p>
              <span className="aulas-ins-acciones">
                <button type="button" className="pulso-button pulso-button--secondary pulso-button--sm" onClick={() => setConfirmando(false)}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="pulso-button pulso-button--primary is-primary pulso-button--sm"
                  onClick={() => { setConfirmando(false); contexto.importarPlan(); }}
                >
                  Importar
                </button>
              </span>
            </div>
          ) : null}
          <div className="mon-conexiones-lista aulas-ins-conexiones" data-qa-geometry-capacity="owned">
            {m.filas.map((f) => <Fila key={f.clave} f={f} />)}
            {/* X8: la entrega de Material, que Monitoreo trae a su plan. */}
            <EntregaDeMaterial ocupado={contexto.ocupado} onTraida={contexto.recargar} />
            {/* ADR 0125: Monitoreo comprueba que existen las tablas que Material construyó. */}
            <TablasDeMaterial />
          </div>
          <p className="aulas-ins-pie">{m.pie}</p>
        </section>

        <section className="aulas-ins-panel" aria-labelledby="aulas-ins-recibo-titulo" data-qa-geometry-member="recibo">
          <header className="aulas-ins-cabecera">
            <h3 id="aulas-ins-recibo-titulo">Última lectura del libro</h3>
            {m.recibo?.importadoEn ? <span className="aulas-ins-sub">{m.recibo.importadoEn}</span> : null}
          </header>
          {m.recibo ? (
            <dl className="aulas-ins-recibo" data-qa-geometry-group="aulas-insumos-recibo" data-qa-geometry-contract="equal">
              {m.recibo.comprobaciones.map((c) => (
                <div key={c.clave} data-qa-geometry-member={c.clave} title={c.detalle || undefined}>
                  <dt>{c.rotulo}</dt>
                  <dd><EstadoChip label={c.resultado} tone={tonoDeEstadoChip(c.tono)} /></dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="aulas-ins-nota" data-qa-geometry-empty="legitimo">
              Todavía no se leyó el libro del operativo: el recibo aparece con la primera lectura.
            </p>
          )}
        </section>

        <details className="aulas-ins-mas">
          <summary>Más operaciones del plan</summary>
          {contexto.operaciones}
        </details>
      </div>

      <div className="aulas-ins-derecha" data-qa-geometry-member="derecha" data-qa-geometry-group="aulas-insumos-fuentes-derecha" data-qa-geometry-contract="intrinsic">
        <section className="aulas-ins-panel" aria-labelledby="aulas-ins-libro-titulo" data-qa-geometry-member="libro">
          <header className="aulas-ins-cabecera">
            <h3 id="aulas-ins-libro-titulo">Libro del operativo</h3>
            {m.libro?.publicadoEn ? <span className="aulas-ins-sub">publicado {m.libro.publicadoEn}</span> : null}
          </header>
          {m.libro ? (
            <>
              <p className="aulas-ins-grupo"><Lock size={13} aria-hidden="true" /> Hojas del equipo, solo lectura</p>
              <ul className="aulas-ins-hojas">
                {m.libro.equipo.map((h) => <li key={h.hoja} data-de="equipo">{h.hoja}</li>)}
              </ul>
              <p className="aulas-ins-grupo">Hojas que escribe la app</p>
              <ul className="aulas-ins-hojas">
                {m.libro.app.map((h) => <li key={h.hoja} data-de="app">{h.hoja}</li>)}
              </ul>
            </>
          ) : (
            <p className="aulas-ins-nota" data-qa-geometry-empty="legitimo">
              El libro todavía no se publicó desde la app: cuando se publique, aquí se separan las hojas del equipo de las que escribe la app.
            </p>
          )}
        </section>

        <section className="aulas-ins-panel" aria-labelledby="aulas-ins-union-titulo" data-qa-geometry-member="union">
          <header className="aulas-ins-cabecera">
            <h3 id="aulas-ins-union-titulo">Respuestas unidas a su curso-horario</h3>
          </header>
          {m.union ? (
            <>
              <dl className="aulas-ins-union" data-qa-geometry-group="aulas-insumos-union" data-qa-geometry-contract="equal">
                {m.union.pasos.map((p) => (
                  <div key={p.clave} data-qa-geometry-member={p.clave}>
                    <dt>{p.rotulo}</dt>
                    <dd data-tono={p.tono}>{fmt(p.valor)}</dd>
                  </div>
                ))}
              </dl>
              <p className="aulas-ins-pie">{m.union.nota}</p>
            </>
          ) : (
            <p className="aulas-ins-nota" data-qa-geometry-empty="legitimo">
              Sin respuestas leídas todavía.
            </p>
          )}
        </section>
      </div>
    </section>
  );
}

export const FuentesAulas = memo(FuentesAulasImpl);

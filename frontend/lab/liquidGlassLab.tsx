// Laboratorio de evaluación de liquid glass (no entra al build de la app).
// Vidrio solo en el marco: barra del módulo, selector de sección, botones de la barra, diálogo y popover.
// El contenido (cifras, tabla, avisos) queda como en la app. `#actual` muestra la vista actual.
import React, { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ReactDOM from "react-dom/client";
import "../src/app/theme.css";
import "../src/app/tipografia.css";
import "../src/app/tokens-controles.css";
import "./liquidGlassLab.css";
import { Dialog } from "../src/components/Dialog";
import { Popover } from "../src/components/Popover";
import { PulsoButton } from "../src/components/PulsoButton";
import { PulsoSwitch } from "../src/components/PulsoSwitch";
import { GlassLayer, GlassStyles, type GlassMaterial } from "../src/vendor/liquid-glass/glass-layer";

const params = new URLSearchParams(location.search);
let conVidrio = location.hash !== "#actual";

type Capa = { material: GlassMaterial; tint?: number; blur?: number };

/**
 * Pone el vidrio detrás del contenido de un componente del kit sin tocar el componente:
 * busca la raíz (`raiz`, un selector) desde donde se monta y le agrega una capa al fondo.
 */
function CapaVidrio({ raiz, material, tint, blur }: Capa & { raiz: string }) {
  const ancla = useRef<HTMLSpanElement>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const encontrado = ancla.current?.closest<HTMLElement>(raiz) ?? null;
    encontrado?.classList.add("lab-vidrio-host");
    setHost(encontrado);
  }, [raiz]);
  if (!conVidrio) return null;
  return (
    <>
      <span ref={ancla} hidden />
      {host
        ? createPortal(
            <span className="lab-vidrio-capa" data-glass-host="">
              <GlassLayer material={material} tint={tint} blur={blur} swell={false} pull={false} />
            </span>,
            host,
          )
        : null}
    </>
  );
}

function BotonBarra({ children, primario = false, onClick }: { children: string; primario?: boolean; onClick?: () => void }) {
  return (
    <PulsoButton variant={primario ? "primary" : "secondary"} data-glass-host={conVidrio ? "" : undefined} onClick={onClick}>
      {conVidrio ? <GlassLayer material="tinted" /> : null}
      {children}
    </PulsoButton>
  );
}

const SECCIONES = ["Avance", "Cobertura", "Rechazos", "Equipo"];

function SelectorSeccion() {
  const [activa, setActiva] = useState("Avance");
  return (
    <div className="lab-secciones" role="tablist" aria-label="Secciones de Monitoreo">
      {SECCIONES.map((s) => (
        <button
          key={s}
          type="button"
          role="tab"
          aria-selected={s === activa}
          className="lab-seccion"
          data-activa={s === activa ? "" : undefined}
          data-glass-host={conVidrio && s === activa ? "" : undefined}
          onClick={() => setActiva(s)}
        >
          {conVidrio && s === activa ? <GlassLayer material="tinted" /> : null}
          {s}
        </button>
      ))}
    </div>
  );
}

const filas = Array.from({ length: 40 }, (_, i) => ({
  codigo: `AU-${String(i + 101).padStart(3, "0")}`,
  facultad: ["Ingeniería", "Ciencias Sociales", "Medicina", "Derecho", "Educación"][i % 5],
  aula: `Aula ${(i % 12) + 1}`,
  meta: 25,
  logradas: (i * 7) % 26,
}));

function Lab() {
  const [dialogo, setDialogo] = useState(params.get("dialogo") === "1");
  const [soloPendientes, setSoloPendientes] = useState(false);
  const visibles = soloPendientes ? filas.filter((f) => f.logradas < f.meta) : filas;
  const total = filas.reduce((a, f) => a + f.logradas, 0);
  const meta = filas.length * 25;
  return (
    <div className="lab-app" data-vidrio={conVidrio ? "on" : "off"}>
      <GlassStyles />
      <header className="lab-barra" data-glass-host={conVidrio ? "" : undefined}>
        {conVidrio ? <GlassLayer material="clear" tint={0.78} blur={18} swell={false} pull={false} /> : null}
        <div className="lab-modulo">
          <span className="lab-modulo-punto" aria-hidden />
          <strong>Monitoreo</strong>
          <span className="lab-modo">Acreditación</span>
        </div>
        <SelectorSeccion />
        <div className="lab-acciones">
          <Popover
            trigger={<span><BotonBarra>Filtros</BotonBarra></span>}
            className="lab-popover"
            maxWidth={300}
            align="end"
          >
            <CapaVidrio raiz=".lab-popover" material="tinted" />
            <div className="lab-popover-cuerpo">
              <strong>Filtros</strong>
              <PulsoSwitch checked={soloPendientes} onCheckedChange={setSoloPendientes} label="Solo aulas pendientes" />
            </div>
          </Popover>
          <BotonBarra primario onClick={() => setDialogo(true)}>Exportar</BotonBarra>
          <button type="button" className="lab-comparar" onClick={alternar}>
            {conVidrio ? "Ver vista actual" : "Ver con vidrio"}
          </button>
        </div>
      </header>

      <main className="lab-cuerpo">
        <section className="lab-cifras">
          <div className="lab-cifra"><span>Encuestas logradas</span><strong>{total} ({((total / meta) * 100).toFixed(1)} %)</strong></div>
          <div className="lab-cifra"><span>Meta del estudio</span><strong>{meta}</strong></div>
          <div className="lab-cifra"><span>Aulas completas</span><strong>{filas.filter((f) => f.logradas >= 25).length} de {filas.length}</strong></div>
          <div className="lab-cifra"><span>Aulas sin avance</span><strong>{filas.filter((f) => f.logradas === 0).length}</strong></div>
        </section>
        <table className="lab-tabla">
          <thead>
            <tr><th>Código</th><th>Facultad</th><th>Aula</th><th>Meta</th><th>Logradas</th><th>Avance</th><th>Estado</th></tr>
          </thead>
          <tbody>
            {visibles.map((f) => (
              <tr key={f.codigo}>
                <td>{f.codigo}</td><td>{f.facultad}</td><td>{f.aula}</td><td>{f.meta}</td><td>{f.logradas}</td>
                <td><div className="lab-barra-avance"><div style={{ width: `${(f.logradas / f.meta) * 100}%` }} /></div></td>
                <td><span className="lab-estado" data-estado={f.logradas >= f.meta ? "completa" : "pendiente"}>{f.logradas >= f.meta ? "Completa" : "Pendiente"}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </main>

      <Dialog
        open={dialogo}
        onOpenChange={setDialogo}
        title="Exportar avance"
        subtitle="Reporte de avance por aula en Excel"
        size="sm"
        module={null}
        footer={
          <>
            <PulsoButton variant="secondary" onClick={() => setDialogo(false)}>Cancelar</PulsoButton>
            <PulsoButton variant="primary" onClick={() => setDialogo(false)}>Exportar</PulsoButton>
          </>
        }
      >
        <CapaVidrio raiz=".pulso-overlay" material="tinted" />
        <p style={{ margin: 0 }}>Incluye {filas.length} aulas y las encuestas logradas hasta hoy.</p>
      </Dialog>
    </div>
  );
}

const raiz = ReactDOM.createRoot(document.getElementById("root")!);
let version = 0;
function alternar() {
  conVidrio = !conVidrio;
  history.replaceState(null, "", conVidrio ? "#vidrio" : "#actual");
  version += 1;
  raiz.render(<Lab key={version} />);
}
raiz.render(<Lab key={version} />);

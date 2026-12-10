// Laboratorio de evaluación (no entra al build): componentes reales del kit con la capa
// de liquid glass encima. `?glass=off|tinted|clear` y `?n=<botones extra>`.
import React from "react";
import ReactDOM from "react-dom/client";
import "../src/app/theme.css";
import "../src/app/tipografia.css";
import "../src/app/tokens-controles.css";
import { PulsoButton } from "../src/components/PulsoButton";
import { GlassLayer, GlassStyles, type GlassMaterial } from "../src/vendor/liquid-glass/glass-layer";

const params = new URLSearchParams(location.search);
const modo = (params.get("glass") ?? "tinted") as "off" | GlassMaterial;
const extra = Number(params.get("n") ?? "0");
const conVidrio = modo !== "off";

function Capa({ material }: { material?: GlassMaterial }) {
  return conVidrio ? <GlassLayer material={material ?? (modo as GlassMaterial)} /> : null;
}

function Boton({ children, variant = "secondary" }: { children: string; variant?: "primary" | "secondary" }) {
  return (
    <PulsoButton variant={variant} data-glass-host={conVidrio ? "" : undefined}>
      <Capa />
      {children}
    </PulsoButton>
  );
}

const filas = Array.from({ length: 60 }, (_, i) => i);
const columnas = ["Código", "Facultad", "Escuela", "Aula", "Meta", "Logradas", "Avance", "Estado"];

function Lab() {
  const [dialogo, setDialogo] = React.useState(params.get("dialogo") === "1");
  return (
    <div style={{ minHeight: "100vh", background: "var(--pulso-bg)", color: "var(--pulso-text)", fontFamily: "var(--pulso-font-sans, system-ui)" }}>
      <GlassStyles />
      <header
        data-glass-host={conVidrio ? "" : undefined}
        style={{ position: "sticky", top: 0, zIndex: 5, display: "flex", gap: 8, alignItems: "center", padding: "10px 16px", background: "var(--pulso-surface)", borderBottom: "1px solid var(--pulso-border)" }}
      >
        {conVidrio ? <GlassLayer material="clear" swell={false} pull={false} blur={12} /> : null}
        <strong style={{ marginRight: "auto" }}>Monitoreo: Avance</strong>
        {["Carga", "Validación", "Codificación", "Analítica", "Gráficos"].map((t) => (
          <Boton key={t}>{t}</Boton>
        ))}
        <span onClick={() => setDialogo(true)}><Boton variant="primary">Exportar</Boton></span>
      </header>
      <main style={{ padding: 16, display: "grid", gap: 16 }}>
        <section style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
          {["Encuestas", "Aulas cubiertas", "Rechazos", "Reemplazos"].map((t, i) => (
            <div
              key={t}
              data-glass-host={conVidrio ? "" : undefined}
              style={{ padding: 16, borderRadius: 12, background: "var(--pulso-surface)", border: "1px solid var(--pulso-border)" }}
            >
              {conVidrio ? <GlassLayer material={modo as GlassMaterial} swell={false} pull={false} /> : null}
              <div style={{ fontSize: 12, color: "var(--pulso-text-muted)" }}>{t}</div>
              <div style={{ fontSize: 28, fontWeight: 600 }}>{[421, 38, 12, 7][i]}</div>
            </div>
          ))}
        </section>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {Array.from({ length: extra }, (_, i) => (
            <Boton key={i}>{`Filtro ${i + 1}`}</Boton>
          ))}
        </div>
        <table style={{ borderCollapse: "collapse", width: "100%", background: "var(--pulso-surface)", fontSize: 13 }}>
          <thead>
            <tr>{columnas.map((c) => <th key={c} style={{ textAlign: "left", padding: 6, borderBottom: "1px solid var(--pulso-border)" }}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f}>
                {columnas.map((c, j) => (
                  <td key={c} style={{ padding: 6, borderBottom: "1px solid var(--pulso-border)" }}>
                    {j === 6 ? (
                      <div style={{ height: 8, borderRadius: 4, background: "var(--pulso-surface-3)" }}>
                        <div style={{ width: `${(f * 37) % 100}%`, height: 8, borderRadius: 4, background: "var(--pulso-module-monitoring, #2f7d5b)" }} />
                      </div>
                    ) : j === 7 ? (
                      <span style={{ padding: "2px 8px", borderRadius: 99, background: f % 3 ? "var(--pulso-success-soft, #e3f4ea)" : "var(--pulso-warning-soft, #fff1d6)" }}>{f % 3 ? "Completa" : "Pendiente"}</span>
                    ) : (
                      `${c} ${f + 1}`
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </main>
      {dialogo ? (
        <div role="dialog" aria-label="Exportar" style={{ position: "fixed", inset: 0, display: "grid", placeItems: "center", background: "rgba(15, 23, 42, 0.18)", zIndex: 10 }}>
          <div
            data-glass-host={conVidrio ? "" : undefined}
            style={{ width: 480, padding: 20, borderRadius: 16, background: "var(--pulso-surface)", border: "1px solid var(--pulso-border)", boxShadow: "0 20px 60px rgba(0,0,0,.18)" }}
          >
            {conVidrio ? <GlassLayer material="clear" swell={false} pull={false} blur={16} /> : null}
            <h2 style={{ marginTop: 0 }}>Exportar avance</h2>
            <p>Formato del archivo y alcance del reporte.</p>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <span onClick={() => setDialogo(false)}><Boton>Cancelar</Boton></span>
              <Boton variant="primary">Exportar</Boton>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(<Lab />);

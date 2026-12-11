import { Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { RedireccionConQuery } from "./RedireccionConQuery";
import { SessionProvider } from "../lib/SessionContext";
import Layout from "./Layout";
import { SessionLostBanner } from "./SessionLostBanner";
import ProjectShell from "../features/project/ProjectShell";
import { ProjectModulesProvider } from "../features/project/ProjectModulesContext";
import { AppErrorBoundary } from "../components/AppErrorBoundary";
import LogsPanel from "../components/LogsPanel";
import { install as installLogSink, note as logNote } from "../lib/logSink";
import { lazyWithReload } from "../lib/lazyWithReload";
import { isPublicMode } from "../lib/runtime";
import { useApplyLayoutPreset } from "../lib/layoutPreference";
import { useAplicarTamanoInterfaz } from "../features/home/ajustes/tamanoInterfaz";
import { CargaDeModulo } from "../components/CargaDeModulo";
import { SoloLecturaDelDiseno } from "../features/proteccionDiseno/SoloLecturaDelDiseno";
import { ProveedorDeTooltips } from "../components/Tooltip";

// Dashboard — code-split para no arrastrar plotly al bundle principal.
// Su payload solo se carga cuando el usuario entra a /tablero. La ruta
// se mantiene como `/tablero` por compatibilidad de URLs.
// La ruta monta el wrapper que resuelve `?pestana=`. El tablero anterior
// (`DashboardPage`) se retiró: el tablero publicado vive en su propio visor.
const DashboardRuta = lazyWithReload(
  () => import("../features/dashboard/DashboardRuta"),
  "DashboardRuta",
);
const PublicArtifactApp = lazyWithReload(
  () => import("./PublicArtifactApp"),
  "PublicArtifactApp",
);
const ROUTER_BASENAME =
  import.meta.env.BASE_URL && import.meta.env.BASE_URL !== "/"
    ? import.meta.env.BASE_URL.replace(/\/$/, "")
    : undefined;

// Instalar el log sink antes que cualquier render — captura console.*,
// window.error y unhandledrejection desde el primer momento.
installLogSink();

const HomePage = lazyWithReload(
  () => import("../features/home/HomePage"),
  "HomePage",
);
const ProcesamientoEntry = lazyWithReload(
  () => import("../features/home/ProcesamientoEntry"),
  "ProcesamientoEntry",
);
const CargaPage = lazyWithReload(
  () => import("../features/carga/CargaPage"),
  "CargaPage",
);
const ValidacionPage = lazyWithReload(
  () => import("../features/validacion/ValidacionPage"),
  "ValidacionPage",
);
const CodificacionPage = lazyWithReload(
  () => import("../features/codificacion/CodificacionPage"),
  "CodificacionPage",
);
const PreguntaDetalle = lazyWithReload(
  () => import("../features/codificacion/PreguntaDetalle"),
  "PreguntaDetalle",
);
const AnaliticaPage = lazyWithReload(
  () => import("../features/analitica/AnaliticaPage"),
  "AnaliticaPage",
);
const GraficosPage = lazyWithReload(
  () => import("../features/graficos/GraficosPage"),
  "GraficosPage",
);
// El lienzo es la única página de Hojas de ruta: la clásica se retiró (ADR 0114 §8).
const HojasRutaPage = lazyWithReload(
  () => import("../features/hojasRuta/mapa/HojasRutaMapaPage"),
  "HojasRutaMapaPage",
);
const MuestraHub = lazyWithReload(
  () => import("../features/muestra/MuestraHub"),
  "MuestraHub",
);
const CalcMuestraPage = lazyWithReload(
  () => import("../features/calcMuestra/CalcMuestraPage"),
  "CalcMuestraPage",
);
const RecopiladoresPage = lazyWithReload(
  () => import("../features/recopiladores/RecopiladoresPage"),
  "RecopiladoresPage",
);
const XlsformEditorPage = lazyWithReload(
  () => import("../features/xlsformEditor/XlsformEditorPage"),
  "XlsformEditorPage",
);
const MonitoreoShell = lazyWithReload(
  () => import("../features/monitoreo/MonitoreoShell"),
  "MonitoreoShell",
);

export default function App() {
  useApplyLayoutPreset();
  useAplicarTamanoInterfaz();

  useEffect(() => {
    logNote("App montado", "info");
  }, []);

  // Modo público (deploy web a HF Spaces / Fly): backend Plumber real
  // pero UI sin shell admin. Sí necesita SessionProvider porque arma
  // el sid vía /api/system/bootstrap (el server arranca con
  // PULSO_BOOTSTRAP_PROJECT y todos los visitantes comparten el sid).
  if (isPublicMode()) {
    return (
      <AppErrorBoundary>
        <ProveedorDeTooltips>
        <SessionProvider>
          <SessionLostBanner />
          <div className="pulso-public-shell">
            <Suspense fallback={<CargaDeModulo label="Cargando la publicación…" />}>
              <PublicArtifactApp />
            </Suspense>
            <footer className="pulso-public-footer">
              <span>Elaborado con Prosecnur</span>
              <span className="pulso-public-footer-dot" aria-hidden="true" />
              <span>Pulso PUCP {new Date().getFullYear()}</span>
            </footer>
          </div>
        </SessionProvider>
        <LogsPanel />
        </ProveedorDeTooltips>
      </AppErrorBoundary>
    );
  }

  return (
    <AppErrorBoundary>
      {/* Un solo proveedor de globos de ayuda: comparte el retardo y el relevo entre vecinos. */}
      <ProveedorDeTooltips>
      <SessionProvider>
        <ProjectShell>
          <SessionLostBanner />
          <BrowserRouter basename={ROUTER_BASENAME}>
            <ProjectModulesProvider>
            <Suspense fallback={<CargaDeModulo label="Abriendo el módulo…" />}>
              <Routes>
                <Route element={<Layout />}>
                  <Route path="/" element={<HomePage />} />
                  {/* Entrada del módulo Procesamiento: "Estado del estudio" (ADR 0142,
                      D7). Ya no redirige a la primera sección sin hacer. */}
                  <Route path="/procesamiento" element={<ProcesamientoEntry />} />
                  <Route path="/carga" element={<CargaPage />} />
                  <Route path="/validacion" element={<ValidacionPage />} />
                  <Route path="/codificacion" element={<CodificacionPage />} />
                  <Route path="/codificacion/preguntas/:parent" element={<PreguntaDetalle />} />
                  <Route path="/analitica" element={<AnaliticaPage />} />
                  <Route path="/graficos" element={<GraficosPage />} />
                  <Route path="/hojas-ruta" element={<SoloLecturaDelDiseno><HojasRutaPage /></SoloLecturaDelDiseno>} />
                  <Route path="/calc-muestra" element={<SoloLecturaDelDiseno><CalcMuestraPage /></SoloLecturaDelDiseno>} />
                  {/* ADR 0124: el Planner y la Bitácora ya no son módulo; sus enlaces abren la
                      Ficha del estudio sobre el Home. */}
                  <Route path="/planner" element={<Navigate to="/?panel=estudio" replace />} />
                  <Route path="/bitacora" element={<Navigate to="/?panel=estudio" replace />} />
                  <Route path="/material-campo" element={<RecopiladoresPage />} />
                  <Route path="/recopiladores" element={<RedireccionConQuery to="/material-campo" />} />
                  <Route path="/diseno-estudio" element={<Navigate to="/?panel=estudio" replace />} />
                  <Route path="/plan-trabajo" element={<Navigate to="/?panel=estudio" replace />} />
                  <Route path="/diseno-muestra" element={<Navigate to="/calc-muestra" replace />} />
                  <Route path="/diseno-muestra/metodologia/:metodologia" element={<Navigate to="/calc-muestra" replace />} />
                  <Route path="/muestra" element={<MuestraHub />} />
                  <Route path="/muestra-aulas" element={<Navigate to="/calc-muestra?modo=opinion-universitaria" replace />} />
                  <Route path="/monitoreo" element={<MonitoreoShell />} />
                  <Route path="/editor-xlsform" element={<XlsformEditorPage />} />
                  <Route path="/tablero" element={<DashboardRuta />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Route>
              </Routes>
            </Suspense>
            </ProjectModulesProvider>
          </BrowserRouter>
        </ProjectShell>
      </SessionProvider>
      {/* Panel de logs accesible siempre con Cmd/Ctrl+Shift+L. Vive fuera
          del router/SessionProvider para que también esté disponible
          cuando la sesión está rota. */}
      <LogsPanel />
      </ProveedorDeTooltips>
    </AppErrorBoundary>
  );
}

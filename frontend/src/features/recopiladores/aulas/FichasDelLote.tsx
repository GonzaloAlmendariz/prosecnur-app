// Revisión › Fichas del lote (vista `aulas.revision.fichas` del prototipo v42): la galería de miniaturas reales,
// una por unidad del plan, con su rol, paginada de 8 en 8.
//
// Cada miniatura es la página que dibuja el motor (`POST /material-template/preview`, receta guardada, una unidad,
// 72 dpi). Se piden de una en una para no encolar ocho dibujos a la vez en el backend; las ya dibujadas se guardan
// mientras no cambie la revisión del estado, así volver a una página no las pide otra vez (el motor guarda además
// su propia caché por unidad y receta). "Imagen de una ficha" baja la elegida a 150 dpi; "Ficha de prueba" lleva a
// Paquetes, donde se genera con un código inventado.
//
// Readiness: la vista se da por lista con los marcos de la página (rol y unidad); cada miniatura llega después con
// su propio estado (`data-estado` cargando, lista o error) y la rejilla lleva `aria-busy` mientras dibuja.
//
// Contrato de Superficie: el panel es miembro del grupo de la pestaña que declara el shell; las miniaturas son un
// grupo `equal` (mismo marco A4 tenga o no imagen) y la rejilla es dueña de su vacío.

import { useEffect, useMemo, useRef, useState } from "react";

import {
  apiMaterialTemplatePreview,
  materialTemplatePreviewSrc,
  MaterialPreviewError,
  PREVIEW_UNAVAILABLE,
} from "../../../api/materialPreview";
import type { CollectionStatePayload } from "../../../api/recopiladores";
import { Alert } from "../../../components/Alert";
import { ArchivoLocal } from "../../../components/entregables/archivoLocal";
import { ContenedorEntregable } from "../../../components/entregables/ContenedorEntregable";
import { useGeneracion } from "../../../components/entregables/useGeneracion";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { GlidingRadioGroup } from "../../../components/GlidingRadioGroup";
import { Panel } from "../../../components/Panel";
import { PulsoButton } from "../../../components/PulsoButton";
import { ChevronLeft, ChevronRight, Eye, FlaskConical, Loader2 } from "../../../vendor/lucide-react";
import { VacioSinPlanCard } from "../VacioSinPlanCard";
import { FichaElegida } from "./FichaElegida";
import { vacioSinPlan } from "../vacioSinPlan";
import { MODULO_MATERIAL } from "../entregas/modeloEntrega";
import {
  FICHAS_POR_PAGINA,
  conteoPorFiltro,
  fichasDelLote,
  FILTROS_DE_ROL,
  notaDeLaPagina,
  paginaDeFichas,
  type FichaDelLote,
  type FiltroDeRol,
} from "./modeloFichasDelLote";
import "../styles/entregas.css";
import "./piezasDeAulas.css";

type Miniatura =
  | { estado: "lista"; src: string; acceso: "deployment" | "ejemplo" | "sin_enlace" }
  | { estado: "error"; mensaje: string };

type Props = {
  payload: CollectionStatePayload | null;
  onIr?: (to: string) => void;
  /** Abre Revisión › Paquetes en la misma campaña: ahí se genera la ficha de prueba con su código. */
  onIrAPaquetes?: () => void;
};

function mensajeDe(e: unknown): string {
  if (e instanceof MaterialPreviewError && e.code === PREVIEW_UNAVAILABLE) {
    return "Este equipo no puede dibujar imágenes PNG, así que las fichas no se ven aquí; el PDF del lote sí se genera.";
  }
  return e instanceof Error ? e.message.replace(/\s\u00b7\sE_[A-Z_]+$/, "") : "No se pudo dibujar la ficha.";
}

export function FichasDelLote({ payload, onIr, onIrAPaquetes }: Props) {
  const plan = payload?.state.plan ?? null;
  const revision = payload?.state_revision ?? 0;
  const [filtro, setFiltro] = useState<FiltroDeRol>("todas");
  const [pagina, setPagina] = useState(1);
  const [elegida, setElegida] = useState<string | null>(null);
  const [miniaturas, setMiniaturas] = useState<ReadonlyMap<string, Miniatura>>(new Map());
  const [dibujando, setDibujando] = useState(false);
  const imagen = useGeneracion({ titulo: "Imagen de una ficha", modulo: MODULO_MATERIAL, formato: "png", articulo: "la" });
  const bajando = imagen.estado.fase === "en_curso";
  const cache = useRef<{ revision: number; mapa: Map<string, Miniatura> }>({ revision, mapa: new Map() });
  if (cache.current.revision !== revision) cache.current = { revision, mapa: new Map() };

  const unidades = useMemo(() => plan?.units ?? [], [plan]);
  const conteo = useMemo(() => conteoPorFiltro(unidades), [unidades]);
  const todas = useMemo(() => fichasDelLote(unidades, filtro), [unidades, filtro]);
  const actual = paginaDeFichas(todas, pagina);
  const claveDePagina = actual.fichas.map((f) => f.unitId).join("|");

  useEffect(() => {
    const ids = claveDePagina ? claveDePagina.split("|") : [];
    const mapa = cache.current.mapa;
    setMiniaturas(new Map(ids.flatMap((id) => (mapa.has(id) ? [[id, mapa.get(id)!] as const] : []))));
    const faltan = ids.filter((id) => !mapa.has(id));
    if (!faltan.length) { setDibujando(false); return undefined; }
    const control = new AbortController();
    setDibujando(true);
    void (async () => {
      for (const id of faltan) {
        if (control.signal.aborted) return;
        let m: Miniatura;
        try {
          const p = await apiMaterialTemplatePreview({ page: 1, unit_id: id, dpi: 72 }, { signal: control.signal });
          m = { estado: "lista", src: materialTemplatePreviewSrc(p), acceso: p.access.source };
        } catch (e: unknown) {
          if (control.signal.aborted) return;
          m = { estado: "error", mensaje: mensajeDe(e) };
        }
        mapa.set(id, m);
        setMiniaturas((prev) => new Map(prev).set(id, m));
      }
      if (!control.signal.aborted) setDibujando(false);
    })();
    return () => control.abort();
  }, [claveDePagina, revision]);


  if (!plan) {
    return <VacioSinPlanCard vacio={vacioSinPlan("paquetes")} icono={<Eye size={18} />} onIr={onIr} />;
  }

  const fichaElegida = actual.fichas.find((f) => f.unitId === elegida) ?? actual.fichas[0] ?? null;
  const errores = actual.fichas.map((f) => miniaturas.get(f.unitId)).filter((m): m is Extract<Miniatura, { estado: "error" }> => m?.estado === "error");
  // De dónde salió el QR de cada miniatura: el enlace real, uno de ejemplo o ninguno (`access.source` del motor).
  const accesos = new Set(actual.fichas.flatMap((f) => {
    const m = miniaturas.get(f.unitId);
    return m?.estado === "lista" ? [m.acceso] : [];
  }));

  // Anterior y siguiente recorren la lista filtrada entera: al pasar el borde de la página, cambia de página.
  const indiceElegida = fichaElegida ? todas.findIndex((f) => f.unitId === fichaElegida.unitId) : -1;
  const irA = (i: number) => {
    const f = todas[i];
    if (!f) return;
    setPagina(Math.floor(i / FICHAS_POR_PAGINA) + 1);
    setElegida(f.unitId);
  };

  // La elegida a 150 dpi, con la misma receta y la misma unidad que su miniatura; se entrega por el kit.
  const bajarImagen = (ficha: FichaDelLote) => {
    void imagen.ejecutar(async () => {
      const p = await apiMaterialTemplatePreview({ page: 1, unit_id: ficha.unitId, dpi: 150 });
      const bytes = Uint8Array.from(atob(p.png_base64), (c) => c.charCodeAt(0));
      return new ArchivoLocal(new Blob([bytes], { type: "image/png" }), `Ficha ${ficha.codigo}.png`);
    }, { titulo: `Ficha ${ficha.codigo}` });
  };


  return (
    <Panel
      className="rec-aul-fichas"
      data-qa-geometry-member
      title={<><Eye size={16} aria-hidden /> Fichas del lote</>}
      actions={(
        <>
          <PulsoButton variant="secondary" size="sm" onClick={onIrAPaquetes} disabled={!onIrAPaquetes}>
            <FlaskConical size={14} aria-hidden /> Ficha de prueba
          </PulsoButton>
        </>
      )}
    >
      <div className="rec-aul-fichas-barra">
        <GlidingRadioGroup
          value={filtro}
          options={FILTROS_DE_ROL}
          getOptionValue={(o) => o.id}
          onValueChange={(v) => { setFiltro(v); setPagina(1); setElegida(null); }}
          className="rec-aul-seg"
          aria-label="Rol de la ficha"
        >
          {(o) => <span>{o.label} <span className="rec-aul-seg-n">{conteo[o.id].toLocaleString("es-PE")}</span></span>}
        </GlidingRadioGroup>
        <span className="rec-aul-nota" aria-live="polite">{notaDeLaPagina(actual)}</span>
        <div className="rec-aul-paginas">
          <PulsoButton
            variant="ghost"
            size="sm"
            aria-label="Página anterior"
            disabled={actual.pagina <= 1}
            onClick={() => { setPagina(actual.pagina - 1); setElegida(null); }}
          >
            <ChevronLeft size={15} aria-hidden />
          </PulsoButton>
          <span className="rec-aul-nota">Página {actual.pagina.toLocaleString("es-PE")} de {actual.paginas.toLocaleString("es-PE")}</span>
          <PulsoButton
            variant="ghost"
            size="sm"
            aria-label="Página siguiente"
            disabled={actual.pagina >= actual.paginas}
            onClick={() => { setPagina(actual.pagina + 1); setElegida(null); }}
          >
            <ChevronRight size={15} aria-hidden />
          </PulsoButton>
        </div>
      </div>
      {errores.length ? <Alert kind="warn">{errores[0].mensaje}</Alert> : null}
      {accesos.has("ejemplo") ? (
        <p className="rec-aul-nota">El QR de estas fichas es de ejemplo: los accesos no están preparados o sus enlaces son reservados.</p>
      ) : null}
      {accesos.has("sin_enlace") ? (
        <p className="rec-aul-nota">Hay fichas cuyo acceso no tiene enlace, así que su QR no abre la encuesta; se revisa en Accesos, Vinculación.</p>
      ) : null}
      {actual.fichas.length ? (
        <ul
          className="rec-aul-fichas-rejilla"
          aria-label="Fichas de la página"
          aria-busy={dibujando}
          data-qa-geometry-group="material-campo/aulas/revision/fichas/miniaturas"
          data-qa-geometry-contract="equal"
          data-qa-geometry-capacity="owned"
        >
          {actual.fichas.map((f) => {
            const m = miniaturas.get(f.unitId);
            const activa = fichaElegida?.unitId === f.unitId;
            return (
              <li key={f.unitId}>
                <button
                  type="button"
                  className="rec-aul-ficha"
                  aria-pressed={activa}
                  aria-label={`Ficha ${f.codigo}, ${f.rol.toLocaleLowerCase("es-PE")}`}
                  onClick={() => setElegida(f.unitId)}
                >
                  <span className="rec-aul-ficha-hoja" data-estado={m?.estado ?? "cargando"}>
                    {m?.estado === "lista" ? <img src={m.src} alt="" /> : null}
                    {!m ? <Loader2 size={18} className="pulso-spin" aria-hidden /> : null}
                    {m?.estado === "error" ? <span>Sin imagen</span> : null}
                  </span>
                  <span className="rec-aul-ficha-pie">
                    <span className="rec-aul-ficha-rol" data-rol={f.rol}>{f.rol}</span>
                    <strong>{f.codigo}</strong>
                    {f.curso ? <span className="rec-aul-ficha-curso">{f.curso}</span> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <EstadoVacio icono={<Eye size={16} aria-hidden />} titulo="Sin fichas con este rol" />
      )}
      {fichaElegida ? (
        <FichaElegida
          ficha={fichaElegida}
          posicion={indiceElegida + 1}
          total={actual.total}
          revision={revision}
          onAnterior={indiceElegida > 0 ? () => irA(indiceElegida - 1) : undefined}
          onSiguiente={indiceElegida >= 0 && indiceElegida < todas.length - 1 ? () => irA(indiceElegida + 1) : undefined}
          onBajarImagen={() => bajarImagen(fichaElegida)}
          bajando={bajando}
          anclaje={<ContenedorEntregable estado={imagen.estado} forma="anclada" onCerrar={imagen.cerrar} />}
        />
      ) : null}
    </Panel>
  );
}

// Los formatos que se pueden elegir en la pestaña Formato (escena 2 del prototipo): Predefinidos (Pulso y los de la app)
// y Formatos guardados (la biblioteca de la app, para todos los estudios). Cada formato es una tarjeta que es el botón
// entero; elegir otro quita el perfil del vigente y aplica el nuevo (Pulso es no tener perfil). Las acciones de un
// guardado (editar, duplicar, eliminar) van al lado, fuera del área del botón. Antes: BibliotecaLineas (ID3).

import type { ReactNode } from "react";
import type { PptStyleProfileMeta } from "../../../api/graficos";
import type { LineaVisualPropia } from "../../../api/graficosLineasVisuales";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { PulsoButton } from "../../../components/PulsoButton";
import { AccionPrincipal, TarjetaAccionable } from "../../../components/TarjetaAccionable";
import { Copy, Pencil, Plus, Trash2 } from "../../../vendor/lucide-react";
import { BandaCambiosFormato } from "../estilo/BandaCambiosFormato";
import { huellaPlan } from "../estilo/modeloLineaPropia";
import { agrupadorDelPlan } from "../historialAgrupado";
import { DialogoLinea } from "../estilo/DialogoLinea";
import { useLineasPropias } from "../estilo/lineasPropiasStore";
import { usePlanStore } from "../store";
import { LaminaDeFormato } from "./LaminaDeFormato";
import { perfilDeReglas } from "./modeloFormato";
import { idDePerfil, useFormatosDisponibles, type OpcionFormato } from "./useFormatos";
import "./formato.css";

/** El perfil aplicado hoy, aunque ya no esté en la biblioteca: quitarlo sólo suelta su marca y deja sus valores (D7). */
function perfilAplicado(id: string, opciones: readonly OpcionFormato[]): PptStyleProfileMeta {
  return opciones.find((o) => o.id === id)?.perfil
    ?? { name: id, titulo_humano: "el formato", descripcion: "", icono_ui: "", preview_colors: [], presets: {}, scope_rules: { global: { profile_id: id } } };
}

/** Elegir un formato es un solo paso del historial: deshacer una vez vuelve al anterior. */
export function elegir(o: OpcionFormato, todas: readonly OpcionFormato[]) {
  const plan = usePlanStore.getState();
  const vigente = perfilDeReglas(plan.scopeRules);
  if ((vigente || "pulso") === o.id) return;
  // El cambio no se junta con la última edición de un control (historialAgrupado.ts).
  agrupadorDelPlan.cortar();
  plan.cambiarPptStyleProfile(vigente ? perfilAplicado(vigente, todas) : null, o.perfil);
  if (o.perfil && o.apariencia.origen === "propio") {
    // Como `aplicarPropia`: la huella del plan recién aplicado, contra la que la banda cuenta los cambios (ID3d).
    const linea = o.perfil as LineaVisualPropia;
    const p = usePlanStore.getState();
    useLineasPropias.getState().setHuella({
      id: linea.id,
      valor: huellaPlan({ presets: p.presets, paletas: p.paletas, overridesReusables: p.overridesReusables, scopeRules: p.scopeRules }, linea.incluye),
    });
  }
}

function Opcion({ o, vigente, todas, acciones }: { o: OpcionFormato; vigente: boolean; todas: readonly OpcionFormato[]; acciones?: ReactNode }) {
  const f = o.apariencia;
  return (
    <TarjetaAccionable as="li" variante="fila" seleccionada={vigente} className="pulso-formato-opcion" acciones={acciones} data-qa-geometry-member>
      <span className="pulso-formato-opcion-mini"><LaminaDeFormato f={f} /></span>
      <AccionPrincipal className="pulso-formato-opcion-texto" aria-pressed={vigente} onClick={() => elegir(o, todas)}
        aria-label={vigente ? `Formato ${f.nombre}, el vigente` : `Usar el formato ${f.nombre}`}>
        <strong>{f.nombre}</strong>
        <small>{vigente ? "Vigente" : f.origen === "propio" ? "Guardado" : "De la app"}</small>
      </AccionPrincipal>
    </TarjetaAccionable>
  );
}

export function ListaDeFormatos({ vigenteId }: { vigenteId: string }) {
  const { predefinidos, guardados, cargando, error, cargados, errorGuardados } = useFormatosDisponibles();
  const editar = useLineasPropias((s) => s.setEdicion);
  const todas = [...predefinidos, ...guardados];
  const propias = useLineasPropias((s) => s.lineas);
  return (
    <section className="pulso-formato-lista" aria-label="Formatos" data-qa-geometry-group="graficos/formato-lista" data-qa-geometry-contract="intrinsic">
      <BandaCambiosFormato />
      <div className="pulso-formato-lista-grupo" data-qa-geometry-member>
        <h4 className="pulso-formato-lista-titulo">Predefinidos</h4>
        {cargando && predefinidos.length <= 1 ? <CargaDeBloque label="Cargando los formatos" />
          : error ? <p className="pulso-formato-lista-estado is-error" role="alert">No se pudieron cargar: {error}</p> : null}
        <ul className="pulso-formato-opciones" data-qa-geometry-group="graficos/formato-predefinidos" data-qa-geometry-contract="equal">
          {predefinidos.map((o) => (
            <Opcion key={o.id} o={o} vigente={o.id === vigenteId} todas={todas} acciones={o.perfil ? (
              <PulsoButton variant="icon" size="sm" onClick={() => o.perfil && editar({ modo: "duplicar", base: o.perfil })}
                aria-label={`Duplicar ${o.apariencia.nombre} como formato guardado`} title="Duplicar">
                <Copy size={14} aria-hidden="true" />
              </PulsoButton>
            ) : undefined} />
          ))}
        </ul>
      </div>
      <div className="pulso-formato-lista-grupo" data-qa-geometry-member>
        <h4 className="pulso-formato-lista-titulo">Formatos guardados</h4>
        {!cargados ? <CargaDeBloque label="Cargando los formatos guardados" />
          : errorGuardados ? <p className="pulso-formato-lista-estado is-error" role="alert">{errorGuardados}</p>
          : guardados.length === 0 ? <p className="pulso-formato-lista-estado">Ninguno todavía.</p>
          : (
            <ul className="pulso-formato-opciones" data-qa-geometry-group="graficos/formato-guardados" data-qa-geometry-contract="equal">
              {guardados.map((o) => {
                const linea = propias.find((l) => idDePerfil(l) === o.id);
                return (
                  <Opcion key={o.id} o={o} vigente={o.id === vigenteId} todas={todas} acciones={linea ? (
                    <>
                      <PulsoButton variant="icon" size="sm" onClick={() => editar({ modo: "editar", linea })} aria-label={`Editar ${o.apariencia.nombre}`} title="Editar">
                        <Pencil size={14} aria-hidden="true" />
                      </PulsoButton>
                      <PulsoButton variant="icon" size="sm" onClick={() => editar({ modo: "duplicar", base: linea })} aria-label={`Duplicar ${o.apariencia.nombre}`} title="Duplicar">
                        <Copy size={14} aria-hidden="true" />
                      </PulsoButton>
                      <PulsoButton variant="icon" size="sm" intent="remove" onClick={() => editar({ modo: "eliminar", linea })} aria-label={`Eliminar ${o.apariencia.nombre}`} title="Eliminar">
                        <Trash2 size={14} aria-hidden="true" />
                      </PulsoButton>
                    </>
                  ) : undefined} />
                );
              })}
            </ul>
          )}
        <PulsoButton variant="secondary" size="sm" className="pulso-formato-guardar" onClick={() => editar({ modo: "nueva" })}>
          <Plus size={14} aria-hidden="true" />
          Guardar como formato
        </PulsoButton>
      </div>
      <DialogoLinea />
    </section>
  );
}

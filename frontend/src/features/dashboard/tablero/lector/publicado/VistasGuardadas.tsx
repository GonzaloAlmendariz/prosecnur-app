/**
 * Vistas guardadas (plan, etapa E5; prototipo `vistas.js`). Una vista es una
 * página con sus filtros, guardada con nombre en el documento (capa `vistas`). Se
 * abre desde el botón Vistas de la cabecera del lector o desde su enlace, que
 * lleva la página y los filtros en la dirección.
 *
 * El componente no sabe escribir direcciones: quien lo monta da `enlaceDe` (la
 * app, con los parámetros canónicos de `lib/navegacion`; el visor, con su helper
 * puro de dirección). En el visor no se guarda en el documento: `puedeGuardar`
 * apaga el formulario y el lector copia el enlace de lo que está viendo.
 *
 * El panel es un desplegable del botón (`aria-expanded`, `aria-controls`), no un
 * diálogo: Esc lo cierra y devuelve el foco al botón. Quien lo monta decide si
 * está abierto (en la app, `usePanelDireccionable`; en el visor, estado local).
 * Sin dependencias de la app, para el visor publicado.
 */

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Bookmark, Link2, Trash2 } from "../../../../../vendor/lucide-react";
import type { Filtro, Pagina, Vista } from "../../modelo/tipos";

/** Nombre propuesto: la página y las categorías del filtro, "Panorama: Mujer y Secundaria". */
export function nombreSugerido(pagina: string, categorias: readonly string[]): string {
  return categorias.length ? `${pagina}: ${categorias.join(" y ")}` : pagina;
}

/** El nombre sin repetir uno que ya existe: "Panorama", "Panorama 2", "Panorama 3". */
export function nombreLibre(nombre: string, usados: readonly string[]): string {
  const base = nombre.replace(/\s+/g, " ").trim() || "Vista";
  if (!usados.includes(base)) return base;
  let n = 2;
  while (usados.includes(`${base} ${n}`)) n += 1;
  return `${base} ${n}`;
}

/** Id libre para una vista nueva. */
export function idDeVista(usados: readonly string[]): string {
  let n = usados.length + 1;
  while (usados.includes(`v${n}`)) n += 1;
  return `v${n}`;
}

/** La vista de lo que el lector está viendo. */
export function vistaNueva(vistas: readonly Vista[], nombre: string, pagina: string, filtro: readonly Filtro[]): Vista {
  return {
    id: idDeVista(vistas.map((v) => v.id)),
    nombre: nombreLibre(nombre, vistas.map((v) => v.nombre)),
    pagina,
    filtro: filtro.map((f) => ({ variable: f.variable, codigo: f.codigo })),
  };
}

/** Lo que dice una vista bajo su nombre: su página y, si tiene, su filtro en palabras. */
export function describirVista(vista: Vista, paginas: readonly Pagina[], filtroEnPalabras: (f: Filtro) => string): string {
  const pagina = paginas.find((p) => p.id === vista.pagina);
  const donde = pagina ? pagina.nombre : "Página retirada";
  return vista.filtro.length ? `${donde}, con ${vista.filtro.map(filtroEnPalabras).join(" y ")}` : donde;
}

export type VistasGuardadasProps = {
  vistas: readonly Vista[];
  paginas: readonly Pagina[];
  activa?: string | null;
  abierto: boolean;
  onAbierto: (abierto: boolean) => void;
  /** Nombre propuesto para guardar lo que se está viendo. */
  sugerido: string;
  puedeGuardar: boolean;
  onGuardar?: (nombre: string) => void;
  onAbrir: (vista: Vista) => void;
  onQuitar?: (vista: Vista) => void;
  /** Dirección completa de una vista. Sin vista, la de lo que se está viendo. */
  enlaceDe: (vista: Vista | null) => string;
  filtroEnPalabras: (f: Filtro) => string;
  /**
   * Copia el enlace al portapapeles; rechaza si no pudo. La app pasa `copiarTexto`
   * (`lib/portapapeles`, que funciona en Electron); el visor, el suyo. Sin ella, el
   * panel muestra el enlace en un campo para copiarlo a mano.
   */
  copiar?: (texto: string) => Promise<void>;
};

type Aviso = { tipo: "copiado" } | { tipo: "manual"; enlace: string } | null;

export function VistasGuardadas(p: VistasGuardadasProps) {
  const id = useId();
  const boton = useRef<HTMLButtonElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const manual = useRef<HTMLInputElement>(null);
  const [nombre, setNombre] = useState(p.sugerido);
  const [aviso, setAviso] = useState<Aviso>(null);

  useEffect(() => {
    if (!p.abierto) return;
    setNombre(p.sugerido);
    setAviso(null);
    requestAnimationFrame(() => campo.current?.select());
  }, [p.abierto, p.sugerido]);

  useEffect(() => {
    if (aviso?.tipo === "manual") manual.current?.select();
  }, [aviso]);

  const cerrar = () => {
    p.onAbierto(false);
    boton.current?.focus();
  };

  const copiar = (vista: Vista | null) => {
    const enlace = p.enlaceDe(vista);
    if (!p.copiar) {
      setAviso({ tipo: "manual", enlace });
      return;
    }
    p.copiar(enlace).then(
      () => setAviso({ tipo: "copiado" }),
      () => setAviso({ tipo: "manual", enlace }),
    );
  };

  const guardar = (e: FormEvent) => {
    e.preventDefault();
    p.onGuardar?.(nombre.trim() || p.sugerido);
  };

  return (
    <div
      className="tb-vistas-marco"
      data-exportar="no"
      onKeyDown={(e) => {
        if (e.key === "Escape" && p.abierto) {
          e.stopPropagation();
          cerrar();
        }
      }}
    >
      <button
        ref={boton}
        type="button"
        className="tb-lector-boton"
        aria-expanded={p.abierto}
        aria-controls={`${id}-panel`}
        aria-label={p.vistas.length ? `Vistas (${p.vistas.length})` : "Vistas"}
        title="Vistas"
        onClick={() => p.onAbierto(!p.abierto)}
      >
        <Bookmark size={14} aria-hidden="true" />
        <span className="tb-lector-boton-txt">Vistas</span>
        {p.vistas.length ? <span className="tb-vistas-cuenta">{p.vistas.length}</span> : null}
      </button>
      {p.abierto ? (
        <div className="tb-vistas" id={`${id}-panel`} aria-label="Vistas guardadas">
          {p.vistas.length ? (
            <ul className="tb-vistas-lista">
              {p.vistas.map((v) => (
                <li key={v.id} className={`tb-vista${p.activa === v.id ? " is-activa" : ""}`}>
                  <button type="button" className="tb-vista-abrir" aria-current={p.activa === v.id ? "true" : undefined} onClick={() => p.onAbrir(v)}>
                    <strong>{v.nombre}</strong>
                    <small>{describirVista(v, p.paginas, p.filtroEnPalabras)}</small>
                  </button>
                  <button type="button" className="tb-vista-icono" aria-label={`Copiar el enlace de ${v.nombre}`} title="Copiar enlace" onClick={() => copiar(v)}>
                    <Link2 size={14} aria-hidden="true" />
                  </button>
                  {p.onQuitar ? (
                    <button type="button" className="tb-vista-icono" aria-label={`Quitar ${v.nombre}`} title="Quitar" onClick={() => p.onQuitar?.(v)}>
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="tb-vistas-vacio">Sin vistas guardadas</p>
          )}
          {p.puedeGuardar ? (
            <form className="tb-vistas-nueva" onSubmit={guardar}>
              <label htmlFor={`${id}-nombre`}>Guardar esta vista</label>
              <div>
                <input ref={campo} id={`${id}-nombre`} value={nombre} autoComplete="off" maxLength={80} onChange={(e) => setNombre(e.target.value)} />
                <button type="submit" className="tb-lector-boton is-principal">
                  Guardar
                </button>
              </div>
            </form>
          ) : (
            <button type="button" className="tb-lector-boton tb-vistas-copiar" onClick={() => copiar(null)}>
              <Link2 size={14} aria-hidden="true" />
              <span>Copiar el enlace de esta vista</span>
            </button>
          )}
          <div className="tb-vistas-aviso" role="status">
            {aviso?.tipo === "copiado" ? "Enlace copiado" : null}
            {aviso?.tipo === "manual" ? (
              <>
                <label htmlFor={`${id}-enlace`}>Copia el enlace</label>
                <input ref={manual} id={`${id}-enlace`} readOnly value={aviso.enlace} />
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Logos del tablero en el inspector sin selección: subir un PNG o JPEG (con el selector o soltándolo aquí), su texto
 * alternativo, su orden y quitarlo. Cada acción es un solo paso de deshacer; el archivo queda registrado en el
 * proyecto (`api/R/dashboard_tablero_imagenes.R`) y el documento lo cita por su id.
 *
 * Quitar un logo que usa un bloque, una escena o el patrón de lámina de un recorrido dice antes dónde se usa, porque
 * también sale de ahí (el motor no guarda un documento que cite una imagen que no es un logo).
 *
 * Un logo cuyo archivo ya no está en el proyecto lo dice en su fila y deja subirlo de nuevo en el mismo lugar: con él
 * roto el tablero no se publica.
 */

import { useEffect, useId, useLayoutEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";

import { apiTableroImagenes, apiTableroSubirImagen, urlImagenTablero, type ImagenDelTablero } from "../../../../../api/dashboardTablero";
import { getSession } from "../../../../../api/core";
import { Alert } from "../../../../../components/Alert";
import { Dialog } from "../../../../../components/Dialog";
import { causaDelError } from "../../../../../components/errorPresentation";
import { PulsoButton } from "../../../../../components/PulsoButton";
import { toast } from "../../../../../components/toasterStore";
import { formatoConteoDe } from "../../../../../lib/formatoNumero";
import { ArrowDown, ArrowUp, Image, ImageOff, Loader2, Trash2, Upload } from "../../../../../vendor/lucide-react";
import { editarDocumento } from "../../datos/editarDocumento";
import { DURACION_CON_ACCION } from "../../estado/avisos";
import { useTableroStore } from "../../estado/useTableroStore";
import {
  agregarLogos,
  causaDeArchivo,
  dataUriDeImagen,
  describirLogo,
  moverLogo,
  nombreDeLogo,
  quitarLogo,
  reemplazarLogo,
  tipoDeImagen,
  usosDelLogo,
  type UsoDeLogo,
} from "../../modelo/logos";
import type { Logo, Tablero } from "../../modelo/tipos";
import { CampoDeTexto } from "./CampoDeTexto";
import { SeccionDelInspector } from "./SeccionDelInspector";
import "./logos.css";

const TIPOS_ACEPTADOS = "image/png,image/jpeg,.png,.jpg,.jpeg";

/** Dónde se usa un logo, como lo lee el analista. */
export function textoDeUso(uso: UsoDeLogo): string {
  switch (uso.clase) {
    case "bloque":
      return `Página "${uso.pagina || "Página sin nombre"}": un bloque Imagen`;
    case "escena":
      return `Recorrido "${uso.recorrido || "Recorrido sin nombre"}": escena ${uso.numero}${uso.titular ? `, "${uso.titular}"` : ""}`;
    case "patron":
      return `Recorrido "${uso.recorrido || "Recorrido sin nombre"}": logo de la portada y de las demás escenas`;
  }
}

/** Qué pasa al quitarlo, con la concordancia de número. */
export function consecuenciaDeQuitar(usos: readonly UsoDeLogo[], logos: readonly Logo[], id: string): string {
  const partes: string[] = [];
  const sueltos = usos.filter((u) => u.clase !== "patron").length;
  if (sueltos) partes.push(sueltos === 1 ? "Ahí queda sin imagen." : "En todos esos lugares queda sin imagen.");
  if (usos.some((u) => u.clase === "patron")) {
    const otro = logos.find((l) => l.id !== id);
    partes.push(otro ? `Las escenas pasan a mostrar "${nombreDeLogo(logos, otro.id)}".` : "Las escenas quedan sin logo.");
  }
  return partes.join(" ");
}

type Falla = { archivo: string; causa: string };

/** Lee un archivo y lo registra en el proyecto. Lanza la causa, en llano, si no se puede. */
async function subirArchivo(archivo: File): Promise<ImagenDelTablero> {
  // El peso se mira antes de leer: un archivo enorme no llega a la memoria ni al motor.
  const previa = causaDeArchivo(archivo.size, "png");
  if (previa) throw new Error(previa);
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const tipo = tipoDeImagen(bytes);
  const causa = causaDeArchivo(bytes.length, tipo);
  if (causa || !tipo) throw new Error(causa ?? "");
  try {
    return await apiTableroSubirImagen(archivo.name, dataUriDeImagen(bytes, tipo));
  } catch (e) {
    throw new Error(causaDelError(e instanceof Error ? e.message : String(e)));
  }
}

const causaDe = (e: unknown) => (e instanceof Error && e.message.trim() ? e.message : "No se pudo subir.");

const llevaArchivos = (e: DragEvent) => [...e.dataTransfer.types].includes("Files");

/**
 * Lo que el motor sabe de cada imagen. Las que se subieron aquí se suman sin volver a preguntar, y van en una `ref`
 * porque el documento las cita en el mismo paso, antes de que un estado de React llegue a la pantalla.
 * `falta`: la lista se leyó y no la trae; sin lista (todavía no llega o no se pudo leer) no se da nada por perdido.
 */
function useImagenes(logos: readonly Logo[]) {
  const [lista, setLista] = useState<ReadonlyMap<string, ImagenDelTablero> | null>(null);
  const subidas = useRef(new Map<string, ImagenDelTablero>());
  const ids = logos.map((l) => l.id).join(",");
  const pendiente = ids !== "" && ids.split(",").some((id) => !subidas.current.has(id) && !lista?.has(id));
  useEffect(() => {
    if (!pendiente) return undefined;
    let vigente = true;
    apiTableroImagenes()
      .then((imagenes) => {
        if (vigente) setLista(new Map(imagenes.map((i) => [i.id, i])));
      })
      // Sin la lista se muestra la miniatura; si su archivo falta, lo dice el propio <img>.
      .catch(() => undefined);
    return () => {
      vigente = false;
    };
    // Se vuelve a leer solo cuando cambian los logos, no al llegar la lista.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);
  return {
    imagenDe: (id: string) => subidas.current.get(id) ?? lista?.get(id),
    falta: (id: string) => lista !== null && !lista.has(id) && !subidas.current.has(id),
    sumar: (i: ImagenDelTablero) => void subidas.current.set(i.id, i),
  };
}

/** Selector de archivo oculto con su botón o su zona por `label`; el foco del teclado cae en el propio campo. */
function CampoDeArchivo({ id, varios, deshabilitado, rotulo, alElegir }: { id: string; varios?: boolean; deshabilitado: boolean; rotulo: string; alElegir: (archivos: File[]) => void }) {
  const cambio = (e: ChangeEvent<HTMLInputElement>) => {
    const archivos = [...(e.target.files ?? [])];
    e.target.value = "";
    if (archivos.length) alElegir(archivos);
  };
  return <input id={id} type="file" accept={TIPOS_ACEPTADOS} multiple={varios} disabled={deshabilitado} aria-label={rotulo} className="pulso-sr-only" onChange={cambio} />;
}

type FilaProps = {
  logo: Logo;
  nombre: string;
  posicion: number;
  total: number;
  imagen: ImagenDelTablero | undefined;
  /** El archivo ya no está en el proyecto. */
  falta: boolean;
  /** Está, o no se sabe, pero la miniatura no se pudo mostrar. */
  rota: boolean;
  subiendo: boolean;
  alFallarLaImagen: () => void;
  alMover: (delta: -1 | 1) => void;
  alQuitar: () => void;
  alReemplazar: (archivo: File) => void;
};

function FilaDeLogo({ logo, nombre, posicion, total, imagen, falta, rota, subiendo, alFallarLaImagen, alMover, alQuitar, alReemplazar }: FilaProps) {
  const id = useId();
  const medidas = imagen?.ancho && imagen.alto ? `${imagen.ancho} × ${imagen.alto} px` : null;
  return (
    <li className="tablero-logo" data-estado={falta ? "falta" : "listo"} data-qa-geometry-member>
      <div className="tablero-logo-cab">
        <span className="tablero-logo-vista">
          {falta || rota ? <ImageOff size={18} aria-hidden="true" /> : <img src={urlImagenTablero(logo.id)} alt="" onError={alFallarLaImagen} />}
        </span>
        <span className="tablero-logo-textos">
          {falta ? (
            <span className="tablero-logo-falta">La imagen ya no está en el proyecto. El tablero no se publica hasta subirla de nuevo o quitarla.</span>
          ) : (
            <>
              <span className="tablero-logo-nombre" title={imagen?.nombre}>{imagen?.nombre || nombre}</span>
              {rota ? <small>La imagen no se pudo cargar.</small> : medidas ? <small>{medidas}</small> : null}
            </>
          )}
        </span>
        <span className="tablero-logo-acciones" role="group" aria-label={`Acciones de ${nombre}`}>
          <PulsoButton variant="icon" size="sm" data-mover="-1" aria-label={`Mover ${nombre} arriba`} ayuda="Mover arriba" disabled={posicion === 0} onClick={() => alMover(-1)}>
            <ArrowUp size={14} aria-hidden="true" />
          </PulsoButton>
          <PulsoButton variant="icon" size="sm" data-mover="1" aria-label={`Mover ${nombre} abajo`} ayuda="Mover abajo" disabled={posicion === total - 1} onClick={() => alMover(1)}>
            <ArrowDown size={14} aria-hidden="true" />
          </PulsoButton>
          <PulsoButton variant="icon" size="sm" intent="remove" aria-label={`Quitar ${nombre}`} ayuda="Quitar" onClick={alQuitar}>
            <Trash2 size={14} aria-hidden="true" />
          </PulsoButton>
        </span>
      </div>
      {falta ? (
        <span className="tablero-logo-reponer">
          <CampoDeArchivo id={id} deshabilitado={subiendo} rotulo={`Subir de nuevo ${nombre}`} alElegir={([a]) => alReemplazar(a)} />
          <label htmlFor={id} className="pulso-button pulso-button--secondary pulso-button--sm" aria-disabled={subiendo || undefined}>
            <Upload size={14} aria-hidden="true" />
            Subir de nuevo
          </label>
        </span>
      ) : null}
      <CampoDeTexto rotulo="Texto alternativo" valor={logo.alt} partida={`Logo ${posicion + 1}`} alCambiar={(t) => editarDocumento((d) => describirLogo(d, logo.id, t))} />
    </li>
  );
}

export function LogosDelTablero({ tablero }: { tablero: Tablero }) {
  const logos = tablero.identidad.logos;
  const imagenes = useImagenes(logos);
  const [subiendo, setSubiendo] = useState(0);
  const [errores, setErrores] = useState<Falla[]>([]);
  const [rotas, setRotas] = useState<ReadonlySet<string>>(new Set());
  const [encima, setEncima] = useState(false);
  // Lo que dice el aviso se fija al pedirlo: mientras se cierra, el documento ya no tiene el logo.
  const [aviso, setAviso] = useState<{ id: string; nombre: string; usos: UsoDeLogo[]; consecuencia: string } | null>(null);
  const [avisoAbierto, setAvisoAbierto] = useState(false);
  const idCampo = useId();
  const lista = useRef<HTMLUListElement | null>(null);
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  // Al reordenar, la fila cambia de lugar en el DOM y su botón puede apagarse: el foco vuelve a la misma fila.
  const enfocar = useRef<{ id: string; delta: -1 | 1 } | null>(null);
  useLayoutEffect(() => {
    const pedido = enfocar.current;
    if (!pedido) return;
    enfocar.current = null;
    const fila = lista.current?.children[logos.findIndex((l) => l.id === pedido.id)];
    const boton = (d: number) => fila?.querySelector<HTMLButtonElement>(`button[data-mover="${d}"]:not(:disabled)`);
    (boton(pedido.delta) ?? boton(-pedido.delta))?.focus();
  }, [logos]);

  /** Sube los archivos uno por uno y aplica los que entraron en un solo paso de deshacer. */
  const subir = async (archivos: readonly File[], aplicar: (d: Tablero, imagenes: readonly ImagenDelTablero[]) => Tablero) => {
    if (subiendo) return;
    setErrores([]);
    setSubiendo(archivos.length);
    const sesion = getSession();
    const listas: ImagenDelTablero[] = [];
    const fallas: Falla[] = [];
    for (const archivo of archivos) {
      try {
        listas.push(await subirArchivo(archivo));
      } catch (e) {
        fallas.push({ archivo: archivo.name, causa: causaDe(e) });
      }
    }
    // Otro proyecto se abrió mientras tanto: la imagen es de la sesión anterior y el documento nuevo no la cita.
    const vigente = useTableroStore.getState().documento;
    if (getSession() === sesion && vigente && listas.length) {
      const repetidas = listas.filter((i) => vigente.identidad.logos.some((l) => l.id === i.id));
      for (const i of listas) imagenes.sumar(i);
      setRotas((r) => new Set([...r].filter((id) => !listas.some((i) => i.id === id))));
      editarDocumento((d) => aplicar(d, listas));
      for (const i of repetidas) fallas.push({ archivo: i.nombre, causa: "Esa imagen ya está entre los logos." });
    }
    setSubiendo(0);
    setErrores(fallas);
    // El panel se cerró durante la subida: el error no se pierde.
    if (!montado.current) for (const f of fallas) toast.error(`No se subió "${f.archivo}"`, { detalle: f.causa });
  };

  const anadir = (archivos: readonly File[]) => void subir(archivos, (d, listas) => agregarLogos(d, listas.map((i) => ({ id: i.id, alt: "" }))));
  const reemplazar = (id: string, archivo: File) => void subir([archivo], (d, [i]) => reemplazarLogo(d, id, i.id));

  const quitar = (id: string) => {
    const nombre = nombreDeLogo(logos, id);
    setAvisoAbierto(false);
    editarDocumento((d) => quitarLogo(d, id));
    // Con el documento en conflicto el store no acepta cambios: no se anuncia lo que no pasó.
    if (useTableroStore.getState().documento?.identidad.logos.some((l) => l.id === id)) return;
    // La fila ya no está: el foco queda en el campo que sube otro.
    document.getElementById(idCampo)?.focus();
    toast.info(`"${nombre}" quitado de los logos`, { accion: { label: "Deshacer", onSelect: () => useTableroStore.getState().deshacer() }, duracion: DURACION_CON_ACCION });
  };
  const pedirQuitar = (id: string) => {
    const usos = usosDelLogo(tablero, id);
    if (!usos.length) {
      quitar(id);
      return;
    }
    setAviso({ id, nombre: nombreDeLogo(logos, id), usos, consecuencia: consecuenciaDeQuitar(usos, logos, id) });
    setAvisoAbierto(true);
  };

  return (
    <SeccionDelInspector icono={Image} titulo="Logos" resumen={logos.length ? formatoConteoDe(logos.length, "logo") : "Sin logos"}>
      <div
        className="tablero-logos"
        data-encima={encima ? "" : undefined}
        data-qa-geometry-group="tablero/inspector/logos"
        data-qa-geometry-contract="intrinsic"
        onDragOver={(e) => {
          if (!llevaArchivos(e)) return;
          e.preventDefault();
          if (!subiendo) setEncima(true);
        }}
        onDragLeave={(e) => {
          if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) setEncima(false);
        }}
        onDrop={(e) => {
          if (!llevaArchivos(e)) return;
          e.preventDefault();
          setEncima(false);
          const archivos = [...e.dataTransfer.files];
          if (archivos.length) anadir(archivos);
        }}
      >
        <p className="tablero-insp-nota">{logos.length ? "Todos salen en la cabecera del tablero publicado." : "Sin logos. Los que se suban salen en la cabecera del tablero publicado."}</p>
        {logos.length ? (
          <ul ref={lista} className="tablero-logos-lista" aria-label="Logos del tablero" data-qa-geometry-group="tablero/inspector/logos/lista" data-qa-geometry-contract="intrinsic">
            {logos.map((l, i) => (
              <FilaDeLogo
                key={l.id}
                logo={l}
                nombre={nombreDeLogo(logos, l.id)}
                posicion={i}
                total={logos.length}
                imagen={imagenes.imagenDe(l.id)}
                falta={imagenes.falta(l.id)}
                rota={rotas.has(l.id)}
                subiendo={subiendo > 0}
                alFallarLaImagen={() => setRotas((r) => new Set([...r, l.id]))}
                alMover={(delta) => {
                  enfocar.current = { id: l.id, delta };
                  editarDocumento((d) => moverLogo(d, l.id, delta));
                }}
                alQuitar={() => pedirQuitar(l.id)}
                alReemplazar={(a) => reemplazar(l.id, a)}
              />
            ))}
          </ul>
        ) : null}
        {errores.length ? (
          <div role="alert">
            <Alert kind="error">
              {errores.map((e) => (
                <span key={`${e.archivo}:${e.causa}`} className="tablero-logos-error">{`"${e.archivo}": ${e.causa}`}</span>
              ))}
            </Alert>
          </div>
        ) : null}
        <div className="tablero-logos-subir">
          <CampoDeArchivo id={idCampo} varios deshabilitado={subiendo > 0} rotulo="Subir logo, PNG o JPEG de hasta 1 MB" alElegir={anadir} />
          <label htmlFor={idCampo} className="tablero-logos-zona" aria-disabled={subiendo > 0 || undefined} data-qa-geometry-member>
            {subiendo ? <Loader2 size={16} className="pulso-spin" aria-hidden="true" /> : <Upload size={16} aria-hidden="true" />}
            <span className="tablero-logos-zona-textos" role="status">
              <b>{subiendo ? (subiendo === 1 ? "Subiendo el logo" : `Subiendo ${subiendo} logos`) : "Subir logo"}</b>
              <small>PNG o JPEG, hasta 1 MB. También se puede soltar aquí.</small>
            </span>
          </label>
        </div>
      </div>
      <Dialog
        open={avisoAbierto}
        onOpenChange={setAvisoAbierto}
        size="sm"
        tono="aviso"
        title={aviso ? `Quitar "${aviso.nombre}"` : "Quitar el logo"}
        closeLabel="Cerrar el aviso"
        returnFocusTo={`[id="${idCampo}"]`}
        footer={(
          <>
            <PulsoButton variant="secondary" size="sm" onClick={() => setAvisoAbierto(false)}>Cancelar</PulsoButton>
            <PulsoButton variant="danger" confirm size="sm" onClick={() => { if (aviso) quitar(aviso.id); }}>Quitar el logo</PulsoButton>
          </>
        )}
      >
        <div className="tablero-logos-usos">
          <p>El logo se usa en:</p>
          <ul aria-label="Dónde se usa el logo">
            {aviso?.usos.map((u) => (
              <li key={`${u.clase}:${u.id}`}>{textoDeUso(u)}</li>
            ))}
          </ul>
          <p>{aviso?.consecuencia}</p>
        </div>
      </Dialog>
    </SeccionDelInspector>
  );
}

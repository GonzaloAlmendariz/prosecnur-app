// Analítica › Indicadores (ADR 0153 §8, etapas F2.1 y F2.2): ocupa el lugar
// de Dimensiones en el riel. La cabecera lleva las vistas Catálogo, Matriz y
// Análisis; solo el Catálogo está construido y las otras dos dicen que aún no
// están (C3: su vacío vive en su propio contenedor).
//
// Todo lo abierto vive en la dirección: la ficha (`?panel=ficha-indicador`),
// la galería de tipos (`?panel=nuevo-indicador`) y el constructor
// (`?panel=constructor-indicador`), con el indicador en `foco`.

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import type { Indicador, TipoIndicador } from "../../../api/indicadores";
import { Alert } from "../../../components/Alert";
import { CargaDeBloque } from "../../../components/CargaDeBloque";
import { EstadoVacio } from "../../../components/EstadoVacio";
import { MesaDePestana } from "../../../components/procesamiento/MesaDePestana";
import { PanelDeMesa } from "../../../components/procesamiento/PanelDeMesa";
import type { EstadoDePestana } from "../../../components/procesamiento/CabeceraDePestana";
import { PulsoButton } from "../../../components/PulsoButton";
import { ErrorBlock } from "../../../components/States";
import { toast } from "../../../components/toasterStore";
import { conNivel } from "../../../lib/navegacion/direccion";
import { searchConPanel, searchSinPanel, usePanelDireccionable } from "../../../lib/navegacion/paneles";
import { useDireccion } from "../../../lib/navegacion/useDireccion";
import { useSession } from "../../../lib/SessionContext";
import { Gauge } from "../../../vendor/lucide-react";
import {
  PANEL_ANALISIS_INDICADORES,
  PANEL_CONSTRUCTOR_INDICADOR,
  PANEL_FICHA_INDICADOR,
  PANEL_MATRIZ_INDICADORES,
  PANEL_NUEVO_INDICADOR,
} from "../panelesAnalitica";
import { VistaAnalisis } from "./analisis/VistaAnalisis";
import { VistaMatriz } from "./VistaMatriz";
import { useAnaliticaStore } from "../store";
import {
  borradorDesdeIndicador,
  borradorDuplicado,
  borradorNuevo,
  faltaEnBorrador,
  type AtajoDelBorrador,
} from "./borrador";
import {
  agregarDimension,
  bloqueosParaBorrar,
  contenidoSinDimension,
  contenidoSinIndicador,
  renombrarDimension,
  sePuedeQuitar,
} from "./borradorAlDocumento";
import { CabeceraDeIndicadores, cifrasDeIndicadores } from "./CabeceraDeIndicadores";
import { CatalogoDeIndicadores } from "./CatalogoDeIndicadores";
import { ConstructorDeIndicador } from "./ConstructorDeIndicador";
import { FichaDeIndicador } from "./FichaDeIndicador";
import { GaleriaDeIndicadores } from "./GaleriaDeIndicadores";
import {
  avisosDe,
  columnasDelIndicador,
  corteInicial,
  filtrarGrupos,
  gruposDelCatalogo,
  nivelDelEstudio,
  usosConDestino,
  type UsoQueCuenta,
  type VistaDeIndicadores,
} from "./modeloDeIndicadores";
import { hayCambios, useIndicadoresStore, type CifraLeida } from "./store";
import { dependientesDe } from "./preguntasDeLaBase";
import { ConfirmarDescarte } from "./ConfirmarDescarte";
import { escribirDesdeElCatalogo, guardarBorrador } from "./useEscrituraDeIndicadores";
import { useVistaPrevia } from "./useVistaPrevia";
import { useEtiquetasDeLaBase } from "./useEtiquetasDeLaBase";
import { refrescarCifras, useIndicadoresDeLaBase } from "./useIndicadoresDeLaBase";
import "./indicadores.css";
import "./constructor.css";

function errorDe(leida: CifraLeida | undefined): string | null {
  return leida?.fase === "error" ? leida.mensaje : null;
}

export function PestanaIndicadores() {
  const { state } = useSession();
  const base = typeof state?.active_base === "string" && state.active_base.trim() ? state.active_base : null;
  const { releer } = useIndicadoresDeLaBase(base);
  const { etiquetas, cortes, preguntas, publico } = useEtiquetasDeLaBase(base);
  useVistaPrevia(base, preguntas);
  const crucesDelEstudio = useAnaliticaStore((s) => s.config.cruces.cruces_vars);
  const preguntasDeCorte = [...(publico ? [publico] : []), ...crucesDelEstudio.map((c) => c.name)];

  const lectura = useIndicadoresStore((s) => s.lectura);
  const cifras = useIndicadoresStore((s) => s.cifras);
  const usosLeidos = useIndicadoresStore((s) => s.usos);
  const busqueda = useIndicadoresStore((s) => s.busqueda);
  const setBusqueda = useIndicadoresStore((s) => s.setBusqueda);
  const filtro = useIndicadoresStore((s) => s.filtro);
  const setFiltro = useIndicadoresStore((s) => s.setFiltro);
  const cortesElegidos = useIndicadoresStore((s) => s.corte);
  const setCorte = useIndicadoresStore((s) => s.setCorte);
  const borrador = useIndicadoresStore((s) => s.borrador);
  const guardado = useIndicadoresStore((s) => s.guardado);
  const abrirBorrador = useIndicadoresStore((s) => s.abrirBorrador);
  const vistaPrevia = useIndicadoresStore((s) => s.vistaPrevia);
  const borradorOriginal = useIndicadoresStore((s) => s.borradorOriginal);
  const conCambios = hayCambios(borrador, borradorOriginal);
  const [confirmando, setConfirmando] = useState(false);
  const dimensionNueva = useIndicadoresStore((s) => s.dimensionNueva);
  const setDimensionNueva = useIndicadoresStore((s) => s.setDimensionNueva);
  const borrando = useIndicadoresStore((s) => s.borrando);
  const setBorrando = useIndicadoresStore((s) => s.setBorrando);
  const [escribiendo, setEscribiendo] = useState(false);
  const [enfocar, setEnfocar] = useState<string | null>(null);

  const location = useLocation();
  const navigate = useNavigate();
  const panel = usePanelDireccionable(PANEL_FICHA_INDICADOR);
  const constructor = usePanelDireccionable(PANEL_CONSTRUCTOR_INDICADOR);
  // La vista de la pestaña se dirige como el panel que ocupa la mesa: sin panel de vista, Catálogo.
  const panelMatriz = usePanelDireccionable(PANEL_MATRIZ_INDICADORES);
  const panelAnalisis = usePanelDireccionable(PANEL_ANALISIS_INDICADORES);
  const vista: VistaDeIndicadores = panelMatriz.abierto ? "matriz" : panelAnalisis.abierto ? "analisis" : "catalogo";
  const foco = useDireccion()?.foco ?? null;

  const doc = lectura.fase === "lista" ? lectura.doc : null;
  const inds = useMemo<Indicador[]>(() => doc?.indicadores ?? [], [doc]);
  const dims = useMemo(() => doc?.dimensiones ?? [], [doc]);
  const porId = useMemo(() => new Map(inds.map((i) => [i.id, i])), [inds]);
  const avisos = useMemo(() => {
    const out = new Map<string, string[]>();
    for (const ind of inds) {
      const leida = cifras[ind.id];
      out.set(ind.id, avisosDe(ind, leida?.fase === "lista" ? leida.resumen : null, errorDe(leida)));
    }
    return out;
  }, [inds, cifras]);
  const usos = useMemo(() => {
    const out = new Map<string, UsoQueCuenta[] | null>();
    for (const ind of inds) {
      const u = usosLeidos[ind.id];
      out.set(ind.id, u ? usosConDestino(u, inds) : null);
    }
    return out;
  }, [inds, usosLeidos]);
  const grupos = useMemo(() => gruposDelCatalogo(dims, inds), [dims, inds]);
  const visibles = useMemo(
    () => filtrarGrupos(grupos, busqueda, filtro, (id) => ({ avisos: avisos.get(id)?.length ?? 0, usos: usos.get(id)?.length ?? null })),
    [grupos, busqueda, filtro, avisos, usos],
  );

  const elegido = panel.abierto && foco ? porId.get(foco) ?? null : null;
  const primeroVisible = visibles.flatMap((g) => g.filas)[0]?.indicador ?? null;
  // Cada elección con el ratón: a lo angosto la mesa apila catálogo y ficha, y la ficha queda bajo la lista.
  const [pedidoDeFicha, setPedidoDeFicha] = useState(0);
  const mesa = useRef<HTMLDivElement>(null);
  const elegir = (id: string, origen: "puntero" | "teclado") => {
    navigate({ pathname: location.pathname, search: searchConPanel(conNivel(location.search, "foco", id), PANEL_FICHA_INDICADOR) }, { replace: true });
    if (origen === "puntero") setPedidoDeFicha((n) => n + 1);
  };
  // Auditoría R10: con catálogo y sin indicador en la dirección, la pestaña abre el primero en lugar de una
  // ficha vacía. Una sola vez por montaje: si el usuario cierra la ficha, queda cerrada.
  const abrioElPrimero = useRef(false);
  useEffect(() => {
    if (abrioElPrimero.current || !primeroVisible) return;
    abrioElPrimero.current = true;
    if (!foco && !panel.abierto) elegir(primeroVisible.id, "teclado");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primeroVisible]);
  useEffect(() => {
    if (pedidoDeFicha === 0) return;
    const catalogo = mesa.current?.querySelector<HTMLElement>(".pulso-panel-de-mesa--indicadores-catalogo");
    const ficha = mesa.current?.querySelector<HTMLElement>(".ind-ficha-columna");
    if (!catalogo || !ficha) return;
    if (ficha.getBoundingClientRect().top >= catalogo.getBoundingClientRect().bottom - 1) ficha.scrollIntoView?.({ block: "start" });
  }, [pedidoDeFicha]);
  const cerrar = () => {
    navigate({ pathname: location.pathname, search: conNivel(searchSinPanel(location.search, PANEL_FICHA_INDICADOR), "foco", null) }, { replace: true });
  };

  const setVista = (v: VistaDeIndicadores) => {
    const sinFoco = conNivel(location.search, "foco", null);
    const search = v === "matriz"
      ? searchConPanel(sinFoco, PANEL_MATRIZ_INDICADORES)
      : v === "analisis"
        ? searchConPanel(sinFoco, PANEL_ANALISIS_INDICADORES)
        : searchSinPanel(sinFoco, panelMatriz.abierto ? PANEL_MATRIZ_INDICADORES : PANEL_ANALISIS_INDICADORES);
    navigate({ pathname: location.pathname, search }, { replace: true });
  };
  const elegirAnalisis = (id: string | null) => {
    navigate({ pathname: location.pathname, search: conNivel(searchConPanel(location.search, PANEL_ANALISIS_INDICADORES), "foco", id) }, { replace: true });
  };
  const irAlConstructor = (id: string) => {
    navigate({ pathname: location.pathname, search: searchConPanel(conNivel(location.search, "foco", id), PANEL_CONSTRUCTOR_INDICADOR) }, { replace: true });
  };
  const abrirGaleria = () => {
    if (!dims.some((d) => d.id === dimensionNueva)) setDimensionNueva(elegido?.dimension ?? dims[0]?.id ?? null);
    navigate({ pathname: location.pathname, search: searchConPanel(location.search, PANEL_NUEVO_INDICADOR) }, { replace: true });
  };
  const crear = (tipo: TipoIndicador, atajo: AtajoDelBorrador | null) => {
    const b = borradorNuevo(tipo, dimensionNueva, inds, atajo);
    abrirBorrador(b);
    irAlConstructor(b.id);
  };
  // Duplicar abre la copia en el constructor; no se escribe nada hasta "Listo".
  const duplicar = (ind: Indicador) => {
    const b = borradorDuplicado(ind, inds);
    abrirBorrador(b);
    irAlConstructor(b.id);
  };

  // El constructor abre el borrador del indicador que dice la dirección. Si había otro con cambios, se dice
  // que se descartan: nunca en silencio.
  const enConstructor = constructor.abierto && foco !== null;
  useEffect(() => {
    if (!enConstructor || !doc || !foco) return;
    const st = useIndicadoresStore.getState();
    if (st.borrador?.id === foco) return;
    const ind = doc.indicadores.find((i) => i.id === foco);
    if (!ind) return;
    if (st.borrador && hayCambios(st.borrador, st.borradorOriginal)) {
      toast.aviso(`Se descartaron los cambios sin guardar de "${st.borrador.nombre}".`);
    }
    abrirBorrador(borradorDesdeIndicador(ind, doc.indicadores));
  }, [enConstructor, foco, doc, abrirBorrador]);

  // Cerrar la ventana con cambios sin guardar pide confirmación al navegador.
  useEffect(() => {
    if (!conCambios) return undefined;
    const avisar = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [conCambios]);

  /** Sale del constructor: a la ficha del indicador si existe en el documento; si no, al catálogo. */
  const salirDelConstructor = (id: string | null) => {
    const st = useIndicadoresStore.getState();
    const existe = id !== null && st.lectura.fase === "lista" && st.lectura.doc.indicadores.some((i) => i.id === id);
    abrirBorrador(null);
    setConfirmando(false);
    const sinConstructor = searchSinPanel(location.search, PANEL_CONSTRUCTOR_INDICADOR);
    navigate({
      pathname: location.pathname,
      search: existe && id ? searchConPanel(conNivel(sinConstructor, "foco", id), PANEL_FICHA_INDICADOR) : conNivel(sinConstructor, "foco", null),
    }, { replace: true });
  };

  const cancelar = () => {
    const st = useIndicadoresStore.getState();
    if (hayCambios(st.borrador, st.borradorOriginal)) {
      setConfirmando(true);
      return;
    }
    salirDelConstructor(st.borrador?.nuevo ? null : st.borrador?.id ?? null);
  };

  const listo = async () => {
    if (!base) return;
    const st = useIndicadoresStore.getState();
    const b = st.borrador;
    if (!b) return;
    if (!hayCambios(b, st.borradorOriginal)) {
      salirDelConstructor(b.id);
      return;
    }
    const guardado = await guardarBorrador(base, preguntas);
    if (!guardado) return;
    salirDelConstructor(b.id);
    toast.info(b.nuevo ? "Indicador creado." : "Cambios guardados.");
    // Un índice cambia si cambia un componente: se vuelven a pedir todas las cifras.
    void refrescarCifras(base, guardado.indicadores.map((i) => i.id));
  };

  const borrar = async (id: string) => {
    if (!base) return;
    setEscribiendo(true);
    const r = await escribirDesdeElCatalogo(base, (d) => contenidoSinIndicador(d, id));
    setEscribiendo(false);
    if (!r) return;
    setBorrando(null);
    cerrar();
    toast.info("Indicador borrado.");
  };

  const nivel = nivelDelEstudio(dims);
  const edicionDeDimensiones = base && doc ? {
    nivel,
    onAgregar: () => {
      const r = agregarDimension(doc);
      if (r.ya) {
        toast.aviso(`Ya hay una ${nivel.toLocaleLowerCase("es-PE")} sin nombre en la tabla: falta su nombre antes de agregar otra.`);
        setEnfocar(r.id);
        return;
      }
      void escribirDesdeElCatalogo(base, () => r.contenido).then((d) => {
        if (d) setEnfocar(r.id);
      });
    },
    onRenombrar: async (id: string, nombre: string) => {
      const vigente = useIndicadoresStore.getState().lectura;
      if (vigente.fase !== "lista") return false;
      const r = renombrarDimension(vigente.doc, id, nombre);
      if (!r.ok) {
        if (r.motivo === "repetido") toast.aviso(`Ya existe "${r.nombre}"; el nombre no se cambió.`);
        return r.motivo === "igual";
      }
      return (await escribirDesdeElCatalogo(base, () => r.contenido)) !== null;
    },
    sePuedeQuitar: (id: string) => sePuedeQuitar(doc, id),
    onQuitar: (id: string) => {
      void escribirDesdeElCatalogo(base, (d) => contenidoSinDimension(d, id));
    },
  } : undefined;

  useEffect(() => {
    if (!enfocar) return;
    const campo = document.getElementById(`ind-dimension-${enfocar}`);
    if (!(campo instanceof HTMLInputElement)) return;
    campo.scrollIntoView?.({ block: "center" });
    campo.focus();
    campo.select();
    setEnfocar(null);
  }, [enfocar, doc]);

  const cifrasPendientes = inds.some((i) => !cifras[i.id] || cifras[i.id].fase === "cargando" || usosLeidos[i.id] === undefined);
  const estado: EstadoDePestana | null = lectura.fase === "error"
    ? { tono: "bloqueado", texto: "Sin leer" }
    : !doc || cifrasPendientes
      ? null
      : inds.some((i) => (avisos.get(i.id)?.length ?? 0) > 0)
        ? { tono: "atencion", texto: "Con avisos" }
        : { tono: "listo", texto: "Al día" };

  const cabecera = (
    <CabeceraDeIndicadores
      cifras={doc ? cifrasDeIndicadores(dims, inds) : []}
      estado={estado}
      vista={vista}
      onVista={setVista}
      onNuevo={doc ? abrirGaleria : undefined}
    />
  );

  const galeria = doc ? (
    <GaleriaDeIndicadores dims={dims} dimension={dimensionNueva} nivel={nivel} onDimension={setDimensionNueva} onCrear={crear} />
  ) : null;

  if (!base) {
    return (
      <div className="ind-superficie" data-audit-ready="analitica-indicadores">
        <EstadoVacio icono={<Gauge size={18} />} titulo="Sin base activa" />
      </div>
    );
  }
  if (lectura.fase === "cargando") return <CargaDeBloque label="Leyendo los indicadores" />;
  if (lectura.fase === "error") {
    return (
      <div className="ind-superficie" data-audit-ready="analitica-indicadores">
        <ErrorBlock
          label="No se pudieron leer los indicadores"
          detail={lectura.mensaje}
          queda="Las definiciones guardadas siguen en el proyecto."
          variante="enmarcado"
          acciones={<PulsoButton variant="secondary" onClick={releer}>Volver a leer</PulsoButton>}
        />
      </div>
    );
  }

  // Un borrador con cambios que quedó abierto al salir de la pestaña se ofrece aquí: nada se pierde en silencio.
  const pendiente = !enConstructor && borrador && conCambios ? (
    <Alert
      kind="warn"
      acciones={(
        <>
          <PulsoButton variant="secondary" size="sm" onClick={() => irAlConstructor(borrador.id)}>Volver al indicador</PulsoButton>
          <PulsoButton variant="secondary" size="sm" onClick={() => abrirBorrador(null)}>Descartar</PulsoButton>
        </>
      )}
    >
      Cambios sin guardar en "{borrador.nombre.trim() || "el indicador nuevo"}".
    </Alert>
  ) : null;
  const migracion = doc?.migracion;
  const avisosDeMigracion = migracion && (migracion.error || migracion.avisos.length) ? (
    <Alert kind={migracion.error ? "error" : "warn"}>
      {migracion.error
        ? `Las dimensiones no se pudieron pasar a indicadores: ${migracion.error}`
        : `Al pasar las dimensiones a indicadores: ${migracion.avisos.join(" ")}`}
    </Alert>
  ) : undefined;

  if (enConstructor && borrador && borrador.id === foco && doc) {
    const guardadoInd = porId.get(borrador.id) ?? null;
    const corteDelConstructor = cortesElegidos[base] && cortes.some((c) => c.variable === cortesElegidos[base])
      ? cortesElegidos[base]
      : corteInicial(cortes, preguntasDeCorte, guardadoInd ? columnasDelIndicador(guardadoInd) : []);
    return (
      <>
      <ConstructorDeIndicador
        base={base}
        borrador={borrador}
        guardado={guardado}
        vista={vistaPrevia}
        conCambios={conCambios}
        doc={inds}
        dims={dims}
        preguntas={preguntas}
        etiquetas={etiquetas}
        cortes={cortes}
        corte={corteDelConstructor}
        onCorte={(v) => setCorte(base, v)}
        onCancelar={cancelar}
        onListo={() => void listo()}
        onDuplicar={() => {
          const ind = porId.get(borrador.id);
          if (ind) duplicar(ind);
        }}
      />
      <ConfirmarDescarte
        abierto={confirmando}
        nuevo={borrador.nuevo}
        nombre={borrador.nombre.trim()}
        onSeguir={() => setConfirmando(false)}
        onDescartar={() => salirDelConstructor(borrador.nuevo ? null : borrador.id)}
      />
      </>
    );
  }

  if (vista === "matriz") {
    return (
      <div className="ind-superficie" data-audit-ready={cifrasPendientes ? false : "analitica-indicadores"}>
        <div className="pulso-mesa-pestana-superficie">
          <div className="pulso-mesa-pestana-marco">
            {cabecera}
            {/* C3 y C4: la matriz ocupa el alto de la mesa y su cuerpo es el dueño del desplazamiento. */}
            <div className="ind-vista-unica" data-qa-geometry-group="analitica/indicadores-vista" data-qa-geometry-contract="intrinsic">
              <VistaMatriz dims={dims} inds={inds} cifras={cifras} etiquetas={etiquetas} />
            </div>
          </div>
        </div>
        {galeria}
      </div>
    );
  }

  if (vista === "analisis") {
    return (
      <>
        <VistaAnalisis
          base={base}
          cabecera={cabecera}
          inds={inds}
          etiquetas={etiquetas}
          cortes={cortes}
          corteInicial={corteInicial(cortes, preguntasDeCorte, [])}
          elegido={foco}
          onElegir={elegirAnalisis}
        />
        {galeria}
      </>
    );
  }

  const corteGuardado = cortesElegidos[base];
  const corte = corteGuardado && cortes.some((c) => c.variable === corteGuardado)
    ? corteGuardado
    : elegido
      ? corteInicial(cortes, preguntasDeCorte, columnasDelIndicador(elegido))
      : null;

  return (
    <div ref={mesa} className="ind-superficie" data-audit-ready={cifrasPendientes ? false : "analitica-indicadores"}>
      <MesaDePestana grupo="analitica/indicadores" columnas={2} cabecera={cabecera} avisos={pendiente || avisosDeMigracion ? <>{pendiente}{avisosDeMigracion}</> : undefined}>
        <CatalogoDeIndicadores
          grupos={visibles}
          total={inds.length}
          cifras={cifras}
          usos={(id) => usos.get(id)?.length ?? null}
          elegido={elegido?.id ?? null}
          onElegir={elegir}
          busqueda={busqueda}
          onBuscar={setBusqueda}
          filtro={filtro}
          onFiltrar={setFiltro}
          dimensiones={edicionDeDimensiones}
        />
        <div
          className="pulso-mesa-pestana-pila ind-ficha-columna"
          data-qa-geometry-group="analitica/indicadores-pila"
          data-qa-geometry-contract="intrinsic"
          {...panel.props}
        >
          {elegido ? (
            <FichaDeIndicador
              key={elegido.id}
              base={base}
              ind={elegido}
              dimension={dims.find((d) => d.id === elegido.dimension)?.nombre || null}
              porId={porId}
              leida={cifras[elegido.id]}
              usos={usos.get(elegido.id) ?? null}
              avisos={avisos.get(elegido.id) ?? []}
              etiquetas={etiquetas}
              cortes={cortes}
              corte={corte}
              onCorte={(v) => setCorte(base, v)}
              onCerrar={cerrar}
              acciones={{
                onEditar: () => irAlConstructor(elegido.id),
                onDuplicar: () => duplicar(elegido),
                bloqueos: doc ? bloqueosParaBorrar(elegido, doc, usosLeidos[elegido.id] ?? null, dependientesDe(elegido.id, inds)) : [],
                confirmando: borrando === elegido.id,
                ocupado: escribiendo,
                onPedirBorrar: () => setBorrando(elegido.id),
                onBorrar: () => void borrar(elegido.id),
                onCancelarBorrar: () => setBorrando(null),
              }}
            />
          ) : (
            <PanelDeMesa zona="indicadores-ficha" titulo="Ficha">
              {/* P11 (2026-12-08): el vacío ofrece abrir el primero del catálogo en vez de quedar en blanco. */}
              <EstadoVacio
                tamano="normal"
                icono={<Gauge size={18} />}
                titulo="Sin indicador seleccionado"
                descripcion={primeroVisible ? "La ficha muestra la definición, la cifra por corte y las láminas que lo usan." : undefined}
                accion={primeroVisible ? (
                  <PulsoButton variant="secondary" size="sm" onClick={() => elegir(primeroVisible.id, "puntero")}>
                    Abrir {primeroVisible.nombre}
                  </PulsoButton>
                ) : undefined}
              />
            </PanelDeMesa>
          )}
        </div>
      </MesaDePestana>
      {galeria}
    </div>
  );
}

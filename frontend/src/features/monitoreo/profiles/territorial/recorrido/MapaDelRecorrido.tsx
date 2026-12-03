import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { EncuadreLienzo, UtilLienzo } from "../../../../hojasRuta/mapa/lienzo/LienzoMapa";
import type { Caja } from "../../../../hojasRuta/mapa/lienzo/camara";
import { dibujarFondoDistrito } from "../../../../hojasRuta/mapa/territorio/dibujoVistaDistrito";
import type { CasoDeUmpConGps } from "../../../../../api/monitoreoCasosUmp";
import { normalizeRouteBlockCode } from "../../../routeCoverageModel";
import { fmt, rotuloDeAplicador } from "../rotulos";
import type { EstadoDeUmp } from "../avance/faltanteModel";
import type { FilaDeUmpAvance } from "../avance/umpsModel";
import { rotuloDeSexo } from "../avance/fichaUmpModel";
import { LienzoMonitoreo, type PincelDelLienzo } from "../lienzo/LienzoMonitoreo";
import type { ColoresDelRecorrido } from "../lienzo/colores";
import { cajaQueAbarca, conMargen, proyectarPunto } from "../lienzo/geometria";
import { limiteQueAbarca } from "../lienzo/camaraQueAcompana";
import {
  dibujarFondoDelCampo,
  dibujarManzanasDeLaRuta,
  dibujarManzanasDeLaUmp,
  dibujarMarcadoresDeCaso,
  dibujarMarcadoresDeUmp,
  dibujarRotulosDeManzana,
  dibujarRotulosDelCampo,
  dibujarTramos,
  type AnimacionDeLlegadas,
  type MarcadorDeCaso,
  type PuntoDeTramo,
  type RotuloDeDistrito,
} from "./dibujoRecorrido";
import type { VistaDeManzana } from "../avance/exploracionModel";
import {
  ROTULO_DE_ESTADO_DE_UMP,
  ROTULO_DE_ESTADO_EN_CAPA,
  cuandoDeCaso,
  estadoEnCapa,
  tonoDelDistrito,
  formaDeCaso,
  grupoDeEdad,
  hayCasosSinGrupoDeEdad,
  rotuloDeManzana,
  type DistritoDelCampo,
  type EstadoEnCapa,
  type GrupoDeEdad,
  type NivelDelRecorrido,
} from "./modeloRecorrido";
import { claveCortaDelUmbral, type AtrasoPorDistrito } from "../avance/atrasoDeAvance";
import type { CartografiaDelRecorrido } from "./useCartografiaDelRecorrido";
import { textoDeDistritos, type CiudadDelRecorrido } from "./ciudadesDelRecorrido";
import { encuadreDelNivel, FRANJAS_DEL_RECORRIDO, franjasMedidas, PAD_DE_SEGUIR, PAD_DEL_NIVEL, siguienteVisita, type VisitaDeNivel } from "./encuadreDelNivel";
import { useRecorrido, type CapaDeUmp } from "./store";

const ESTADOS: readonly EstadoDeUmp[] = ["completa", "subsanada", "pendiente"];
const ESTADOS_DE_CASO: readonly EstadoEnCapa[] = ["cuenta", "observacion", "no-cuenta", "anulado"];

/** Lo que el mapa necesita del nivel UMP; `null` en el campo y en el distrito. */
export type UmpEnElMapa = {
  ump: string;
  enUsoReemplazo: boolean;
  manzana: string;
  /** Los casos de la vista elegida que ya llegaron en la reproducción, con GPS o sin él. */
  visibles: readonly CasoDeUmpConGps[];
  /** Los de la vista, para el encuadre (los cercanos a su manzana). */
  deLaVista: readonly CasoDeUmpConGps[];
  distancias: ReadonlyMap<string, number | null>;
  aplicadores: readonly string[];
  grupos: readonly GrupoDeEdad[];
  elegido: string | null;
  claveDeVista: string;
  /** Las manzanas que la UMP usó (con formularios): la otra sólo se dibuja si se usó. */
  vistas: readonly VistaDeManzana[];
  listo: boolean;
  /** Sube al terminar la reproducción: la cámara vuelve a encuadrar la UMP. */
  vuelta: number;
  animacion: AnimacionDeLlegadas | null;
  /** Caja pedida desde una flecha o la lista: la cámara va a ella. */
  irA: { caja: Caja; clave: string } | null;
  onElegir: (id: string) => void;
  onIr: (caso: CasoDeUmpConGps) => void;
};

function colorDeUmp(colores: ColoresDelRecorrido, estado: EstadoDeUmp): string {
  return colores.ump[estado];
}

function colorDeCaso(colores: ColoresDelRecorrido, caso: CasoDeUmpConGps, capa: CapaDeUmp, aplicadores: readonly string[], grupos: readonly GrupoDeEdad[]): string {
  if (capa === "estado") {
    const estado = estadoEnCapa(caso);
    return estado === "cuenta" ? colores.caso.cuenta : estado === "observacion" ? colores.caso.observacion : estado === "anulado" ? colores.caso.anulado : colores.caso.noCuenta;
  }
  if (capa === "cuota") {
    const grupo = grupoDeEdad(caso.edad, grupos);
    return grupo >= 0 ? colores.edades[grupo % colores.edades.length] : colores.sinDato;
  }
  const indice = Math.max(0, aplicadores.indexOf(caso.aplicador || "Sin aplicador"));
  return colores.encuestadores[indice % colores.encuestadores.length];
}

/**
 * El lienzo de Recorrido por GPS con sus tres niveles. La miga dice dónde se
 * está y cada nivel anterior es un botón que vuelve; en el distrito la miga
 * lleva el selector del distrito.
 */
export function MapaDelRecorrido({
  nivel,
  distritos,
  ciudades = [],
  ciudad = null,
  onCiudad,
  distritoActual,
  filas,
  cartografia,
  ump,
  totalDeUmp,
  conOcurrencias = false,
  atraso = null,
  onNivel,
  alPintar,
}: {
  nivel: NivelDelRecorrido;
  /** Los distritos que se miran: los de la ciudad elegida, o todos con una sola ciudad. */
  distritos: readonly DistritoDelCampo[];
  /** Las ciudades del campo; con dos o más, la miga elige la ciudad. */
  ciudades?: readonly CiudadDelRecorrido[];
  ciudad?: CiudadDelRecorrido | null;
  onCiudad?: (codigo: string) => void;
  distritoActual: DistritoDelCampo | null;
  /** Las UMP del distrito abierto (o de la UMP abierta). */
  filas: readonly FilaDeUmpAvance[];
  cartografia: CartografiaDelRecorrido;
  ump: UmpEnElMapa | null;
  totalDeUmp: number;
  /** El proyecto declara el parte de ocurrencias: habilita la capa Ocurrencias en el campo y el distrito. */
  conOcurrencias?: boolean;
  /** Los distritos atrasados con el criterio de Avance › Distritos: su píldora va en el color de alerta. */
  atraso?: AtrasoPorDistrito | null;
  onNivel: (nivel: NivelDelRecorrido) => void;
  alPintar?: (util: UtilLienzo) => void;
}) {
  const capaElegida = useRecorrido((estado) => estado.capaDeZona);
  // Sin parte de ocurrencias en el proyecto, la capa es siempre la de avance.
  const capaDeZona = conOcurrencias ? capaElegida : "avance";
  const capaDeUmp = useRecorrido((estado) => estado.capaDeUmp);
  const ocultos = useRecorrido((estado) => estado.ocultos);
  const alternarOculto = useRecorrido((estado) => estado.alternarOculto);
  const { contornos, manzanas, piezas } = cartografia;
  const ubigeo = distritoActual?.ubigeo ?? null;

  const activos = useMemo(() => new Set(distritos.map((distrito) => normalizeRouteBlockCode(distrito.ubigeo))), [distritos]);
  const contornosActivos = useMemo(
    () => contornos.filter((contorno) => activos.has(normalizeRouteBlockCode(contorno.ubigeo))),
    [activos, contornos],
  );
  const ubigeosDeContorno = useMemo(() => new Set(contornosActivos.map((contorno) => contorno.ubigeo)), [contornosActivos]);
  const contornoActual = ubigeo ? contornosActivos.find((contorno) => normalizeRouteBlockCode(contorno.ubigeo) === normalizeRouteBlockCode(ubigeo)) ?? null : null;
  const cajaDelCampo = useMemo(() => cajaQueAbarca(contornosActivos.map((contorno) => contorno.caja)), [contornosActivos]);

  // Las manzanas en uso del distrito con su fila: el marcador va al centro de la manzana.
  const filaPorUmp = useMemo(() => new Map(filas.map((fila) => [fila.ump, fila])), [filas]);
  const enUso = useMemo(
    () => [...manzanas.values()].filter((manzana) => manzana.enUso && filaPorUmp.has(manzana.ump)),
    [filaPorUmp, manzanas],
  );
  // La manzana en uso siempre; la otra (titular o reemplazo) sólo si la UMP tiene formularios en ella.
  const deLaUmp = useMemo(() => (ump
    ? [...manzanas.values()].filter((manzana) => manzana.ump === ump.ump && (manzana.enUso || ump.vistas.includes(manzana.reemplazo ? "reemplazo" : "titular")))
    : []), [manzanas, ump]);

  const rotulosDelCampo = useMemo((): RotuloDeDistrito[] => distritos.flatMap((distrito) => {
    const contorno = contornosActivos.find((item) => normalizeRouteBlockCode(item.ubigeo) === normalizeRouteBlockCode(distrito.ubigeo));
    if (!contorno) return [];
    const cerradas = distrito.completas + distrito.subsanadas;
    const conParte = distrito.total - distrito.sinParte;
    const ocurrencias = capaDeZona === "ocurrencias";
    return [{
      ubigeo: distrito.ubigeo,
      nombre: distrito.nombre,
      x: contorno.rotulo[0],
      y: contorno.rotulo[1],
      capsula: ocurrencias ? `${fmt(conParte)} de ${fmt(distrito.total)} con parte` : `${fmt(cerradas)} de ${fmt(distrito.total)} UMP`,
      conPendientes: ocurrencias ? distrito.sinParte > 0 : distrito.pendientes > 0,
      tono: ocurrencias ? (distrito.sinParte > 0 ? "en-curso" : "completo") : tonoDelDistrito(distrito, atraso?.atrasados.has(normalizeRouteBlockCode(distrito.ubigeo)) ?? false),
      detalle: ocurrencias
        ? `${distrito.nombre}: ${fmt(conParte)} de ${fmt(distrito.total)} UMP con parte de ocurrencias`
        : `${distrito.nombre}: ${fmt(cerradas)} de ${fmt(distrito.total)} UMP completas o subsanadas`,
      entrar: () => onNivel({ tipo: "distrito", ubigeo: distrito.ubigeo }),
    }];
  }), [atraso, capaDeZona, contornosActivos, distritos, onNivel]);

  // ---------- Medida del lienzo ----------
  // El tamaño y la franja de abajo medida (leyenda, escala y zoom) del último cuadro: el encuadre la reserva entera.
  const [medida, setMedida] = useState<{ w: number; h: number; abajo: number } | null>(null);
  const alPintarConMedida = useCallback((util: UtilLienzo) => {
    alPintar?.(util);
    const w = Math.round(util.tamano.w);
    const h = Math.round(util.tamano.h);
    if (!w || !h) return;
    const { abajo } = franjasMedidas(util.tamano.h, util.libreAbajo);
    setMedida((previa) => (previa && previa.w === w && previa.h === h && previa.abajo === abajo ? previa : { w, h, abajo }));
  }, [alPintar]);

  // ---------- Encuadre y límite ----------
  // Cada entrada a un nivel es una visita nueva: la cámara vuela a su caja venga de donde venga el cambio.
  const visitaRef = useRef<VisitaDeNivel | null>(null);
  const visita = siguienteVisita(visitaRef.current, nivel);
  visitaRef.current = visita;
  // El clic en un grupo de UMP acerca la cámara a sus miembros; vale sólo dentro de la visita del distrito en que se pidió.
  const [acercado, setAcercado] = useState<{ caja: Caja; clave: string; visita: number } | null>(null);
  const acercar = useCallback((caja: Caja, clave: string) => setAcercado({ caja, clave, visita: visita.visita }), [visita.visita]);
  // La medida con que vuela la entrada a un nivel: la primera y, a lo sumo, dos refinamientos por visita (la leyenda
  // del nivel nuevo se mide en su primer cuadro). Después ya no pide otro vuelo; "Encuadrar" usa siempre la última.
  const medidaDeLaVisita = useRef({ visita: 0, clave: "", cambios: 0 });
  const claveDeMedida = medida ? `${medida.w}x${medida.h}:${medida.abajo}` : "";
  if (medidaDeLaVisita.current.visita !== visita.visita) medidaDeLaVisita.current = { visita: visita.visita, clave: claveDeMedida, cambios: 0 };
  else if (medidaDeLaVisita.current.clave !== claveDeMedida && medidaDeLaVisita.current.cambios < 2) {
    medidaDeLaVisita.current = { visita: visita.visita, clave: claveDeMedida, cambios: medidaDeLaVisita.current.cambios + 1 };
  }
  const medidaQueVuela = medidaDeLaVisita.current.clave;
  // Saltar de una ciudad a otra no vuela: volar mil kilómetros enseña medio segundo de mapa vacío. Dentro de la
  // misma ciudad (contornos que llegan, medida que cambia) sí se vuela.
  const codigoDeCiudad = ciudad?.codigo ?? "";
  const ciudadDelEncuadre = useRef(codigoDeCiudad);
  const saltaDeCiudad = ciudadDelEncuadre.current !== codigoDeCiudad;
  useEffect(() => { ciudadDelEncuadre.current = codigoDeCiudad; }, [codigoDeCiudad]);
  const encuadre = useMemo((): EncuadreLienzo | null => {
    const franjas = { arriba: FRANJAS_DEL_RECORRIDO.arriba, abajo: medida?.abajo ?? FRANJAS_DEL_RECORRIDO.abajo };
    // Otra ciudad, o los contornos de su región que llegan después, piden volar de nuevo dentro del mismo campo.
    if (nivel.tipo === "campo") {
      const delCampo = encuadreDelNivel({ visita, caja: cajaDelCampo, pad: PAD_DEL_NIVEL.campo, franjas, detalle: [ciudad?.codigo ?? "", contornosActivos.length, medidaQueVuela].join(":") });
      return delCampo && saltaDeCiudad ? { ...delCampo, animar: false } : delCampo;
    }
    if (nivel.tipo === "distrito") {
      if (acercado && acercado.visita === visita.visita) {
        return encuadreDelNivel({ visita, caja: acercado.caja, pad: PAD_DEL_NIVEL.acercado, franjas, detalle: acercado.clave });
      }
      const caja = cajaQueAbarca(enUso.map((manzana) => manzana.caja)) ?? piezas?.caja ?? contornoActual?.caja ?? null;
      return encuadreDelNivel({ visita, caja, pad: PAD_DEL_NIVEL.distrito, franjas, detalle: String(enUso.length) });
    }
    if (!ump) return null;
    if (ump.irA) return { caja: ump.irA.caja, clave: ump.irA.clave, pad: PAD_DE_SEGUIR, franjas };
    // Encuadre cerrado: la manzana ocupa casi todo el alto; sólo entran los formularios pegados a ella.
    const cercanos = ump.deLaVista
      .filter((caso) => (ump.distancias.get(caso.id) ?? Infinity) < 60)
      .map((caso) => proyectarPunto(caso.lon, caso.lat))
      .filter((punto): punto is [number, number] => punto != null);
    // Abre en la manzana en uso; la otra entra sólo con la vista que la muestra.
    const enVista = deLaUmp.filter((manzana) => manzana.enUso
      || ump.claveDeVista === "ambas"
      || (ump.claveDeVista === "reemplazo") === manzana.reemplazo);
    return encuadreDelNivel({
      visita,
      caja: cajaQueAbarca(enVista.map((manzana) => manzana.caja), cercanos),
      pad: PAD_DEL_NIVEL.ump,
      franjas,
      detalle: `${ump.claveDeVista}:${String(enVista.length)}:${ump.listo ? 1 : 0}:${ump.vuelta}`,
    });
  }, [acercado, cajaDelCampo, ciudad?.codigo, contornoActual, saltaDeCiudad, contornosActivos.length, deLaUmp, enUso, medida?.abajo, medidaQueVuela, nivel.tipo, piezas, ump, visita]);

  const limite = useMemo((): { caja: Caja; pad: number } | null => {
    if (nivel.tipo === "campo") return cajaDelCampo ? { caja: conMargen(cajaDelCampo, 3000), pad: 0.1 } : null;
    const caja = piezas?.caja ?? contornoActual?.caja ?? cajaQueAbarca(enUso.map((manzana) => manzana.caja));
    if (nivel.tipo === "distrito") return caja ? { caja: conMargen(caja, 400), pad: 0.05 } : null;
    // En la UMP el límite abarca también sus formularios: el lejano (fuera del distrito) sigue al alcance de la cámara.
    const puntos = (ump?.deLaVista ?? []).flatMap((caso) => {
      const punto = proyectarPunto(caso.lon, caso.lat);
      return punto ? [punto] : [];
    });
    const conPuntos = limiteQueAbarca(caja, puntos, 400);
    return conPuntos ? { caja: conPuntos, pad: 0.05 } : null;
  }, [cajaDelCampo, contornoActual, enUso, nivel.tipo, piezas, ump?.deLaVista]);

  // ---------- Dibujo ----------
  const fondo = useCallback((ctx: CanvasRenderingContext2D, util: UtilLienzo, colores: ColoresDelRecorrido) => {
    if (nivel.tipo === "campo") dibujarFondoDelCampo(ctx, util, colores, contornos, ubigeosDeContorno);
    else if (contornoActual) dibujarFondoDistrito(ctx, util, contornos, contornoActual.ubigeo);
  }, [contornoActual, contornos, nivel.tipo, ubigeosDeContorno]);

  const mundo = useCallback((ctx: CanvasRenderingContext2D, util: UtilLienzo, colores: ColoresDelRecorrido) => {
    if (nivel.tipo === "distrito") {
      dibujarManzanasDeLaRuta(ctx, util, enUso.flatMap((manzana) => {
        const fila = filaPorUmp.get(manzana.ump);
        if (!fila || ocultos.includes(fila.estado)) return [];
        const color = capaDeZona === "ocurrencias" ? (fila.sinParte ? colores.ump.sinParte : colores.ump.conParte) : colorDeUmp(colores, fila.estado);
        return [{ manzana, color }];
      }));
    } else if (nivel.tipo === "ump") {
      dibujarManzanasDeLaUmp(ctx, util, colores, deLaUmp);
    }
  }, [capaDeZona, deLaUmp, enUso, filaPorUmp, nivel.tipo, ocultos]);


  const encima = useCallback((ctx: CanvasRenderingContext2D, pincel: PincelDelLienzo) => {
    const { colores } = pincel;
    if (nivel.tipo === "campo") {
      dibujarRotulosDelCampo(ctx, pincel, rotulosDelCampo);
      return;
    }
    if (nivel.tipo === "distrito") {
      const marcadores = enUso.flatMap((manzana) => {
        const fila = filaPorUmp.get(manzana.ump);
        if (!fila || ocultos.includes(fila.estado)) return [];
        const color = capaDeZona === "ocurrencias" ? (fila.sinParte ? colores.ump.sinParte : colores.ump.conParte) : colorDeUmp(colores, fila.estado);
        const estado = capaDeZona === "ocurrencias" ? (fila.sinParte ? "sin reporte de ocurrencias" : "con reporte de ocurrencias") : ROTULO_DE_ESTADO_DE_UMP[fila.estado].toLowerCase();
        return [{
          ump: fila.ump,
          x: manzana.centro[0],
          y: manzana.centro[1],
          color,
          rotulo: `UMP ${fila.ump}: ${fmt(fila.cuentan)} de ${fmt(fila.meta)}${fila.base.falta ? `, faltan ${fmt(fila.base.falta)}` : ""}, ${estado}`,
          entrar: () => onNivel({ tipo: "ump", ump: fila.ump }),
          pendiente: fila.estado === "pendiente",
          aviso: capaDeZona === "ocurrencias" ? fila.sinParte : fila.estado === "pendiente",
        }];
      }).sort((a, b) => Number(a.pendiente) - Number(b.pendiente));
      if (capaDeZona === "ocurrencias") {
        dibujarMarcadoresDeUmp(ctx, pincel, marcadores, acercar, { singular: "sin parte", plural: "sin parte" }, colores.ump.sinParte);
      } else {
        dibujarMarcadoresDeUmp(ctx, pincel, marcadores, acercar);
      }
      return;
    }
    if (!ump) return;
    const conGps = ump.visibles.flatMap((caso) => {
      const punto = proyectarPunto(caso.lon, caso.lat);
      return punto ? [{ caso, punto }] : [];
    });
    const porJornada = new Map<string, PuntoDeTramo[]>();
    const colorDeJornada = new Map<string, string>();
    for (const { caso, punto } of [...conGps].sort((a, b) => a.caso.orden - b.caso.orden)) {
      const clave = `${caso.fechaIso}|${caso.aplicador}`;
      porJornada.set(clave, [...(porJornada.get(clave) ?? []), { id: caso.id, x: punto[0], y: punto[1] }]);
      if (!colorDeJornada.has(clave)) colorDeJornada.set(clave, capaDeUmp === "recorrido" ? colorDeCaso(colores, caso, "recorrido", ump.aplicadores, ump.grupos) : colores.ump.completa);
    }
    // Cada formulario con los que lo une un tramo, el anterior primero: su flecha de borde va sobre ese tramo.
    const vecinosPorId = new Map<string, string[]>();
    for (const puntos of porJornada.values()) {
      puntos.forEach((punto, indice) => {
        vecinosPorId.set(punto.id, [puntos[indice - 1]?.id, puntos[indice + 1]?.id].filter((id): id is string => Boolean(id)));
      });
    }
    dibujarTramos(ctx, pincel, [...porJornada.entries()].map(([clave, puntos]) => ({ puntos, color: colorDeJornada.get(clave) ?? colores.suave })), ump.animacion);
    const marcadores: MarcadorDeCaso[] = conGps.map(({ caso, punto }) => ({
      id: caso.id,
      numero: caso.orden,
      x: punto[0],
      y: punto[1],
      color: colorDeCaso(colores, caso, capaDeUmp, ump.aplicadores, ump.grupos),
      forma: formaDeCaso(caso),
      rotulo: `${caso.orden}. ${cuandoDeCaso(caso)}, ${[rotuloDeSexo(caso.sexo).toLowerCase(), caso.edad != null ? `${fmt(caso.edad)} años` : ""].filter(Boolean).join(", ")}, ${ROTULO_DE_ESTADO_EN_CAPA[estadoEnCapa(caso)].toLowerCase()}`,
      elegir: () => ump.onElegir(caso.id),
      ir: () => ump.onIr(caso),
      vecinos: vecinosPorId.get(caso.id) ?? [],
    }));
    const puestos = dibujarMarcadoresDeCaso(ctx, pincel, marcadores, ump.elegido, ump.animacion);
    // Los rótulos de manzana van sobre los tramos y apartados de los marcadores; la tarjeta, encima de todo.
    const rotulosPuestos = dibujarRotulosDeManzana(ctx, pincel, deLaUmp.map((manzana) => ({
      x: manzana.centro[0],
      y: manzana.centro[1],
      texto: manzana.enUso ? `${rotuloDeManzana(ump.ump, ump.enUsoReemplazo)}, manzana ${ump.manzana}` : rotuloDeManzana(ump.ump, manzana.reemplazo),
    })), puestos.ocupadas, ump.animacion?.memoria ?? null);
    puestos.dibujarTarjeta(rotulosPuestos);
  }, [acercar, capaDeUmp, capaDeZona, deLaUmp, enUso, filaPorUmp, nivel.tipo, ocultos, onNivel, rotulosDelCampo, ump]);

  // ---------- Miga y leyenda ----------
  // En la capa Cuota, los casos sin edad o fuera de los grupos van en gris: la leyenda lo dice sólo si hay alguno.
  const sinGrupo = useMemo(() => Boolean(ump && hayCasosSinGrupoDeEdad(ump.deLaVista, ump.grupos)), [ump]);
  const selectorDeCiudad = ciudad && ciudades.length > 1 ? (
    <select
      className="mon-rgps-miga-distrito"
      aria-label="Ciudad"
      value={ciudad.codigo}
      onChange={(event) => onCiudad?.(event.currentTarget.value)}
    >
      {ciudades.map((item) => (
        <option key={item.codigo} value={item.codigo}>{item.nombre}, {fmt(item.total)} UMP</option>
      ))}
    </select>
  ) : null;
  const miga: ReactNode = nivel.tipo === "campo" ? (
    selectorDeCiudad ? (
      <nav className="mon-rgps-miga" aria-label="Nivel del mapa">{selectorDeCiudad}</nav>
    ) : (
      <b>Todo el campo, {fmt(totalDeUmp)} UMP en {textoDeDistritos(distritos.length, fmt)}</b>
    )
  ) : (
    <nav className="mon-rgps-miga" aria-label="Nivel del mapa">
      <button type="button" data-estilo-propio onClick={() => onNivel({ tipo: "campo" })}>{ciudad && ciudades.length > 1 ? ciudad.nombre : "Todo el campo"}</button>
      <span aria-hidden="true">›</span>
      {nivel.tipo === "ump" && distritoActual ? (
        <>
          <button type="button" data-estilo-propio onClick={() => onNivel({ tipo: "distrito", ubigeo: distritoActual.ubigeo })}>{distritoActual.nombre}</button>
          <span aria-hidden="true">›</span>
          <b aria-current="page">UMP {ump?.ump}</b>
        </>
      ) : (
        <select
          className="mon-rgps-miga-distrito"
          aria-label="Distrito"
          value={distritoActual?.ubigeo ?? ""}
          onChange={(event) => onNivel({ tipo: "distrito", ubigeo: event.currentTarget.value })}
        >
          {distritos.map((distrito) => (
            <option key={distrito.ubigeo} value={distrito.ubigeo}>{distrito.nombre}, {fmt(distrito.total)} UMP</option>
          ))}
        </select>
      )}
    </nav>
  );

  const leyenda: ReactNode = nivel.tipo === "campo" ? (
    capaDeZona === "ocurrencias" ? (
      <>
        <span><i className="mon-rgps-muestra is-completa" />Todas las UMP con parte</span>
        <span><i className="mon-rgps-muestra is-pendiente" />Con UMP sin parte</span>
      </>
    ) : <>
      <span><i className="mon-rgps-muestra is-completa" />Completo</span>
      <span><i className="mon-rgps-muestra is-pendiente" />En curso</span>
      {atraso?.umbral ? <span><i className="mon-rgps-muestra is-atrasado" />{claveCortaDelUmbral(atraso.umbral)}</span> : null}
    </>
  ) : nivel.tipo === "distrito" ? (
    capaDeZona === "ocurrencias" ? (
      <>
        <span><i className="mon-rgps-muestra is-completa" />Con parte</span>
        <span><i className="mon-rgps-muestra is-pendiente" />Sin parte</span>
      </>
    ) : (
      <span className="mon-rgps-leyenda-botones" role="group" aria-label="Mostrar u ocultar por estado">
        {ESTADOS.map((estado) => {
          const visible = !ocultos.includes(estado);
          return (
            <button data-estilo-propio key={estado} type="button" aria-pressed={visible} className={visible ? "" : "is-apagado"} onClick={() => alternarOculto(estado)}>
              <i className={`mon-rgps-muestra is-${estado}`} />
              {ROTULO_DE_ESTADO_DE_UMP[estado]}
            </button>
          );
        })}
      </span>
    )
  ) : ump ? (
    capaDeUmp === "estado" ? (
      <>
        {ESTADOS_DE_CASO.map((estado) => <span key={estado}><i className={`mon-rgps-muestra is-caso-${estado}`} />{ROTULO_DE_ESTADO_EN_CAPA[estado]}</span>)}
      </>
    ) : capaDeUmp === "cuota" ? (
      <>
        <span><i className="mon-rgps-muestra is-forma-cuadro" />Hombre</span>
        <span><i className="mon-rgps-muestra is-forma-circulo" />Mujer</span>
        {ump.grupos.map((grupo, indice) => <span key={grupo.rotulo}><i className={`mon-rgps-muestra is-edad-${indice % 6}`} />{grupo.rotulo}</span>)}
        {sinGrupo ? <span><i className="mon-rgps-muestra is-sin-grupo" />Sin edad o fuera de la cuota</span> : null}
      </>
    ) : (
      <>
        {ump.aplicadores.slice(0, 4).map((aplicador, indice) => <span key={aplicador}><i className={`mon-rgps-muestra is-encuestador-${indice}`} />{rotuloDeAplicador(aplicador)}</span>)}
        <span>Línea: orden de hora en el día</span>
      </>
    )
  ) : null;

  const ancla = useMemo((): readonly [number, number] | null => {
    const propia = deLaUmp.find((manzana) => manzana.enUso);
    return propia ? propia.centro : null;
  }, [deLaUmp]);

  const ariaLabel = nivel.tipo === "campo"
    ? `Mapa ${ciudad && ciudades.length > 1 ? `de ${ciudad.nombre}` : "del campo"}: ${textoDeDistritos(distritos.length, fmt)} con sus UMP`
    : nivel.tipo === "distrito"
      ? `Mapa de ${distritoActual?.nombre ?? "el distrito"}: ${fmt(enUso.length)} UMP numeradas por su estado`
      : `Mapa de la UMP ${ump?.ump ?? ""}: ${fmt(ump?.visibles.filter((caso) => caso.lat != null).length ?? 0)} formularios con GPS`;

  return (
    <LienzoMonitoreo
      ariaLabel={ariaLabel}
      piezas={nivel.tipo === "campo" ? null : piezas}
      encuadre={encuadre}
      limite={limite}
      dibujarFondo={fondo}
      dibujarMundo={mundo}
      dibujarEncima={encima}
      miga={miga}
      leyenda={leyenda}
      anclaZoom={nivel.tipo === "ump" ? ancla : null}
      recorte={nivel.tipo === "distrito" ? contornoActual : null}
      alPintar={alPintarConMedida}
    />
  );
}

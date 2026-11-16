import type {
  MonitoreoConfig,
  MonitoreoSource,
  MonitoreoTerritorialDashboard,
  MonitoreoTerritorialPhase,
  TerritorialBlockProgress,
} from "../../../../../api/client";
import { nombreDeFuente } from "../insumos/historialModel";
import { fmt, nombreDeDistrito, rotuloDeAplicador, rotuloDeCelda } from "../rotulos";

/**
 * Modelo › Metas › Manzanas: las UMP titulares de la ruta, cada una con sus
 * reemplazos, y la ficha de la manzana elegida. Todo lo que se pinta sale de
 * aquí ya rotulado: ningún identificador interno (id de manzana, del
 * formulario o de su versión) llega a pantalla.
 */

export type MiembroDeRuta = {
  clave: string;
  esReemplazo: boolean;
  /** "Titular" o "R 12.2". */
  insignia: string;
  /** "UMP 12" o "UMP 12, R 12.2". */
  rotulo: string;
  /** "Mz 0590, zona 3". */
  lugar: string;
  responsable: string | null;
  validas: number | null;
  meta: number | null;
  avancePct: number | null;
};

export type FilaDeUmp = MiembroDeRuta & {
  distrito: string;
  /** Clave del filtro de distrito (ubigeo o nombre). */
  claveDistrito: string;
  rango: string | null;
  reemplazos: MiembroDeRuta[];
  busqueda: string;
};

export type CifraDeFicha = { clave: string; rotulo: string; valor: string };

export type AsignacionDeFicha = { clave: string; encuestador: string; estado: string; validas: string };

export type CuotaDeFicha = {
  total: number;
  sexo: Array<{ rotulo: string; valor: number }>;
  edad: Array<{ rotulo: string; valor: number }>;
};

export type FichaDeManzana = {
  clave: string;
  insignia: string;
  esReemplazo: boolean;
  rotulo: string;
  lugar: string;
  /** "Reemplazo de UMP 12". El territorio muestral no va: es un código (ubigeo y zona). */
  detalle: string | null;
  validas: number | null;
  meta: number | null;
  avancePct: number | null;
  cifras: CifraDeFicha[];
  asignaciones: AsignacionDeFicha[];
  cuota: CuotaDeFicha | null;
};

function numero(valor: unknown): number | null {
  if (valor == null || valor === "") return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

function texto(valor: unknown): string {
  return String(valor ?? "").trim();
}

function normalizar(valor: unknown): string {
  return texto(valor).toLocaleLowerCase("es-PE");
}

export function esReemplazo(bloque: TerritorialBlockProgress): boolean {
  return normalizar(bloque.tipo_manzana) === "reemplazo";
}

/**
 * Las manzanas de la ruta, titulares y reemplazos. `route_blocks` las trae
 * todas con su `titular_id_manzana`. Los cortes de avance y de consultas lo
 * vacían y sólo queda `block_progress`, que tiene UNA fila por UMP con la
 * manzana en uso (ADR 0149): ahí la UMP cuyo reemplazo está en uso llega sólo
 * como su reemplazo, sin la fila de su titular. Esa titular se reconstruye con
 * los campos `titular_*` del reemplazo para que la UMP no se pierda del conteo.
 */
export function bloquesDeLaRuta(reports: MonitoreoTerritorialDashboard | null | undefined): TerritorialBlockProgress[] {
  if (!reports) return [];
  const crudos = reports.route_blocks?.length
    ? reports.route_blocks
    : reports.map?.blocks?.length
      ? reports.map.blocks
      : reports.block_progress ?? [];
  return completarTitulares(crudos);
}

/** Las titulares que faltan, reconstruidas desde los reemplazos que las nombran por su identificador. */
export function completarTitulares(bloques: TerritorialBlockProgress[]): TerritorialBlockProgress[] {
  const presentes = new Set(bloques.filter((bloque) => !esReemplazo(bloque)).map((bloque) => normalizar(bloque.id_manzana)).filter(Boolean));
  const faltantes = new Map<string, TerritorialBlockProgress>();
  for (const bloque of bloques) {
    if (!esReemplazo(bloque)) continue;
    const id = texto(bloque.titular_id_manzana || bloque.ump_id);
    if (!id || presentes.has(normalizar(id)) || faltantes.has(normalizar(id))) continue;
    faltantes.set(normalizar(id), {
      id_manzana: id,
      ubigeo: texto(bloque.titular_ubigeo) || bloque.ubigeo,
      distrito: bloque.distrito,
      zona: texto(bloque.titular_zona),
      manzana: "",
      tipo_manzana: "titular",
      hoja_num: numero(bloque.titular_hoja_num),
      orden_seleccion: numero(bloque.titular_orden_seleccion),
      rango_inicio: numero(bloque.titular_rango_inicio),
      rango_fin: numero(bloque.titular_rango_fin),
      meta: null,
      validas: 0,
      revision: 0,
      no_defendibles: 0,
      avance_pct: null,
      brecha: null,
    });
  }
  return faltantes.size ? [...bloques, ...faltantes.values()] : bloques;
}

export function claveDeBloque(bloque: TerritorialBlockProgress | null | undefined): string {
  if (!bloque) return "";
  return String(bloque.id_manzana || [
    bloque.ubigeo,
    bloque.zona,
    bloque.manzana,
    bloque.tipo_manzana,
    bloque.hoja_num,
    bloque.rango_inicio,
  ].join("|"));
}

const SIN_ORDEN = Number.MAX_SAFE_INTEGER;

function numeroDeUmp(bloque: TerritorialBlockProgress): number {
  return numero(bloque.hoja_num) ?? numero(bloque.orden_seleccion) ?? numero(bloque.ump) ?? numero(bloque.titular_hoja_num) ?? SIN_ORDEN;
}

function numeroDeTitular(bloque: TerritorialBlockProgress): number {
  if (esReemplazo(bloque)) return numero(bloque.titular_hoja_num) ?? numero(bloque.titular_orden_seleccion) ?? SIN_ORDEN;
  return numeroDeUmp(bloque);
}

export function compararBloques(a: TerritorialBlockProgress, b: TerritorialBlockProgress): number {
  return (numero(a.rango_inicio) ?? SIN_ORDEN) - (numero(b.rango_inicio) ?? SIN_ORDEN)
    || Number(esReemplazo(a)) - Number(esReemplazo(b))
    || numeroDeUmp(a) - numeroDeUmp(b)
    || texto(a.distrito).localeCompare(texto(b.distrito), "es-PE")
    || texto(a.zona).localeCompare(texto(b.zona), "es-PE", { numeric: true })
    || texto(a.manzana).localeCompare(texto(b.manzana), "es-PE", { numeric: true });
}

function rotuloDeTitular(bloque: TerritorialBlockProgress): string | null {
  const n = numeroDeTitular(bloque);
  return n === SIN_ORDEN ? null : `UMP ${fmt(n)}`;
}

export function insigniaDeReemplazo(bloque: TerritorialBlockProgress): string {
  const titular = numero(bloque.titular_hoja_num) ?? numero(bloque.titular_orden_seleccion) ?? numero(bloque.ump);
  const orden = numero(bloque.replacement_order);
  if (titular != null) return orden != null && orden > 1 ? `R ${fmt(titular)}.${fmt(orden)}` : `R ${fmt(titular)}`;
  const respaldo = orden ?? numero(bloque.hoja_num) ?? numero(bloque.orden_seleccion);
  return respaldo != null ? `R ${fmt(respaldo)}` : "Reemplazo";
}

function rotuloOperativo(bloque: TerritorialBlockProgress): string {
  const titular = rotuloDeTitular(bloque);
  if (!esReemplazo(bloque)) return titular ?? "UMP sin número";
  return titular ? `${titular}, ${insigniaDeReemplazo(bloque)}` : insigniaDeReemplazo(bloque);
}

function lugarDe(bloque: TerritorialBlockProgress): string {
  const partes = [
    texto(bloque.manzana) ? `Mz ${texto(bloque.manzana)}` : "",
    texto(bloque.zona) ? `zona ${texto(bloque.zona)}` : "",
  ].filter(Boolean);
  return partes.length ? partes.join(", ") : "Manzana sin código";
}

function responsableDe(bloque: TerritorialBlockProgress): string | null {
  const registro = bloque as TerritorialBlockProgress & Record<string, unknown>;
  const crudo = texto(registro.responsable ?? registro.responsible_display ?? registro.responsible ?? registro.encuestador ?? registro.assigned_to);
  if (!crudo) return null;
  const rotulo = rotuloDeAplicador(crudo);
  return rotulo === "Sin asignar" ? null : rotulo;
}

function rangoDe(bloque: TerritorialBlockProgress): string | null {
  const inicio = numero(bloque.rango_inicio);
  const fin = numero(bloque.rango_fin);
  return inicio != null && fin != null ? `${fmt(inicio)} a ${fmt(fin)}` : null;
}

function miembro(bloque: TerritorialBlockProgress): MiembroDeRuta {
  const reemplazo = esReemplazo(bloque);
  return {
    clave: claveDeBloque(bloque),
    esReemplazo: reemplazo,
    insignia: reemplazo ? insigniaDeReemplazo(bloque) : "Titular",
    rotulo: rotuloOperativo(bloque),
    lugar: lugarDe(bloque),
    responsable: responsableDe(bloque),
    validas: numero(bloque.validas),
    meta: numero(bloque.meta ?? bloque.entrevistas),
    avancePct: numero(bloque.avance_pct),
  };
}

export function reemplazoDeTitular(reemplazo: TerritorialBlockProgress, titular: TerritorialBlockProgress): boolean {
  if (!esReemplazo(reemplazo)) return false;
  // Se cruza por identificador cuando el reemplazo lo trae; sólo sin él se
  // reconoce por ubigeo, zona y rango o número de UMP, y nunca por dos vacíos.
  const idDeSuTitular = normalizar(reemplazo.titular_id_manzana || reemplazo.ump_id);
  if (idDeSuTitular) return idDeSuTitular === normalizar(titular.id_manzana);
  const igual = (a: unknown, b: unknown) => {
    const x = numero(a);
    return x != null && x === numero(b);
  };
  const mismoUbigeo = normalizar(reemplazo.titular_ubigeo || reemplazo.ubigeo) === normalizar(titular.ubigeo);
  const mismaZona = normalizar(reemplazo.titular_zona || reemplazo.zona) === normalizar(titular.zona);
  const mismoRango = igual(reemplazo.titular_rango_inicio, titular.rango_inicio) && igual(reemplazo.titular_rango_fin, titular.rango_fin);
  const mismaUmp = igual(reemplazo.titular_hoja_num, titular.hoja_num) || igual(reemplazo.titular_orden_seleccion, titular.orden_seleccion);
  return mismoUbigeo && mismaZona && (mismoRango || mismaUmp);
}

/** Una fila por UMP titular, en el orden de la ruta, con sus reemplazos. */
export function filasDeUmp(bloques: TerritorialBlockProgress[]): FilaDeUmp[] {
  const titulares = bloques.filter((bloque) => !esReemplazo(bloque)).sort(compararBloques);
  const reemplazos = bloques.filter(esReemplazo);
  return titulares.map((titular) => {
    const base = miembro(titular);
    const suyos = reemplazos.filter((reemplazo) => reemplazoDeTitular(reemplazo, titular)).sort(compararBloques).map(miembro);
    const distrito = nombreDeDistrito(titular.distrito);
    return {
      ...base,
      distrito,
      claveDistrito: texto(titular.ubigeo) || texto(titular.distrito),
      rango: rangoDe(titular),
      reemplazos: suyos,
      busqueda: normalizar([
        base.rotulo,
        `ump ${numeroDeTitular(titular)}`,
        distrito,
        titular.zona,
        titular.manzana,
        `mz ${texto(titular.manzana)}`,
        base.responsable,
        ...suyos.flatMap((item) => [item.lugar, item.responsable]),
      ].filter(Boolean).join(" ")),
    };
  });
}

export function opcionesDeDistrito(filas: FilaDeUmp[]): Array<{ valor: string; rotulo: string }> {
  const vistas = new Map<string, string>();
  for (const fila of filas) if (fila.claveDistrito && !vistas.has(fila.claveDistrito)) vistas.set(fila.claveDistrito, fila.distrito);
  return [...vistas.entries()].map(([valor, rotulo]) => ({ valor, rotulo })).sort((a, b) => a.rotulo.localeCompare(b.rotulo, "es-PE"));
}

export function filtrarFilas(filas: FilaDeUmp[], distrito: string, consulta: string): FilaDeUmp[] {
  const q = normalizar(consulta);
  return filas.filter((fila) => (!distrito || fila.claveDistrito === distrito) && (!q || fila.busqueda.includes(q)));
}

/** "1 reemplazo", "3 reemplazos". */
export function conteo(n: number, singular: string, plural: string): string {
  return `${fmt(n)} ${n === 1 ? singular : plural}`;
}

/** La titular de la ruta a la que pertenece `clave` (ella misma o uno de sus reemplazos). */
export function titularDe(filas: FilaDeUmp[], clave: string | null): FilaDeUmp | null {
  if (!clave) return null;
  return filas.find((fila) => fila.clave === clave || fila.reemplazos.some((item) => item.clave === clave)) ?? null;
}

/**
 * La fuente de las válidas, por su nombre visible y la fase entre paréntesis:
 * "Encuesta de hogares 2026 (Campo)". Nunca el id del formulario ni el de su
 * versión. Sin nombre, sólo la fase.
 */
export function fuenteVisible(
  sources: MonitoreoSource[],
  config: MonitoreoConfig | null,
  phase: MonitoreoTerritorialPhase,
  reports: MonitoreoTerritorialDashboard | null,
): string {
  const fase = phase === "pilot" ? "Piloto" : "Campo";
  const deFase = config?.territorial?.phase_sources?.[phase];
  const fuente = sources.find((item) => item.id && item.id === deFase?.source_id)
    ?? sources.find((item) => item.kind === "kobo" && item.asset_uid && item.asset_uid === deFase?.asset_uid)
    ?? sources.find((item) => item.kind === "kobo" && item.dimensions?.territorial_phase === phase)
    ?? sources.find((item) => item.kind === "kobo" && item.enabled && item.role !== "ocurrencias_campo")
    ?? null;
  // Las fuentes conectadas antes guardaban "Nombre · Campo": se compone igual que Historial, "Nombre (Campo)".
  const nombre = nombreDeFuente(texto(fuente?.label) || texto(reports?.source_coherence?.asset_name));
  // Un nombre que es el propio identificador (sin espacios, largo y alfanumérico) no se muestra.
  const legible = nombre && !/^[A-Za-z0-9_-]{16,}$/.test(nombre) ? nombre : "";
  if (!legible) return `formulario de ${fase.toLowerCase()}`;
  // "... - VF - Campo" ya dice la fase: no se repite entre paréntesis.
  const sinTildes = (valor: string) => valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const terminaEnFase = new RegExp(`(^|[^a-z])${sinTildes(fase)}\\W*$`).test(sinTildes(legible));
  return terminaEnFase ? legible : `${legible} (${fase})`;
}

function cuotaDe(reports: MonitoreoTerritorialDashboard | null, bloque: TerritorialBlockProgress): CuotaDeFicha | null {
  const fila = (reports?.route_quota_marginals?.blocks ?? []).find((row) => (
    (normalizar(row.id_manzana) && normalizar(row.id_manzana) === normalizar(bloque.id_manzana))
    || (
      normalizar(row.ubigeo) === normalizar(bloque.ubigeo)
      && normalizar(row.zona) === normalizar(bloque.zona)
      && normalizar(row.manzana) === normalizar(bloque.manzana)
    )
  ));
  if (!fila || numero(fila.total) == null) return null;
  return {
    total: Number(fila.total),
    sexo: (fila.sex_totals ?? []).map((item) => ({ rotulo: rotuloDeCelda(item.label), valor: Number(item.value) || 0 })),
    edad: (fila.age_totals ?? []).map((item) => ({ rotulo: rotuloDeCelda(item.label), valor: Number(item.value) || 0 })),
  };
}

function asignacionesDe(reports: MonitoreoTerritorialDashboard | null, bloque: TerritorialBlockProgress): AsignacionDeFicha[] {
  const filas = reports?.route_sheet?.assignments ?? [];
  return filas
    .filter((row) => (
      (normalizar(row.matched_block_id) && normalizar(row.matched_block_id) === normalizar(bloque.id_manzana))
      || (
        normalizar(row.matched_distrito || row.distrito) === normalizar(bloque.distrito)
        && normalizar(row.matched_zona || row.zona) === normalizar(bloque.zona)
        && normalizar(row.matched_manzana || row.manzana) === normalizar(bloque.manzana)
      )
    ))
    .map((row, indice) => ({
      clave: `${row.source_row ?? indice}-${row.encuestador ?? ""}`,
      encuestador: rotuloDeAplicador(row.encuestador || row.expected_code),
      estado: texto(row.estado) || "Sin dato",
      validas: fmt(row.validas ?? row.response_count, "Sin dato"),
    }));
}

const SIN_DATO = "Sin dato";

/** La ficha de una manzana de la ruta. Lo que el corte no trae se dice "Sin dato" o no se pinta. */
export function fichaDeManzana(
  bloque: TerritorialBlockProgress | null,
  reports: MonitoreoTerritorialDashboard | null,
): FichaDeManzana | null {
  if (!bloque) return null;
  const base = miembro(bloque);
  const reemplazo = esReemplazo(bloque);
  const titular = rotuloDeTitular(bloque);
  const cifras: CifraDeFicha[] = [
    { clave: "distrito", rotulo: "Distrito", valor: nombreDeDistrito(bloque.distrito) },
    { clave: "rango", rotulo: "Rango de viviendas", valor: rangoDe(bloque) ?? SIN_DATO },
    { clave: "revision", rotulo: "En observación", valor: fmt(bloque.revision, SIN_DATO) },
    { clave: "brecha", rotulo: "Brecha", valor: fmt(bloque.brecha, SIN_DATO) },
    { clave: "responsable", rotulo: "Responsable", valor: base.responsable ?? "Sin asignar" },
  ];
  return {
    clave: base.clave,
    insignia: base.insignia,
    esReemplazo: reemplazo,
    rotulo: base.rotulo,
    lugar: base.lugar,
    detalle: reemplazo ? (titular ? `Reemplazo de ${titular}` : "Reemplazo") : null,
    validas: base.validas,
    meta: base.meta,
    avancePct: base.avancePct,
    cifras,
    asignaciones: asignacionesDe(reports, bloque),
    cuota: cuotaDe(reports, bloque),
  };
}

/** El ancho de la barra: el avance puede pasar de 100 %, la barra no. */
export function anchoDeBarra(avancePct: number | null): string {
  return `${Math.max(0, Math.min(100, avancePct ?? 0))}%`;
}

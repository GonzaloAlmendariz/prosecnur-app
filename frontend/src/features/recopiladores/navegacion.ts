// Navegación de Material de campo (ADR 0108 §5; antes Recopiladores, ADR 0046)
// y el puente desde las claves que el módulo usó con sus nombres anteriores.
//
// Vive fuera de la página por dos razones. La primera es que la navegación de un
// módulo es un contrato, no un detalle de render: se testea sin montar React. La
// segunda es la regla de la casa de que un page-file grande no crece — cada
// pieza que sale de la página es una que ya no vuelve.
//
// Las claves viejas se LEEN como alias y nunca se ESCRIBEN: un enlace guardado
// con `/recopiladores?seccion=materiales&pestana=paquetes` sigue aterrizando
// donde debe, pero la app reescribe la dirección a la forma canónica.
//
// La carpeta conserva el nombre `recopiladores`: el renombre es del módulo, no
// del código que lo implementa.

export const SECCIONES = [
  "origen",
  "accesos",
  "material",
  "revision",
  "entrega",
] as const;
export type RecopiladoresSeccion = (typeof SECCIONES)[number];

/**
 * Las pestañas del prototipo aprobado (ADR 0155 §1), en su orden. El aterrizaje
 * de cada sección es su primera pestaña.
 */
export const PESTANAS_POR_SECCION = {
  // De qué fuente sale la lista y qué cambió en ella (E1e); después, la lista.
  origen: ["fuente", "cursos"],
  accesos: ["canales", "vinculacion"],
  // Tipos primero: la galería de materiales con su página real (ADR 0109 §3).
  // Correos salió de aquí: cada correo es una campaña propia (ADR 0111 §3) y
  // sus enlaces viejos los resuelve `campanas/redirecciones.ts`.
  material: ["tipos", "editor"],
  revision: ["fichas", "paquetes"],
  entrega: ["plantillas", "traspaso"],
} as const satisfies Record<RecopiladoresSeccion, readonly string[]>;

export type RecopiladoresPestana =
  (typeof PESTANAS_POR_SECCION)[RecopiladoresSeccion][number];

export type DireccionRecopiladores = {
  seccion: RecopiladoresSeccion;
  pestana: RecopiladoresPestana;
};

/** Dónde aterriza el módulo cuando la dirección no dice nada. */
export const DIRECCION_INICIAL: DireccionRecopiladores = {
  seccion: "origen",
  pestana: "fuente",
};

const CURSOS: DireccionRecopiladores = { seccion: "origen", pestana: "cursos" };
const FUENTE: DireccionRecopiladores = { seccion: "origen", pestana: "fuente" };
const EDITOR: DireccionRecopiladores = { seccion: "material", pestana: "editor" };
const PAQUETES: DireccionRecopiladores = { seccion: "revision", pestana: "paquetes" };
const TRASPASO: DireccionRecopiladores = { seccion: "entrega", pestana: "traspaso" };

/**
 * Pestañas viejas → dirección canónica. Cada una nombra su sección porque el
 * reparto cambió tres veces: `listado` era una pestaña de Fichas y hoy es la
 * vinculación entre unidad y acceso; `paquetes` era pestaña de Materiales, fue
 * sección y hoy es pestaña de Revisión (ADR 0155 §1).
 */
const ALIAS_PESTANA: Record<string, DireccionRecopiladores> = {
  // Pestañas de Recopiladores (ADR 0046).
  unidades: CURSOS,
  vista: EDITOR,
  paquetes: PAQUETES,
  // Pestañas de Fichas QR.
  agenda: CURSOS,
  enlaces: { seccion: "accesos", pestana: "canales" },
  listado: { seccion: "accesos", pestana: "vinculacion" },
  salida: PAQUETES,
  retorno: TRASPASO,
  // Pestañas de antes del ADR 0155: Unidades › Lista y Origen, Paquetes › Armado.
  lista: CURSOS,
  origen: FUENTE,
  armado: PAQUETES,
  // Nombres cortos que un humano escribiría a mano en la barra de direcciones.
  // `validacion` apunta al traspaso mientras Entrega no tenga su propia
  // pestaña de verificación: crearla sin contenido sería una superficie vacía
  // inventada (C5).
  validacion: TRASPASO,
  monitoreo: TRASPASO,
};

/**
 * Pestañas que en el modo aulas llevaban al correo (`?seccion=catalogo&pestana=correos`
 * y lo que alguien escribiría a mano). Ya no son de este juego de secciones:
 * se leen para mandar a la campaña de correo (ADR 0111, «Redirecciones»).
 */
export const PESTANAS_DEL_CORREO_LEGADAS: readonly string[] = ["correos", "correo", "mailchimp"];

/**
 * Secciones viejas → sección canónica. `paquete` cae en Revisión › Paquetes: lo
 * que hacía era generar el PDF, que hoy es el armado del paquete.
 *
 * Materiales y Fichas nombran también la pestaña: aterrizaban en el editor de
 * la ficha y un enlace guardado debe seguir llevando ahí, no a la galería de
 * Tipos que Catálogo ganó después (ADR 0109).
 */
const ALIAS_SECCION: Record<string, RecopiladoresSeccion | DireccionRecopiladores> = {
  // Secciones de Material de campo antes del ADR 0155 §1.
  unidades: CURSOS,
  catalogo: "material",
  paquetes: PAQUETES,
  // Secciones de Recopiladores (ADR 0046).
  "plan-recoleccion": CURSOS,
  materiales: EDITOR,
  "entrega-campo": TRASPASO,
  // Secciones de Fichas QR.
  preparacion: CURSOS,
  fichas: EDITOR,
  paquete: PAQUETES,
  // El módulo se registraba con una única sección homónima.
  recopiladores: CURSOS,
  // Nombre corto del ADR 0046, por si se escribe a mano.
  plan: CURSOS,
};

/**
 * Pestañas viejas que, dentro de su sección vieja, nombran una vista de hoy.
 * Van antes que la tabla general porque `origen` es a la vez pestaña vieja y
 * sección nueva.
 */
const ALIAS_EN_SECCION: Readonly<Record<string, Readonly<Record<string, DireccionRecopiladores>>>> = {
  unidades: { lista: CURSOS, origen: FUENTE },
  catalogo: { tipos: { seccion: "material", pestana: "tipos" }, editor: EDITOR },
};

/**
 * Paneles que viven en una pestaña concreta. `rehacer-plan` se abría sobre la
 * lista; desde E1e la acción vive sólo en Origen de la lista, así que un enlace
 * guardado `?seccion=unidades&panel=rehacer-plan` aterriza ahí con el diálogo
 * abierto.
 */
const PESTANA_DEL_PANEL: Readonly<Record<string, DireccionRecopiladores>> = {
  "rehacer-plan": FUENTE,
};

/** Sólo las claves propias de una tabla: `constructor` o `toString` en la URL no son alias. */
function propia(tabla: object, clave: string): boolean {
  return Object.prototype.hasOwnProperty.call(tabla, clave);
}

function delPanelPedido(panelCrudo?: string | null): DireccionRecopiladores | null {
  const panel = (panelCrudo ?? "").trim().toLowerCase();
  return propia(PESTANA_DEL_PANEL, panel) ? PESTANA_DEL_PANEL[panel] : null;
}

function esSeccion(valor: string): valor is RecopiladoresSeccion {
  return (SECCIONES as readonly string[]).includes(valor);
}

function pestanasDe(seccion: RecopiladoresSeccion): readonly string[] {
  return PESTANAS_POR_SECCION[seccion];
}

function primeraPestana(seccion: RecopiladoresSeccion): RecopiladoresPestana {
  return pestanasDe(seccion)[0] as RecopiladoresPestana;
}

/**
 * Resuelve la dirección a partir de lo que traiga la URL, en el orden en que la
 * información es confiable: primero una pestaña conocida (dice sección y
 * pestaña), después la sección, y al final el aterrizaje por defecto.
 */
export function resolverDireccion(
  seccionCruda?: string | null,
  pestanaCruda?: string | null,
  panelCrudo?: string | null,
): DireccionRecopiladores {
  const delPanel = delPanelPedido(panelCrudo);
  if (delPanel) {
    const base = resolverSinPanel(seccionCruda, pestanaCruda);
    if (base.seccion === delPanel.seccion) return delPanel;
    return base;
  }
  return resolverSinPanel(seccionCruda, pestanaCruda);
}

function resolverSinPanel(
  seccionCruda?: string | null,
  pestanaCruda?: string | null,
): DireccionRecopiladores {
  const seccionPedida = (seccionCruda ?? "").trim().toLowerCase();
  const pestanaPedida = (pestanaCruda ?? "").trim().toLowerCase();

  // Una sección canónica es una afirmación de la app; una sección vieja es solo
  // un enlace guardado. Solo la primera puede vetar el alias de la pestaña.
  const seccionCanonica = esSeccion(seccionPedida) ? seccionPedida : null;
  const seccionAlias = seccionCanonica || !propia(ALIAS_SECCION, seccionPedida) ? null : ALIAS_SECCION[seccionPedida];

  const enSeccionVieja = propia(ALIAS_EN_SECCION, seccionPedida) && propia(ALIAS_EN_SECCION[seccionPedida], pestanaPedida)
    ? ALIAS_EN_SECCION[seccionPedida][pestanaPedida]
    : null;
  if (!seccionCanonica && enSeccionVieja) return enSeccionVieja;

  if (pestanaPedida) {
    if (
      seccionCanonica &&
      (pestanasDe(seccionCanonica) as readonly string[]).includes(pestanaPedida)
    ) {
      return { seccion: seccionCanonica, pestana: pestanaPedida as RecopiladoresPestana };
    }
    const alias = propia(ALIAS_PESTANA, pestanaPedida) ? ALIAS_PESTANA[pestanaPedida] : null;
    // La pestaña vieja es más específica que la sección vieja —`enlaces` dice
    // más que `preparacion`— así que manda mientras la URL no haya nombrado una
    // sección canónica distinta.
    if (alias && (!seccionCanonica || seccionCanonica === alias.seccion)) return alias;
  }

  if (seccionCanonica) return { seccion: seccionCanonica, pestana: primeraPestana(seccionCanonica) };
  if (seccionAlias) {
    return typeof seccionAlias === "string"
      ? { seccion: seccionAlias, pestana: primeraPestana(seccionAlias) }
      : seccionAlias;
  }
  return DIRECCION_INICIAL;
}

/** `true` si la dirección de la URL ya está en forma canónica. */
export function esDireccionCanonica(
  seccionCruda?: string | null,
  pestanaCruda?: string | null,
  panelCrudo?: string | null,
): boolean {
  const seccion = (seccionCruda ?? "").trim().toLowerCase();
  const pestana = (pestanaCruda ?? "").trim().toLowerCase();
  if (!esSeccion(seccion)) return false;
  if (!(pestanasDe(seccion) as readonly string[]).includes(pestana)) return false;
  const delPanel = delPanelPedido(panelCrudo);
  return !delPanel || delPanel.seccion !== seccion || delPanel.pestana === pestana;
}

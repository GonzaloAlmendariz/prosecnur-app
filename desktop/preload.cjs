// =============================================================================
// preload.cjs — bridge seguro entre el renderer (React) y el main (Node)
// =============================================================================
// El renderer corre con sandbox + contextIsolation + nodeIntegration=false,
// así que no puede usar APIs de Electron/Node directamente. Este preload
// expone una superficie mínima vía `contextBridge.exposeInMainWorld`:
//
//   window.prosecnurApi.openProjectDialog()
//   window.prosecnurApi.saveProjectDialog(defaultName)
//   window.prosecnurApi.saveEntregableDialog({ defaultName, filters })
//   window.prosecnurApi.getRecentProjects()
//   window.prosecnurApi.pushRecentProject(path)
//   window.prosecnurApi.onMenuCommand(callback)  // recibe 'project:save' etc.
//   window.prosecnurApi.onAppCloseRequest(callback)
//   window.prosecnurApi.mostrarEnCarpeta(ruta) / abrirArchivo(ruta)
//   window.prosecnurApi.onDescargaTerminada(callback)
//   window.prosecnurApi.projects.{list,onChange,open,create,enter,close,current,showLobby,refresh,tope}
//
// Cada función es un wrapper de `ipcRenderer.invoke('handler', args)` que
// el main resuelve con `ipcMain.handle('handler', ...)`. Patrón
// idiomático Electron 28+.

const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("prosecnurApi", {
  // ----- Diálogos de archivo --------------------------------------------------

  // Abre el dialog "Open" filtrado a *.pulso. Devuelve un path absoluto o
  // null si el user cancela.
  openProjectDialog: (opts) => ipcRenderer.invoke("project:openDialog", opts || {}),

  // Abre el dialog "Save" para un nuevo .pulso. defaultName se usa como
  // sugerencia (sin extensión — el filter agrega .pulso).
  saveProjectDialog: (defaultName, opts) =>
    ipcRenderer.invoke("project:saveDialog", { defaultName, ...(opts || {}) }),

  // Dialog "Save" para un entregable cualquiera (codebook, reporte, etc.).
  // opts: { defaultName, defaultPath, filters: [{name, extensions[]}] }
  saveEntregableDialog: (opts) =>
    ipcRenderer.invoke("project:saveEntregableDialog", opts || {}),

  // ----- Recientes ------------------------------------------------------------

  // Devuelve un array de hasta 5 paths absolutos a .pulso recientes.
  getRecentProjects: () => ipcRenderer.invoke("project:getRecent"),

  // Path .pulso recibido al abrir la app desde asociación de archivo
  // (doble click en Explorer). Se consume una vez por arranque.
  getLaunchProject: () => ipcRenderer.invoke("project:getLaunchProject"),

  // Agrega/promueve un path en la lista de recientes (lo mueve al top).
  pushRecentProject: (path) =>
    ipcRenderer.invoke("project:pushRecent", { path }),

  // Quita un path de la lista de recientes. NO toca el archivo en disco.
  removeRecentProject: (path) =>
    ipcRenderer.invoke("project:removeRecent", { path }),

  // ----- Proyectos abiertos (ADR 0154) --------------------------------------
  // Contrato congelado en docs/adrs/0154: hasta tres proyectos, cada uno en su
  // backend. El proceso principal abre, prepara (de a uno), entra y cierra; el
  // renderer sólo pide y escucha. Los ids y rutas se validan en main.
  projects: {
    list: () => ipcRenderer.invoke("projects:list"),
    onChange: (callback) => {
      const handler = (_event, lista) => callback(lista);
      ipcRenderer.on("projects:changed", handler);
      return () => ipcRenderer.removeListener("projects:changed", handler);
    },
    open: (path) =>
      ipcRenderer.invoke("projects:open", { path: typeof path === "string" ? path : undefined }),
    create: () => ipcRenderer.invoke("projects:create"),
    enter: (id) => ipcRenderer.invoke("projects:enter", { id: String(id || "") }),
    close: (id) => ipcRenderer.invoke("projects:close", { id: String(id || "") }),
    save: (id) => ipcRenderer.invoke("projects:save", { id: String(id || "") }),
    current: () => ipcRenderer.invoke("projects:current"),
    showLobby: () => ipcRenderer.invoke("projects:showLobby"),
    refresh: (id) => ipcRenderer.invoke("projects:refresh", { id: String(id || "") }),
    anotarGuardado: (resumen) => ipcRenderer.invoke("projects:anotarGuardado", resumen),
    tope: 3,
  },

  // ----- Entregables (ADR 0133, fase 3) -------------------------------------

  // El main valida la ruta (Descargas o <proyecto>/Entregables, extensión de
  // entregable) y responde { ok: true } o { ok: false, motivo }.
  mostrarEnCarpeta: (ruta) =>
    ipcRenderer.invoke("entregable:mostrarEnCarpeta", { ruta }),

  abrirArchivo: (ruta) =>
    ipcRenderer.invoke("entregable:abrir", { ruta }),

  // Aviso del main cuando termina una descarga sin diálogo:
  // { estado: "completed" | "cancelled" | "interrupted", nombre, ruta }.
  onDescargaTerminada: (callback) => {
    const handler = (_event, descarga) => callback(descarga);
    ipcRenderer.on("descarga:terminada", handler);
    return () => ipcRenderer.removeListener("descarga:terminada", handler);
  },

  // ----- Hugging Face ---------------------------------------------------------

  getHfSettings: () => ipcRenderer.invoke("hf:getSettings"),

  rememberSuccessfulHfToken: (settings) =>
    ipcRenderer.invoke("hf:rememberSuccessfulToken", settings || {}),

  publishDashboardWithSavedToken: (settings) =>
    ipcRenderer.invoke("hf:publishDashboard", settings || {}),

  checkHfToken: (settings) =>
    ipcRenderer.invoke("hf:checkToken", settings || {}),

  forgetHfToken: (id) =>
    ipcRenderer.invoke("hf:forgetToken", { id }),

  rememberHfDestination: (settings) =>
    ipcRenderer.invoke("hf:rememberDestination", settings || {}),

  saveHfDefaultNamespace: (namespace) =>
    ipcRenderer.invoke("hf:saveDefaultNamespace", { namespace }),

  forgetHfDestination: (id) =>
    ipcRenderer.invoke("hf:forgetDestination", { id }),

  // ----- Eventos del menú nativo (main → renderer) ----------------------------

  // Suscribe a comandos del menú "Archivo" del main process. callback
  // recibe el nombre del comando, ej. "project:save", "project:open",
  // "project:new", "project:saveAs", "project:close".
  onMenuCommand: (callback) => {
    const handler = (_event, command) => callback(command);
    ipcRenderer.on("menu:command", handler);
    // Devolver un cleanup function para useEffect.
    return () => ipcRenderer.removeListener("menu:command", handler);
  },

  // El main process intercepta X/Cmd+Q/Salir y pide al renderer que decida
  // si debe guardar antes. El renderer confirma cuando ya puede cerrar.
  onAppCloseRequest: (callback) => {
    const handler = () => callback();
    ipcRenderer.on("app:close-request", handler);
    return () => ipcRenderer.removeListener("app:close-request", handler);
  },

  confirmAppClose: () => ipcRenderer.invoke("app:confirmClose"),

  // Ajustes, Pantalla: tamaño de la interfaz de toda la ventana, guardado en el
  // equipo y aplicado por main.cjs a cada proyecto (preferencias.cjs).
  tamanoInterfaz: {
    leer: () => ipcRenderer.invoke("ventana:tamano"),
    fijar: (factor) => ipcRenderer.invoke("ventana:fijarTamano", { factor: Number(factor) }),
  },

  // Aviso del sistema al terminar una tarea larga y avance en el icono (avisos.cjs).
  avisos: {
    leer: () => ipcRenderer.invoke("avisos:leer"),
    fijar: (activos) => ipcRenderer.invoke("avisos:fijar", { activos: Boolean(activos) }),
    tareaTerminada: ({ tarea, estudio, ruta } = {}) => ipcRenderer.invoke("avisos:tareaTerminada", { tarea, estudio, ruta }),
    avance: (valor) => ipcRenderer.invoke("avisos:avance", { valor }),
    alAbrir: (callback) => {
      const handler = (_event, ruta) => callback(ruta);
      ipcRenderer.on("avisos:abrir", handler);
      return () => ipcRenderer.removeListener("avisos:abrir", handler);
    },
    alEntrar: (callback) => {
      const handler = (_event, id) => callback(id);
      ipcRenderer.on("avisos:entrar", handler);
      return () => ipcRenderer.removeListener("avisos:entrar", handler);
    },
  },

  setAppCloseGuardReady: (ready) => {
    ipcRenderer.send("app:closeGuardReady", Boolean(ready));
  }
});

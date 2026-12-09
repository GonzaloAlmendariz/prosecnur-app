# Descriptor del artefacto público y marca de un .pulso preparado para publicar.
#
# Lo que queda del modo público del tablero anterior (ADR 0158, que retira su motor): el descriptor que sirve
# /api/public/artifact (router_sistema.R) y la marca que el runtime público (launcher/launch_server.R) exige
# antes de arrancar. Los Spaces de Monitoreo ya publicados siguen leyendo los dos.

.public_artifact_scalar <- function(x, default = "") {
  value <- as.character(x %||% default)[1]
  if (is.na(value) || !nzchar(value)) default else value
}

.public_artifact_normalize <- function(artifact = NULL, fallback_title = "") {
  artifact <- artifact %||% list()
  kind <- .public_artifact_scalar(artifact$kind, "dashboard")
  if (!kind %in% c("dashboard", "monitoreo")) kind <- "dashboard"
  audience <- .public_artifact_scalar(artifact$audience, if (identical(kind, "monitoreo")) "client" else "")
  if (identical(kind, "monitoreo") && !audience %in% c("client", "internal")) audience <- "client"
  public_scope <- .public_artifact_scalar(
    artifact$public_scope,
    if (identical(kind, "monitoreo")) "aggregate" else "dashboard"
  )
  title <- .public_artifact_scalar(artifact$title, fallback_title %||% "")
  list(
    kind = kind,
    title = title,
    module = .public_artifact_scalar(artifact$module, if (identical(kind, "monitoreo")) "monitoreo" else "dashboard"),
    public_scope = public_scope,
    audience = audience,
    profile_family = .public_artifact_scalar(artifact$profile_family, ""),
    publication_family = .public_artifact_scalar(artifact$publication_family, artifact$monitoring_family %||% ""),
    monitoring_family = .public_artifact_scalar(artifact$monitoring_family, artifact$publication_family %||% artifact$profile_family %||% ""),
    destination = .public_artifact_scalar(artifact$destination, if (identical(kind, "monitoreo")) "google_sheets" else ""),
    source = .public_artifact_scalar(artifact$source, if (identical(kind, "monitoreo")) "publication_model" else ""),
    namespace = .public_artifact_scalar(artifact$namespace, ""),
    space_name = .public_artifact_scalar(artifact$space_name, ""),
    repo_id = .public_artifact_scalar(artifact$repo_id, ""),
    app_url = .public_artifact_scalar(artifact$app_url, ""),
    space_url = .public_artifact_scalar(
      artifact$space_url,
      artifact$url %||% if (nzchar(.public_artifact_scalar(artifact$repo_id, ""))) {
        sprintf("https://huggingface.co/spaces/%s", .public_artifact_scalar(artifact$repo_id, ""))
      } else {
        artifact$app_url %||% ""
      }
    ),
    sheet_url = .public_artifact_scalar(artifact$sheet_url, ""),
    last_used_at = .public_artifact_scalar(artifact$last_used_at, artifact$published_at %||% ""),
    publication_sections = artifact$publication_sections %||% list(),
    report_scope = .public_artifact_scalar(artifact$report_scope, ""),
    published_at = .public_artifact_scalar(artifact$published_at, "")
  )
}

# La marca de un .pulso armado por esta ruta. El runtime público
# (launcher/launch_server.R) se niega a arrancar sin ella: un deploy manual no
# puede subir por error el .pulso entero del proyecto.
PUBLICACION_SCHEMA <- "publicacion/v1"

.publicacion_marca <- function(lista) {
  list(schema = PUBLICACION_SCHEMA, lista = lista, preparada_en = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"))
}

#' ¿El estado viene de un .pulso preparado para publicar?
#' @keywords internal
.publicacion_preparada <- function(s) {
  m <- if (is.list(s)) s[["publicacion_preparada"]] else NULL
  is.list(m) && identical(as.character(m$schema %||% "")[1], PUBLICACION_SCHEMA)
}

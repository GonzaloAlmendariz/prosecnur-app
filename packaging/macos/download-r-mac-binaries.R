#!/usr/bin/env Rscript
# Descarga binarios .tgz de mac para la resolución exacta de api/renv.lock.
# Hermano del download-r-win-binaries.R pero para macOS.
#
# Uso:
#   Rscript download-r-mac-binaries.R <out-dir> <r-version> <arch>
#   donde <arch> es "arm64" o "x86_64".

args <- commandArgs(trailingOnly = TRUE)
out_arg <- if (length(args) >= 1) args[[1]] else ""
r_version <- if (length(args) >= 2) args[[2]] else ""
arch <- if (length(args) >= 3) args[[3]] else ""
if (!nzchar(out_arg) || !nzchar(r_version) || !arch %in% c("arm64", "x86_64")) {
  stop("Uso: Rscript download-r-mac-binaries.R <out-dir> <r-version> <arm64|x86_64>", call. = FALSE)
}
dir.create(out_arg, recursive = TRUE, showWarnings = FALSE)
out_dir <- normalizePath(out_arg, mustWork = TRUE)

r_minor <- sub("^(\\d+\\.\\d+).*$", "\\1", r_version)

# La fecha del snapshot vive en packaging/r-snapshot-date.txt, fuente única
# compartida con el descargador de Windows (ADR 0059): las dos plataformas leen
# el mismo calendario y lock + fecha avanzan juntos en el mismo commit.
read_snapshot_date <- function() {
  snapshot_path <- file.path(getwd(), "packaging", "r-snapshot-date.txt")
  if (!file.exists(snapshot_path)) {
    stop(
      "Ejecuta este script desde la raíz del repo; no encontré packaging/r-snapshot-date.txt.",
      call. = FALSE
    )
  }
  lines <- readLines(snapshot_path, warn = FALSE, encoding = "UTF-8")
  snapshot_date <- if (length(lines)) trimws(lines[[1]]) else ""
  if (!grepl("^[0-9]{4}-[0-9]{2}-[0-9]{2}$", snapshot_date) ||
      is.na(as.Date(snapshot_date, format = "%Y-%m-%d"))) {
    stop(
      "packaging/r-snapshot-date.txt debe contener una fecha ISO (AAAA-MM-DD) real.",
      call. = FALSE
    )
  }
  snapshot_date
}

test_repository <- Sys.getenv("PROSECNUR_BINARY_TEST_REPOSITORY")
if (nzchar(test_repository)) {
  if (!identical(Sys.getenv("PROSECNUR_BINARY_TEST_MODE"), "1")) {
    stop("PROSECNUR_BINARY_TEST_REPOSITORY solo se permite en modo de prueba.", call. = FALSE)
  }
  contrib <- sub("/+$", "", test_repository)
} else {
  # El índice vivo de CRAN macOS caduca sin que ningún commit cambie (deriva
  # intra-run documentada en el ADR 0059). El snapshot fechado de Posit sirve
  # el mismo layout binario por arquitectura y además publica un Hash MD5
  # autoritativo por archivo:
  #   bin/macosx/big-sur-arm64/contrib/<r-minor>/   (Apple Silicon)
  #   bin/macosx/big-sur-x86_64/contrib/<r-minor>/  (Intel)
  contrib <- sprintf(
    "https://packagemanager.posit.co/cran/%s/bin/macosx/big-sur-%s/contrib/%s",
    read_snapshot_date(),
    arch,
    r_minor
  )
}

lock_path <- file.path(getwd(), "api", "renv.lock")
if (!file.exists(lock_path)) {
  stop("Ejecuta este script desde la raíz del repo; no encontré api/renv.lock.", call. = FALSE)
}

extract_field <- function(lines, field) {
  line <- lines[grepl(sprintf('^\\s*"%s"\\s*:', field), lines)]
  if (!length(line)) return(NA_character_)
  sub(sprintf('^\\s*"%s"\\s*:\\s*"([^"]+)".*$', field), "\\1", line[[1]])
}

read_lock_records <- function(file) {
  lines <- readLines(file, warn = FALSE, encoding = "UTF-8")
  packages_start <- grep('^  "Packages"\\s*:\\s*\\{', lines)
  if (length(packages_start) != 1) stop("api/renv.lock no contiene Packages.", call. = FALSE)
  r_lines <- lines[seq_len(packages_start - 1)]
  lock_r <- extract_field(r_lines, "Version")
  records <- list()
  current <- NULL
  block <- character()
  for (line in lines[(packages_start + 1):length(lines)]) {
    start <- regexec('^    "([^"]+)"\\s*:\\s*\\{$', line)
    captured <- regmatches(line, start)[[1]]
    if (length(captured) == 2) {
      current <- captured[[2]]
      block <- character()
      next
    }
    if (!is.null(current) && grepl("^    \\},?$", line)) {
      records[[current]] <- list(
        package = extract_field(block, "Package"),
        version = extract_field(block, "Version"),
        source = extract_field(block, "Source"),
        repository = extract_field(block, "Repository"),
        source_md5 = extract_field(block, "MD5sum")
      )
      current <- NULL
      next
    }
    if (!is.null(current)) block <- c(block, line)
  }
  list(r_version = lock_r, packages = records)
}

lock <- read_lock_records(lock_path)
if (!identical(r_version, lock$r_version) || as.character(getRversion()) != lock$r_version) {
  stop(
    "El lock, el argumento y el runtime deben usar R ", lock$r_version,
    " (argumento=", r_version, "; runtime=", as.character(getRversion()), ").",
    call. = FALSE
  )
}
packages <- sort(names(lock$packages))
invalid <- packages[!vapply(
  packages,
  function(package) {
    record <- lock$packages[[package]]
    identical(record$package, package) &&
      identical(record$source, "Repository") &&
      identical(record$repository, "CRAN") &&
      grepl("^[0-9a-f]{32}$", record$source_md5)
  },
  logical(1)
)]
if (length(invalid)) {
  stop("Registros inválidos en api/renv.lock: ", paste(invalid, collapse = ", "), call. = FALSE)
}

cat("[Prosecnur] Leyendo indice CRAN macOS (", arch, "): ", contrib, "\n", sep = "")
db <- available.packages(contriburl = contrib, fields = c("Hash", "MD5sum"))
missing <- setdiff(packages, rownames(db))
mismatched <- intersect(packages, rownames(db))
mismatched <- mismatched[vapply(
  mismatched,
  function(package) !identical(db[package, "Version"], lock$packages[[package]]$version),
  logical(1)
)]
if (length(missing) || length(mismatched)) {
  details <- c(
    if (length(missing)) paste0("ausentes: ", paste(missing, collapse = ", ")),
    if (length(mismatched)) paste0(
      "versión distinta: ",
      paste(sprintf(
        "%s lock=%s CRAN=%s",
        mismatched,
        vapply(lock$packages[mismatched], `[[`, character(1), "version"),
        db[mismatched, "Version"]
      ), collapse = ", ")
    )
  )
  stop("CRAN macOS ", arch, " no satisface el lock (", paste(details, collapse = "; "), ").", call. = FALSE)
}
if (identical(Sys.getenv("PROSECNUR_BINARY_CHECK_ONLY"), "1")) {
  cat("[Prosecnur] Lock satisfecho por CRAN macOS ", arch, ": ", length(packages), " paquetes exactos.\n", sep = "")
  quit(save = "no", status = 0)
}

expected_files <- sprintf(
  "%s_%s.tgz",
  packages,
  vapply(lock$packages[packages], `[[`, character(1), "version")
)
cache_marker_name <- ".prosecnur-r-binary-cache"
cache_marker_value <- paste("prosecnur-r-binary-cache-v1", "macos", arch, r_version, sep = ":")

claim_cache <- function(directory) {
  root <- normalizePath(directory, mustWork = TRUE)
  unsafe_roots <- unique(c(
    normalizePath("/", mustWork = TRUE),
    normalizePath(getwd(), mustWork = TRUE),
    normalizePath(path.expand("~"), mustWork = TRUE),
    normalizePath(tempdir(), mustWork = TRUE),
    normalizePath(dirname(tempdir()), mustWork = TRUE)
  ))
  if (root %in% unsafe_roots || identical(dirname(root), root)) {
    stop("Directorio de caché inseguro: ", root, call. = FALSE)
  }
  entries <- list.files(root, all.files = TRUE, no.. = TRUE, full.names = TRUE)
  marker <- file.path(root, cache_marker_name)
  if (marker %in% entries) {
    if (dir.exists(marker) || nzchar(Sys.readlink(marker))) {
      stop("Sentinel de caché inválido: ", marker, call. = FALSE)
    }
    marker_contents <- paste(readLines(marker, warn = FALSE, encoding = "UTF-8"), collapse = "\n")
    if (!identical(marker_contents, cache_marker_value)) {
      stop("El sentinel no corresponde a este caché macOS.", call. = FALSE)
    }
    return(invisible(root))
  }
  if (length(entries)) {
    info <- file.info(entries)
    names <- basename(entries)
    known_legacy <- !is.na(info$isdir) &
      !info$isdir &
      !nzchar(Sys.readlink(entries)) &
      (names == "manifest.csv" | grepl("^[A-Za-z][A-Za-z0-9.]*_[0-9][A-Za-z0-9.-]*\\.tgz$", names))
    if (!all(known_legacy)) {
      stop(
        "Caché sin sentinel contiene entradas ajenas; se rechaza sin borrar: ",
        paste(names[!known_legacy], collapse = ", "),
        call. = FALSE
      )
    }
  }
  writeLines(cache_marker_value, marker, useBytes = TRUE)
  if (!file.exists(marker)) stop("No se pudo crear el sentinel del caché.", call. = FALSE)
  invisible(root)
}

prune_cache <- function(directory, expected_names) {
  root <- normalizePath(directory, mustWork = TRUE)
  entries <- list.files(root, all.files = TRUE, no.. = TRUE, full.names = TRUE)
  expected_names <- c(expected_names, cache_marker_name)
  extras <- entries[!basename(entries) %in% expected_names]
  for (entry in extras) {
    if (!identical(normalizePath(dirname(entry), mustWork = TRUE), root)) {
      stop("Entrada fuera del caché durante la poda: ", entry, call. = FALSE)
    }
    unlink(entry, recursive = TRUE, force = TRUE)
    if (file.exists(entry) || dir.exists(entry)) {
      stop("No se pudo podar del caché: ", entry, call. = FALSE)
    }
  }
}

# El índice del snapshot publica el MD5 del binario en `Hash`; los espejos
# CRAN clásicos usaban `MD5sum`. Se acepta cualquiera de los dos campos con
# forma de MD5 y se falla cerrado si ninguno existe: sin checksum autoritativo
# no se acepta ni caché ni descarga.
expected_binary_md5 <- function(package, index = db) {
  for (field in c("MD5sum", "Hash")) {
    if (!field %in% colnames(index)) next
    candidate <- as.character(index[package, field])
    if (!is.na(candidate) && grepl("^[0-9A-Fa-f]{32}$", candidate)) {
      return(tolower(candidate))
    }
  }
  stop(
    "El índice macOS no publica un checksum MD5 autoritativo para ",
    package,
    ".",
    call. = FALSE
  )
}

# La plataforma que declara cada binario tiene que ser la de la arquitectura
# del bundle. R >= 4.6 (utils:::.is.built.compatible) compara el campo Built de
# la copia del DESCRIPTION guardada en Meta/package.rds y rechaza la
# instalación si no coincide. El snapshot de Posit sirvió para arm64 rsvg 2.7.0
# y sodium 1.4.0 con .so arm64 pero Built de x86_64 y la app no arrancaba en
# Macs con R 4.6 (Prosecnur 0.11.2). Se revisan las dos copias del campo; el
# Built$Platform de package.rds no se mira porque R no lo usa. Los paquetes sin
# código compilado declaran plataforma vacía y valen para cualquier
# arquitectura.
expected_platform_prefix <- if (identical(arch, "arm64")) "aarch64-apple-darwin" else "x86_64-apple-darwin"

binary_platforms <- function(path, package) {
  exdir <- tempfile("prosecnur-built-")
  on.exit(unlink(exdir, recursive = TRUE, force = TRUE), add = TRUE)
  members <- paste0(package, c("/DESCRIPTION", "/Meta/package.rds"))
  status <- suppressWarnings(tryCatch(
    utils::untar(path, files = members, exdir = exdir),
    error = function(e) 1L
  ))
  desc_path <- file.path(exdir, members[[1]])
  meta_path <- file.path(exdir, members[[2]])
  if (!identical(as.integer(status), 0L) || !file.exists(desc_path) || !file.exists(meta_path)) {
    stop("No se pudo leer DESCRIPTION y Meta/package.rds dentro de ", basename(path), ".", call. = FALSE)
  }
  built <- read.dcf(desc_path, fields = "Built")[1, "Built"]
  if (is.na(built) || !nzchar(built)) stop(basename(path), " no declara el campo Built.", call. = FALSE)
  platform_of <- function(value) {
    parts <- trimws(strsplit(value, ";", fixed = TRUE)[[1]])
    if (length(parts) >= 2) parts[[2]] else ""
  }
  meta_built <- readRDS(meta_path)$DESCRIPTION[["Built"]]
  if (is.null(meta_built) || is.na(meta_built) || !nzchar(meta_built)) {
    stop(basename(path), " no declara Built en Meta/package.rds.", call. = FALSE)
  }
  c(description = platform_of(built), package_rds = platform_of(meta_built))
}

platform_matches_arch <- function(platform) {
  !nzchar(platform) || startsWith(platform, expected_platform_prefix)
}

# Excepciones fijadas en el repo para binarios defectuosos del snapshot
# (plataforma equivocada en Built, o enlazados a librerías que macOS no trae):
# URL exacta y MD5 escritos en el commit, nunca un índice vivo (ADR 0059). Si la
# URL deja de servir ese archivo, el build falla.
#
# `lock_version` vacío significa la misma versión del lock. Cuando CRAN ya no
# sirve la versión del lock, una fila puede fijar otra `version` declarando en
# `lock_version` la que reemplaza; el manifest registra las dos. Solo afecta al
# bundle de macOS: Windows sigue instalando la versión del lock.
read_binary_overrides <- function() {
  overrides_path <- file.path(getwd(), "packaging", "macos", "binary-overrides.csv")
  empty <- data.frame(
    package = character(), version = character(), lock_version = character(), arch = character(),
    url = character(), binary_md5 = character(), stringsAsFactors = FALSE
  )
  if (!file.exists(overrides_path)) return(empty)
  overrides <- utils::read.csv(overrides_path, colClasses = "character", stringsAsFactors = FALSE)
  if (!"lock_version" %in% names(overrides)) overrides$lock_version <- rep("", nrow(overrides))
  overrides$lock_version[is.na(overrides$lock_version)] <- ""
  fields <- names(empty)
  if (!all(fields %in% names(overrides)) || anyNA(overrides[fields]) ||
      any(!grepl("^[0-9a-f]{32}$", overrides$binary_md5)) ||
      any(!overrides$arch %in% c("arm64", "x86_64")) ||
      any(!grepl("^(https|file)://", overrides$url)) ||
      any(basename(sub("[?#].*$", "", overrides$url)) != sprintf("%s_%s.tgz", overrides$package, overrides$version)) ||
      any(overrides$lock_version == overrides$version) ||
      anyDuplicated(overrides[c("package", "arch")])) {
    stop("packaging/macos/binary-overrides.csv no cumple su contrato.", call. = FALSE)
  }
  overrides <- overrides[overrides$arch == arch, fields, drop = FALSE]
  overrides$replaces <- ifelse(nzchar(overrides$lock_version), overrides$lock_version, overrides$version)
  overrides
}
binary_overrides <- read_binary_overrides()
stale_overrides <- binary_overrides$package[!vapply(
  seq_len(nrow(binary_overrides)),
  function(i) {
    package <- binary_overrides$package[[i]]
    package %in% packages && identical(lock$packages[[package]]$version, binary_overrides$replaces[[i]])
  },
  logical(1)
)]
if (length(stale_overrides)) {
  stop(
    "binary-overrides.csv fija versiones que ya no están en el lock: ",
    paste(stale_overrides, collapse = ", "),
    call. = FALSE
  )
}
lock_versions <- vapply(lock$packages[packages], `[[`, character(1), "version")
bundle_versions <- lock_versions
bundle_versions[binary_overrides$package] <- binary_overrides$version
expected_files <- sprintf("%s_%s.tgz", packages, bundle_versions[packages])

# Un binario que enlaza una librería fuera de macOS y de R (por ejemplo XQuartz
# en /opt/X11 o Homebrew en /opt/homebrew) instala sin error pero no carga en
# una Mac que no la tenga: el gdtools 0.5.1 del snapshot de Posit dejaba sin
# rvg ni flextable a quien no tenía XQuartz. Se lee la tabla de enlaces de cada
# .so con otool; sin otool el build falla, porque no puede comprobarlo.
allowed_link_pattern <- "^(/usr/lib/|/System/|/Library/Frameworks/R\\.framework/|@rpath/|@loader_path/|@executable_path/)"
otool_bin <- if (identical(Sys.getenv("PROSECNUR_BINARY_TEST_MODE"), "1") && nzchar(Sys.getenv("PROSECNUR_OTOOL"))) {
  Sys.getenv("PROSECNUR_OTOOL")
} else {
  "otool"
}
foreign_links <- function(path, package) {
  exdir <- tempfile("prosecnur-links-")
  on.exit(unlink(exdir, recursive = TRUE, force = TRUE), add = TRUE)
  dir.create(exdir)
  suppressWarnings(utils::untar(path, exdir = exdir))
  libs <- list.files(file.path(exdir, package, "libs"), pattern = "\\.(so|dylib)$", recursive = TRUE, full.names = TRUE)
  libs <- libs[!grepl("\\.dSYM/", libs)]
  if (!length(libs)) return(character())
  if (!nzchar(Sys.which(otool_bin))) {
    stop("Falta otool para revisar los enlaces de ", basename(path), ".", call. = FALSE)
  }
  found <- character()
  for (lib in libs) {
    out <- suppressWarnings(system2(otool_bin, c("-L", shQuote(lib)), stdout = TRUE, stderr = TRUE))
    status <- attr(out, "status")
    if (!is.null(status) && status != 0) {
      stop("otool no pudo leer ", basename(lib), " de ", basename(path), ".", call. = FALSE)
    }
    linked <- trimws(sub("\\s*\\(compatibility.*$", "", out[-1]))
    linked <- linked[nzchar(linked) & grepl("/", linked, fixed = TRUE)]
    found <- c(found, linked[!grepl(allowed_link_pattern, linked)])
  }
  unique(found)
}

claim_cache(out_dir)
prune_cache(out_dir, expected_files)
cat("[Prosecnur] Paquetes mac (", arch, ") a descargar: ", length(packages), "\n", sep = "")
binary_md5 <- setNames(character(length(packages)), packages)
binary_platform <- setNames(character(length(packages)), packages)
binary_origin <- setNames(character(length(packages)), packages)
for (pkg in packages) {
  version <- bundle_versions[[pkg]]
  file <- sprintf("%s_%s.tgz", pkg, version)
  dest <- file.path(out_dir, file)
  override <- binary_overrides[binary_overrides$package == pkg, , drop = FALSE]
  if (nrow(override)) {
    url <- override$url[[1]]
    expected_md5 <- override$binary_md5[[1]]
    origin <- "override"
  } else {
    url <- paste0(contrib, "/", file)
    expected_md5 <- expected_binary_md5(pkg)
    origin <- "snapshot"
  }
  if (dir.exists(dest)) unlink(dest, recursive = TRUE, force = TRUE)
  if (file.exists(dest) && file.info(dest)$size > 0) {
    actual_md5 <- unname(tools::md5sum(dest))
    if (identical(actual_md5, expected_md5)) {
      cat("[cache] ", file, "\n", sep = "")
    } else {
      unlink(dest, force = TRUE)
    }
  }
  if (!file.exists(dest)) {
    cat("[download] ", url, "\n", sep = "")
    utils::download.file(url, dest, mode = "wb", quiet = TRUE)
    if (!file.exists(dest) || file.info(dest)$size <= 0) stop("Descarga vacía: ", url, call. = FALSE)
    actual_md5 <- unname(tools::md5sum(dest))
    if (!identical(actual_md5, expected_md5)) {
      unlink(dest, force = TRUE)
      stop("Checksum binario inválido para ", file, ".", call. = FALSE)
    }
  }
  platforms <- binary_platforms(dest, pkg)
  if (!all(vapply(platforms, platform_matches_arch, logical(1)))) {
    unlink(dest, force = TRUE)
    stop(
      file, " (", origin, ") declara plataforma ",
      paste(sprintf("%s=%s", names(platforms), platforms), collapse = ", "),
      " y el bundle es ", arch, ". R >= 4.6 lo rechazaría al instalar. ",
      "Fija un binario correcto en packaging/macos/binary-overrides.csv.",
      call. = FALSE
    )
  }
  links <- foreign_links(dest, pkg)
  if (length(links)) {
    unlink(dest, force = TRUE)
    stop(
      file, " (", origin, ") enlaza librerías que macOS no trae: ",
      paste(links, collapse = ", "),
      ". No cargaría en una Mac sin ellas. ",
      "Fija un binario autocontenido en packaging/macos/binary-overrides.csv.",
      call. = FALSE
    )
  }
  binary_md5[[pkg]] <- actual_md5
  binary_platform[[pkg]] <- platforms[["description"]]
  binary_origin[[pkg]] <- origin
}

manifest <- data.frame(
  package = packages,
  version = unname(bundle_versions[packages]),
  lock_version = unname(lock_versions[packages]),
  # El MD5 de fuente del lock solo describe la versión del lock.
  source_md5 = ifelse(
    bundle_versions[packages] == lock_versions[packages],
    vapply(lock$packages[packages], `[[`, character(1), "source_md5"),
    ""
  ),
  binary_md5 = unname(binary_md5[packages]),
  file = expected_files,
  arch = arch,
  built_platform = unname(binary_platform[packages]),
  origin = unname(binary_origin[packages]),
  stringsAsFactors = FALSE
)
utils::write.csv(manifest, file.path(out_dir, "manifest.csv"), row.names = FALSE)
actual_entries <- sort(list.files(out_dir, all.files = TRUE, no.. = TRUE))
expected_entries <- sort(c(expected_files, "manifest.csv", cache_marker_name))
if (!identical(actual_entries, expected_entries)) {
  stop("El caché macOS no coincide exactamente con el lock después de descargar.", call. = FALSE)
}
cat("[Prosecnur] Manifest: ", file.path(out_dir, "manifest.csv"), "\n", sep = "")

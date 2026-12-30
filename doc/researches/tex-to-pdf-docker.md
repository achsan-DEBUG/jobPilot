# Open-source Docker images for rendering LaTeX to PDF

Research date: December 29, 2026.

## Executive summary

**Recommendation:** Start with the Island of TeX image, `texlive/texlive`, for a general-purpose
LaTeX-to-PDF compiler. Its full TeX Live distribution supports the existing pdfLaTeX workflow, its
source is openly maintained, and its image was updated on December 27, 2026; actual compatibility
with the project's documents remains to be tested.[^island-readme][^island-tags]

Choose `danteev/texlive` when additional document-processing tools are needed: it extends Island of
TeX and includes Pandoc, Inkscape and other tools, at the cost of a larger
image.[^dante-dockerfile][^dante-tag] If an HTTP API is required, LaTeX-on-HTTP is a direct LaTeX
compilation service, but its AGPL-3.0 license and sandbox requirements need
review.[^http-api][^http-license][^http-sandbox]

None of the images or example commands was executed during this research. Pin the selected image by
digest, test it locally with representative documents, and do not treat Docker alone as a complete
sandbox.

## Comparison

| Candidate                                                                                                                          | Best fit                                                            | Maintenance and platform evidence                                                                                                                                                                              | Main trade-off                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Island of TeX](https://gitlab.com/islandoftex/images/texlive) — `texlive/texlive`                                                 | General-purpose TeX Live CLI; recommended starting point            | `latest` was updated December 27, 2026 and listed Linux amd64 and arm64. The project documents regular rebuilds, but ARM support is described as experimental.[^island-tags][^island-arch]                     | Full TeX Live is substantial; isolate compilation and verify package compatibility. Dockerfiles and tests are MIT-licensed, but bundled contents have their own licenses.[^island-license]                            |
| [DANTE](https://github.com/dante-ev/docker-texlive) — `danteev/texlive`                                                            | TeX Live plus a broad set of publishing tools                       | On December 29, `2026-E` and `latest` pointed to the same image digest; both amd64 and arm64 were published. The workflow schedules builds twice monthly.[^dante-tag][^dante-workflow]                         | The registry reports approximately 4.05 billion bytes for the amd64 `2026-E` image; that is not its unpacked disk size. Bundled components have separate licenses.[^dante-tag][^dante-license]                        |
| [LaTeX-on-HTTP](https://github.com/YtoTech/latex-on-http)                                                                          | Shared HTTP compilation service                                     | Its API accepts source and supporting resources; the inspected repository commit was dated December 23, 2026.[^http-api][^http-commit]                                                                         | AGPL-3.0; service deployment and Bubblewrap sandbox configuration add complexity.[^http-license][^http-sandbox]                                                                                                       |
| [Tectonic](https://github.com/tectonic-typesetting/tectonic) via [a third-party image](https://github.com/WtfJoke/tectonic-docker) | Potential alternative engine for documents verified to work with it | Tectonic 0.17.0 was released July 27, 2026. The third-party registry tags inspected were last pushed July 1, 2026, and the repository reported no license.[^tectonic-release][^tectonic-image][^tectonic-repo] | No maintained official runnable image was verified. Tectonic is XeTeX-derived, not a universal pdfLaTeX replacement; it may fetch missing resources unless run with `--only-cached`.[^tectonic-engine][^tectonic-cli] |

Gotenberg documents HTML and office-document conversion, not LaTeX compilation; it should not be
assumed to turn TeX markup into a typeset PDF.[^gotenberg]

### Image reproducibility and licensing

- On the research date, Island of TeX's Docker Hub `latest` and the GitLab tag
  `TL2026-2026-12-27-full` resolved to the same multi-platform digest,
  `sha256:f6230672f0f2dacc4d1a1393dfb6e70a43ee5713276d6863fb3f2197ac1ba1ef`. The dated tag was
  verified on GitLab, not Docker Hub.[^island-tags][^island-dated]
- Tags can move. A digest fixes the image selected for a deployment; updating that digest should be
  an explicit, tested maintenance step.
- The image-build repositories' licenses do not automatically apply to every included TeX package,
  font or executable. Review the licenses of the actual distributed image
  contents.[^island-license][^dante-license]
- DANTE documents `latest` as its latest released version and `edge` as its development build. Its
  Dockerfile adds many tools beyond its Island of TeX base, so prefer the simpler base unless those
  tools are needed.[^dante-tags][^dante-dockerfile]

## Example: compile with Island of TeX

The following is a **source-verified example, not an executed test**. It assumes PowerShell, Docker
Desktop with Linux containers, an existing `tex-input` directory containing `main.tex` and all
supporting files, and an existing empty `tex-output` directory. Pulling requires network access;
compilation itself disables container networking. Check that the output directory is writable by the
image's `texlive` user.

```powershell
$image = 'texlive/texlive@sha256:f6230672f0f2dacc4d1a1393dfb6e70a43ee5713276d6863fb3f2197ac1ba1ef'
docker pull $image
if ($LASTEXITCODE -ne 0) { throw 'Image pull failed' }

$inputDir = (Resolve-Path .\tex-input).Path
$outputDir = (Resolve-Path .\tex-output).Path

docker run --rm --pull=never --network=none --read-only `
  --user texlive --workdir /input `
  --cap-drop=ALL --security-opt=no-new-privileges `
  --memory=1g --cpus=1 --pids-limit=64 `
  --tmpfs /tmp:rw,nosuid,nodev,size=256m,mode=1777 `
  --env HOME=/tmp --env TEXMFVAR=/tmp/texmf-var `
  --env TEXMFCONFIG=/tmp/texmf-config `
  --mount "type=bind,source=$inputDir,target=/input,readonly" `
  --mount "type=bind,source=$outputDir,target=/out" `
  $image pdflatex -no-shell-escape -interaction=nonstopmode `
  -halt-on-error -file-line-error -output-directory=/out main.tex
if ($LASTEXITCODE -ne 0) { throw 'LaTeX compilation failed' }
```

The expected output is `tex-output\main.pdf`. The image provides a non-root `texlive` user, and the
inspected image configuration has no entrypoint that would interfere with invoking `pdflatex`
directly.[^island-user] Some documents need multiple passes or external tools; the example runs only
one pass and deliberately disables shell escape. Start with a clean output directory: TeX can search
it for input as well.[^tex-man]

The limits shown are illustrative, not validated application requirements. An application must also
implement a wall-clock timeout, bounded output and logs, concurrency limits, and reliable cleanup of
the daemon-managed container. Terminating only the local Docker CLI process must not be assumed to
stop the container.[^docker-resources][^docker-stop]

## Fit for this project

The current working-tree renderer invokes Windows MiKTeX `pdflatex.exe` directly, disables shell
escape and repeats compilation until references stabilize or the pass limit is reached. The
committed `HEAD` inspected during research instead uses `latexmk` through Perl; some initialization,
documentation and tests still reflect that committed approach. These are working-tree observations,
not a recommendation to change or discard existing work.[^project-process][^project-init]

Normal rendering currently uses a Windows AppContainer with no network capability, process and
memory limits, output and time limits, and checks on recorded
inputs.[^project-sandbox][^project-limits] A Linux Docker container on Docker Desktop is a
**different isolation mechanism**, not an automatic equivalent of that Windows
AppContainer.[^desktop][^appcontainer]

Before any replacement:

1. Compile representative local CVs with pdfLaTeX, without transmitting their contents to an
   external service. Verify all packages and fonts, PDF validity, visual layout, links, icons and
   cross-reference convergence.
2. Preserve or deliberately redesign isolation, offline operation, runtime and output limits,
   private PDF delivery and failure handling. Do not mount credentials, unrelated files or the
   Docker socket.[^docker-bind][^docker-security]
3. Account for the renderer cache key and existing fallback behavior when changing the compiler or
   execution model.[^project-cache]
4. Verify Docker Desktop availability, backend behavior, writable bind-mount permissions and cleanup
   on the target Windows installation. The existing renderer's initialization and tests require
   separate compatibility assessment.[^project-init]

No evidence establishes that this particular project or its CVs have been successfully rendered by
any candidate.

## Security considerations

- `-no-shell-escape` explicitly disables the documented TeX shell-escape facility; it does not
  prevent TeX from reading files made available to it or make arbitrary input
  safe.[^tex-shell][^tex-man]
- `--network=none` disables external container networking, but mounted files and sockets can still
  expose data. Docker's own image pulls are separate from the container's network
  setting.[^docker-network][^docker-bind]
- A read-only root filesystem does not make writable mounts read-only. Expose only necessary inputs,
  do not expose secrets, and independently bound writable scratch and
  output.[^docker-bind][^docker-run]
- Run without root or unnecessary Linux capabilities, retain Docker's default seccomp profile, and
  avoid privileged mode. CPU, memory and process limits reduce resource exposure but do not replace
  a wall-clock deadline or a complete isolation strategy.[^docker-seccomp][^docker-resources]
- Treat generated PDFs and logs as untrusted outputs. Docker's isolation depends on its
  configuration and underlying kernel; stronger isolation may be appropriate for the actual threat
  model.[^docker-security]

## Confidence assessment

- **High:** The cited source and registry records support the listed image identities, documented
  compilation behavior, observed tags and stated licenses as of the research date.
- **Medium:** Island of TeX is the best starting point for this project because it supplies the same
  class of TeX Live tooling and supports pdfLaTeX; document compatibility, output fidelity,
  operational limits and Windows bind-mount permissions remain untested.
- **Assumptions:** The desired solution is self-hosted, renders existing LaTeX to PDF, and may be
  integrated with this Windows-based project. A CLI image is preferred unless a shared HTTP service
  is specifically required.
- **Limitations:** No image was pulled or run, no CV was compiled, and no independent benchmark or
  security audit was performed. Registry state and image tags can change. Lexical code search was
  not used; repository-specific observations are from the local working tree rather than an indexed
  commit.

## Footnotes

[^island-readme]:
    [Island of TeX image README at `ba6770be`, lines 11–40 and 61–69](https://gitlab.com/islandoftex/images/texlive/-/blob/ba6770beb91ad1a2b001ac5110243a19bf8a772b/README.md#L11-69).

[^island-tags]:
    [Docker Hub: `texlive/texlive:latest` registry metadata](https://hub.docker.com/v2/repositories/texlive/texlive/tags/latest).

[^island-dated]:
    [GitLab registry: `TL2026-2026-12-27-full` tag metadata](https://gitlab.com/api/v4/projects/12498082/registry/repositories/573747/tags/TL2026-2026-12-27-full).

[^island-arch]:
    [Island of TeX README at `ba6770be`, lines 45–50](https://gitlab.com/islandoftex/images/texlive/-/blob/ba6770beb91ad1a2b001ac5110243a19bf8a772b/README.md#L45-50).

[^island-license]:
    [Island of TeX README at `ba6770be`, lines 122–126](https://gitlab.com/islandoftex/images/texlive/-/blob/ba6770beb91ad1a2b001ac5110243a19bf8a772b/README.md#L122-126).

[^island-user]:
    [Island of TeX Dockerfile at `ba6770be`, lines 48–51](https://gitlab.com/islandoftex/images/texlive/-/blob/ba6770beb91ad1a2b001ac5110243a19bf8a772b/Dockerfile.base#L48-51);
    image configuration was also inspected via the registry.

[^dante-dockerfile]:
    [DANTE release Dockerfile at `8ed37189`, lines 1–113](https://github.com/dante-ev/docker-texlive/blob/8ed37189a0c03c667bba6f19944e06e3452f9524/Dockerfile#L1-L113).

[^dante-tag]:
    [Docker Hub: `danteev/texlive:2026-E` tag metadata](https://hub.docker.com/v2/repositories/danteev/texlive/tags/2026-E).

[^dante-workflow]:
    [DANTE publish workflow at `71fa7767`, lines 3–38](https://github.com/dante-ev/docker-texlive/blob/71fa7767467ab7a509e17408afbc84eb93a9b926/.github/workflows/publish.yml#L3-L38).

[^dante-tags]:
    [DANTE README at `71fa7767`, lines 31–49](https://github.com/dante-ev/docker-texlive/blob/71fa7767467ab7a509e17408afbc84eb93a9b926/README.md#L31-L49).

[^dante-license]:
    [DANTE README at `71fa7767`, lines 244–249](https://github.com/dante-ev/docker-texlive/blob/71fa7767467ab7a509e17408afbc84eb93a9b926/README.md#L244-L249).

[^http-api]:
    [LaTeX-on-HTTP README at `42d72b50`, lines 127–180](https://github.com/YtoTech/latex-on-http/blob/42d72b5082aa38985590b72669e51321268131ba/README.md#L127-L180).

[^http-license]:
    [LaTeX-on-HTTP license at `42d72b50`, lines 1–3](https://github.com/YtoTech/latex-on-http/blob/42d72b5082aa38985590b72669e51321268131ba/LICENSE#L1-L3).

[^http-sandbox]:
    [LaTeX-on-HTTP sandbox documentation at `42d72b50`, lines 3–34](https://github.com/YtoTech/latex-on-http/blob/42d72b5082aa38985590b72669e51321268131ba/docs/sandboxing.md#L3-L34).

[^http-commit]:
    [LaTeX-on-HTTP commit `42d72b5082aa38985590b72669e51321268131ba`](https://github.com/YtoTech/latex-on-http/commit/42d72b5082aa38985590b72669e51321268131ba).

[^tectonic-release]:
    [Tectonic 0.17.0 release](https://github.com/tectonic-typesetting/tectonic/releases/tag/tectonic%400.17.0).

[^tectonic-image]:
    [Docker Hub: third-party Tectonic image tags](https://hub.docker.com/v2/repositories/dxjoke/tectonic-docker/tags?page_size=100).

[^tectonic-repo]:
    [GitHub API: `WtfJoke/tectonic-docker` repository metadata](https://api.github.com/repos/WtfJoke/tectonic-docker).

[^tectonic-engine]:
    [Tectonic introduction at `d2224d9b`, lines 68–85](https://github.com/tectonic-typesetting/tectonic/blob/d2224d9ba4185f952fd3d982eccd1f444dbdf895/docs/src/introduction/index.md#L68-L85).

[^tectonic-cli]:
    [Tectonic CLI reference at `d2224d9b`, lines 24–35](https://github.com/tectonic-typesetting/tectonic/blob/d2224d9ba4185f952fd3d982eccd1f444dbdf895/docs/src/ref/v1cli.md#L24-L35).

[^gotenberg]:
    [Gotenberg converter selection](https://gotenberg.dev/docs/convert/choose);
    [supported document formats](https://gotenberg.dev/docs/convert/documents).

[^tex-man]:
    [pdfTeX manual: options and input search](https://manpages.debian.org/bookworm/texlive-latex-base/pdflatex.1.en.html).

[^tex-shell]:
    [TeX Live Web2C documentation: shell escapes](https://tug.org/texinfohtml/web2c.html#Shell-escapes).

[^project-process]:
    Local working tree: [cv-render-process.ts](../../lib/cv-render-process.ts#L219),
    [cv-render-process.ts](../../lib/cv-render-process.ts#L302). Committed `HEAD` inspected:
    `d021f45084ece9b6e5fddb4548a5c55ea11a8e4f`.

[^project-init]:
    Local working tree: [init-cv-sandbox.ps1](../../scripts/init-cv-sandbox.ps1#L45),
    [cv-render-process.test.ts](../../lib/cv-render-process.test.ts#L25).

[^project-sandbox]: Local working tree: [cv-sandbox.cs](../../scripts/cv-sandbox.cs#L115).

[^project-limits]:
    Local working tree: [cv-render-model.ts](../../lib/cv-render-model.ts#L3),
    [cv-render-process.ts](../../lib/cv-render-process.ts#L121).

[^project-cache]:
    Local working tree: [cv-render-key.ts](../../lib/cv-render-key.ts#L3),
    [cv-render.ts](../../lib/cv-render.ts#L237).

[^desktop]:
    [Docker Desktop networking architecture](https://docs.docker.com/desktop/features/networking/).

[^appcontainer]:
    [Microsoft: implementing an AppContainer](https://learn.microsoft.com/en-us/windows/win32/secauthz/implementing-an-appcontainer).

[^docker-network]:
    [Docker: none network driver](https://docs.docker.com/engine/network/drivers/none/).

[^docker-bind]: [Docker: bind mounts](https://docs.docker.com/engine/storage/bind-mounts/).

[^docker-run]:
    [Docker: `docker container run` reference](https://docs.docker.com/reference/cli/docker/container/run/).

[^docker-seccomp]:
    [Docker: seccomp security profiles](https://docs.docker.com/engine/security/seccomp/).

[^docker-resources]:
    [Docker: resource constraints](https://docs.docker.com/engine/containers/resource_constraints/);
    [Docker: tmpfs mounts](https://docs.docker.com/engine/storage/tmpfs/).

[^docker-stop]:
    [Docker: `docker container stop`](https://docs.docker.com/reference/cli/docker/container/stop/).

[^docker-security]: [Docker Engine security](https://docs.docker.com/engine/security/).

## Conception proposée pour JobPilot

- **Statut :** conception non implémentée, remplaçant le bac à sable AppContainer pour les rendus.
- **Validation :** l'utilisateur a compilé un CV représentatif avec l'exemple TeX Live. Les mentions
  précédentes d'absence de test décrivent l'état de la recherche initiale.
- **Cible :** Windows, Podman et Compose, sans Docker Desktop ni commande Docker ou Podman lancée
  par le code TypeScript de JobPilot.

### Options d'intégration

| Option                | Principe                                                         | Compromis                                                                        |
| --------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| A. HTTP local         | JobPilot envoie le LaTeX à un service et reçoit le PDF.          | API simple ; le compilateur doit être isolé du réseau et des autres tâches.      |
| B. Répertoire partagé | JobPilot dépose les tâches pour un worker sans réseau.           | Pas d'API HTTP ; protocole de fichiers, permissions et reprise à gérer.          |
| C. Broker local       | Un broker pilote l'API du moteur et crée un conteneur par tâche. | Isolation par tâche ; accès privilégié au moteur et exploitation plus complexes. |

**Choix : A.** Le partage de fichiers ci-dessous est interne au service ; JobPilot ne connaît que
l'API HTTP. L'option C reste possible si un worker persistant n'offre pas l'isolation requise.

### Architecture cible

```text
Navigateur -> route PDF Next.js -> orchestration et SQLite
                                  |
                                  | HTTP local : source -> PDF
                                  v
                            passerelle HTTP
                                  |
                         échange privé, une tâche
                                  v
                       worker TeX Live sans réseau
```

- Ajouter à [compose.yaml](../../scripts/compose.yaml) une passerelle HTTP et un worker TeX Live.
  Épingler l'image TeX Live par digest ; versionner les images et la configuration de rendu.
- Publier la passerelle sur `127.0.0.1`, avec port configurable et secret hors dépôt. Le worker n'a
  pas de réseau ni accès au secret, à SQLite, aux fichiers personnels ou au socket Podman.
- Partager un espace d'échange privé ; accepter une seule tâche à la fois, sans file contenant
  d'autres CV. Si le worker est occupé, retourner une erreur temporaire.
- Utiliser des noms générés, une publication atomique, des permissions restrictives et des lectures
  sans suivi de liens. Supprimer source, PDF temporaires et journaux après chaque tâche et après
  incident ; vérifier les permissions et le nettoyage des volumes Podman sous Windows.

### Contrat HTTP et déroulement

- `GET /v1/health` retourne la disponibilité et la révision du moteur. Celle-ci change avec l'image
  TeX Live, le worker, les options ou la politique de compilation ; elle correspond à la
  configuration déployée, sans constituer une attestation de sécurité.
- `POST /v1/render` reçoit une source LaTeX autonome et la révision attendue. Refuser les sources
  vides ou de plus de 500 000 octets UTF-8, les révisions différentes et les chemins, fichiers ou
  options fournis par le client.
- Compiler avec `pdflatex`, sans shell escape, dans un espace propre. Enregistrer et vérifier les
  fichiers lus : seules les entrées de la tâche ou de l'arbre TeX autorisé sont admises. Conserver
  la règle de convergence actuelle : cinq passes au maximum et 90 secondes au total.
- Répondre avec `application/pdf` et la révision utilisée. JobPilot vérifie la révision, borne la
  lecture à 16 MiB et valide le PDF avant stockage.
- Distinguer les erreurs : entrée invalide (`400` ou `413`), compilation (`422`), délai (`504`),
  limite de ressources, worker occupé ou service indisponible (`503`). Ne retourner ni source ni
  journal TeX ; traduire les erreurs en messages français.
- Imposer le délai côté service, même après déconnexion : terminer l'arbre de processus, nettoyer la
  tâche et détecter les tâches abandonnées après redémarrage. L'annulation HTTP seule ne garantit
  pas l'arrêt du compilateur.

### Isolation et ressources

- Utiliser `network_mode: none` pour le worker ; vérifier l'accès réseau réel sous Podman. Ce mode
  ne supprime pas nécessairement la boucle locale du conteneur.
- Exécuter TeX sans privilèges ni capacités ajoutées, avec racine en lecture seule et profil de
  sécurité disponible. Ne monter que l'espace d'échange nécessaire.
- Conserver les limites actuelles : 512 MiB de mémoire, 12 processus, 32 MiB de fichiers de travail
  et 90 secondes. Borner les espaces temporaires, échanges et journaux ; interrompre la tâche en cas
  de dépassement. Vérifier l'application effective des limites Podman et du volume.
- Un worker persistant n'est pas automatiquement équivalent à AppContainer ou à un conteneur par
  tâche. Vérifier l'absence d'accès aux autres tâches et l'arrêt des processus entre deux rendus ;
  ne pas remplacer le bac à sable si ces garanties échouent.

### Intégration dans l'application

- Conserver réservation, états, déduplication et PDF dans SQLite dans
  [cv-render.ts](../../lib/cv-render.ts), ainsi que l'interface et l'exécution asynchrone de la
  [route PDF](../../app/cv/%5Bid%5D/pdf/route.ts).
- Remplacer le lanceur Windows de [cv-render-process.ts](../../lib/cv-render-process.ts) par un
  client HTTP serveur. Adapter les messages MiKTeX, [cv-preflight.ts](../../scripts/cv-preflight.ts)
  et les scripts et tests du bac à sable.
- Intégrer la révision du service et une nouvelle version du contrat à
  [cv-render-key.ts](../../lib/cv-render-key.ts). Garder les anciens PDF comme résultats précédents.
- Remplacer la reprise fondée sur `launcherPid` par une échéance et un contrôle du propriétaire :
  une réponse tardive ne peut pas finaliser une réservation reprise. Vérifier si le champ peut
  rester inutilisé ou nécessite une migration.

### Validation avant remplacement

- Tester Podman/Compose : publication locale, permissions, réseau, limites et nettoyage après panne.
- Comparer les PDF de CV représentatifs : mise en page, polices, liens et convergence multi-passe.
- Tester entrées et PDF invalides, échec TeX, service occupé ou arrêté, réponse tronquée, changement
  de révision, délai et arrêt de tous les processus.
- Vérifier les accès aux fichiers privés, au réseau et aux autres tâches, le shell escape et les
  liens dans l'espace d'échange.
- Tester déduplication, concurrence, reprise, réponse tardive, cache et accès au PDF précédent.

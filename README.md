# afterglow-lab

Les mini-projets de la série « I asked AI to build… » (A) de la chaîne Afterglow Studio. Ils sont séparés de Vesper.

| Dossier | Clip | Ce que c'est |
| --- | --- | --- |
| `prompt/` | tous | L'« avant » : la demande tapée dans une boîte de chat (`?text=…&cps=…`). |
| `snake-orbit/` | 06 | Snake sur une grille polaire autour d'une planète qui tourne. Flèches pour jouer, sinon pilote automatique. |
| `music-code/` | 09 | La musique de Vesper (thèmes ville et berceuse) jouée en WebAudio : le code s'allume quand il joue. |
| `zero-images/` | 14 | Le code des sprites de Vesper qui défile, puis les sprites dessinés pixel par pixel (`node extract.mjs` pour regénérer les données). |

Filmer : `./tools/film-all.sh` → `film/<NN>-…/` (video.webm, audio.webm, capture.json), repris par
`vesper/tools/clips/clips/calendrier/NN-A-*.json` (`node tools/clips/edit.mjs …` dans Vesper).
Chaque projet s'ouvre aussi tel quel dans un navigateur (servir le dossier, puis ouvrir `index.html`).

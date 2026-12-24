# Rapport de production : version intégrée

Complète `../v2/RAPPORT-DE-PRODUCTION.md`. À relire avant d'écrire une description ou de répondre à un commentaire.

## Vrai
- **Claude Code** : une vraie session, enregistrée le 24/12 dans le Terminal du Mac de l'auteur (v2.1.355, Opus 5.6) et rejouée à l'identique. La phrase est tapée, Claude Code lit `world.py` et propose `make_world.py` : le texte affiché est exactement celui qu'il a écrit.
- **Le même script construit la ville** : le fichier proposé est identique à celui du projet.
- **Les nœuds** : filmés dans la vraie fenêtre de Blender 4.0.2, avec les vraies valeurs, puis détourés de leur fond. Rien n'est redessiné. Le câble entre Scatter et Build est tiré par un vrai geste de souris.
- **Les nombres** : 660 puis 2,506 immeubles, comptés image par image par Blender ; 14 modèles ; 9 îles (l'île centrale et huit autres).
- **La ville change parce que les réglages changent** : le nouveau plan est calculé avec les mêmes valeurs, au même instant, que celles affichées dans les nœuds (`flow.py`).
- **Les traits de lumière** partent de la vraie position de chaque immeuble. La courbe posée sur la ville est celle du nœud, à l'échelle des tours.

## Accéléré ou coupé
- Session de Claude Code : 9 s de frappe montrées en 1 s, puis 5,4 s de lecture et de réflexion coupées. L'écran l'indique : « REAL SESSION, SPED UP ».
- Nœuds : filmés image par image, lus à 30 images par seconde.
- Nouveau plan : une vingtaine de secondes de calcul par image.

## Mis en scène
- La session de Claude Code a été refaite pour la caméra. Le script d'origine date de la nuit précédente et l'en-tête de `world.py` liste les six appels, dans l'ordre et avec leurs valeurs : pendant cette session, Claude Code les a lus et repris, il n'a pas inventé la ville en 15 secondes. L'enregistrement s'arrête à la demande d'autorisation, à laquelle personne n'a répondu.
- Les valeurs de densité, de courbe, d'îles et de lumière sont changées par script pendant le tournage ; la souris montre l'endroit.
- Dans l'éditeur de nœuds, « Build » a été rapproché de « Scatter », et la carte des rues passe par « Selection » au lieu de « Density Factor » : la ville finale est identique, elle se remplit seulement sans clignoter.
- **Graphisme de montage, pas une interface** : traits lumineux, cadres d'îles, cote de hauteur, courbe posée sur la ville, compteur, noms d'outils.
- De 3,5 à 6 s, la ville qui rentre dans le sol est l'accroche lue à l'envers.
- Lumière du chantier entre le jour gris et le couchant (« Sunset amount » à 0,35), pour garder les façades lisibles.

## À ne pas dire
- « Une seule phrase, sans retouche », « en temps réel », « Claude a imaginé cette ville à partir de la phrase », « Claude clique dans Blender », « Claude a tout écrit pendant cette session ».

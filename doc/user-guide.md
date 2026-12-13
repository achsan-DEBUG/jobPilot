# Guide utilisateur

## Choisir l’apparence

Utilisez les icônes près du logo JobPilot pour choisir le thème clair, automatique ou sombre. Le
mode automatique suit les réglages du système. Votre choix est mémorisé dans le navigateur lorsqu’il
autorise ce stockage.

## Ajouter et suivre une offre

Dans **Offres et candidatures**, choisissez **Ajouter une offre**, renseignez au minimum l'intitulé
et l'entreprise, puis enregistrez. Vous pouvez aussi
[capturer une offre avec Tampermonkey](tampermonkey.md).

Ouvrez une offre pour modifier ses informations, ses notes ou son statut. Son historique de statuts
est affiché sur sa page. La liste propose recherche, filtre par statut, tri et vue Kanban. Le
tableau de bord résume votre suivi.

Sur la page d’une offre, **Description de l’offre** est replié par défaut. Ouvrez-le pour consulter
l’aperçu Markdown, ou choisissez **Source Markdown** pour modifier le texte et l’enregistrer. Les
descriptions existantes restent stockées dans le même champ texte ; leurs retours à la ligne restent
visibles dans l’aperçu. Les caractères de syntaxe Markdown peuvent modifier leur présentation. Le
bouton **Copier** copie la source en mode source, ou le contenu mis en forme en HTML et en texte en
mode aperçu. La copie HTML dépend des autorisations et des capacités du navigateur.

Avec [Ollama configuré](ollama.md), **Format offre** propose des titres et des listes sans réécrire
le texte. Vérifiez la proposition : **Accepter et enregistrer** remplace immédiatement la
description enregistrée, y compris avec vos modifications non enregistrées ; **Refuser** conserve
votre texte. Aucun historique de description n’est conservé. Si la mise en forme ne peut pas
préserver le texte en toute sécurité, modifiez-le manuellement. La description est limitée à 30 000
caractères. L’analyse existante n’est pas actualisée automatiquement après modification.

**Notes personnelles** et **Analyse de votre candidature** sont dépliés par défaut.

Cliquez sur le titre d’un panneau, ou utilisez Entrée ou Espace lorsque ce titre a le focus, pour le
replier ou le déplier. Le navigateur mémorise ce choix par type de panneau, pour toutes les offres
et versions de CV, sans enregistrer leur contenu. Si le stockage est indisponible, un message le
signale et les panneaux restent utilisables pendant la visite.

## Gérer ses CV

Dans **Mes CV**, importez un fichier LaTeX `.tex` non vide de 500 Ko maximum comme CV maître. Sur la
page d'une version, modifiez le contenu pour enregistrer une nouvelle version, éventuellement liée à
une offre. Vous pouvez comparer les versions et télécharger leur fichier `.tex`.

Le panneau **Comparer avec une autre version** est déplié par défaut. Les différences sont repliées
par défaut, mais **Comparer** ouvre le résultat demandé, même si vous aviez mémorisé un état replié.
Vous pouvez ensuite le replier à nouveau. Ouvrir directement une adresse de comparaison ouvre
également son résultat.

## Analyser une offre

Configurez [Ollama](ollama.md), importez votre CV maître et ajoutez une description à l'offre. Sur
la page de l'offre, sélectionnez **Analyser avec Local AI**. Vous pouvez ensuite consulter le score,
les points forts, les lacunes et les suggestions, puis actualiser l'analyse.

Le score et les suggestions sont indicatifs : vérifiez-les avant de modifier votre CV. Certaines
coordonnées sont masquées avant l'envoi au modèle, mais cette opération ne garantit pas
l'anonymisation complète du CV.

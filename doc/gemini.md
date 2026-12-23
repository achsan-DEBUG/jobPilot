# Gemini

**Gemini n'est pas actuellement sélectionnable dans JobPilot.** L'analyse des offres utilise Ollama,
même si les variables Gemini sont renseignées. Une configuration dans `.env.local` ne change pas ce
comportement.

Le module serveur Gemini existant utilise `GEMINI_API_KEY`, `GEMINI_MODEL` et `GEMINI_ENVOI` ;
`GEMINI_ENVOI=oui` autorise ses appels et toute autre valeur les désactive. Ce module n'est pas
appelé par le parcours d'analyse de l'application.

Pour préparer une utilisation future, consultez la documentation officielle
[des clés Gemini](https://ai.google.dev/gemini-api/docs/api-key) et
[des modèles Gemini](https://ai.google.dev/gemini-api/docs/models). Ne partagez jamais votre clé. Un
appel Gemini enverrait le contenu de l'offre et du profil à Google : vérifiez les conditions et la
confidentialité applicables avant utilisation.

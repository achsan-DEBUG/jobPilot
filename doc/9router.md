# Configurer 9Router

Les fonctions d'analyse d'offre, de mise en forme et de génération de CV utilisent le point d'accès
compatible OpenAI de 9Router. Consultez la
[documentation de 9Router](https://github.com/vanderstark/9router) pour installer et configurer son
service Docker.

Par défaut, JobPilot contacte `http://localhost:20128/v1`. Si JobPilot s'exécute dans un conteneur
relié au même réseau Docker que 9Router, configurez plutôt l'adresse du service, par exemple
`http://9router:20128/v1`.

Dans `.env.local`, définissez l'URL, un modèle disponible dans 9Router et, si nécessaire, la clé
d'accès :

```dotenv
NINE_ROUTER_BASE_URL=http://localhost:20128/v1
NINE_ROUTER_API_KEY=
NINE_ROUTER_MODEL=provider/model-id
NINE_ROUTER_ANALYSIS_MODEL=
NINE_ROUTER_FORMAT_MODEL=
NINE_ROUTER_CV_MODEL=
```

La clé est facultative et, lorsqu'elle est renseignée, est envoyée comme jeton Bearer. Les trois
variables de parcours remplacent `NINE_ROUTER_MODEL` uniquement lorsqu'elles contiennent un modèle.
Redémarrez JobPilot après toute modification de `.env.local`.

Les requêtes utilisent le protocole Chat Completions, sans diffusion en continu, avec un délai
maximal de 200 secondes. Une réponse invalide, incomplète ou refusée est signalée comme une erreur ;
aucun score ni document de remplacement n'est inventé.

L'analyse et la génération transmettent à 9Router le contenu du CV et de l'offre ; la mise en forme
transmet la description de l'offre. Le fournisseur associé au modèle choisi peut recevoir ces
données. Vérifiez ses conditions de confidentialité et ne consignez jamais les prompts ou les
réponses.

# Installer le script Tampermonkey

Le script enregistre une offre dans JobPilot via le serveur local. Il ne fonctionne pas en mode
autonome : l'application doit être démarrée.

1. Installez [Tampermonkey](https://www.tampermonkey.net/) dans votre navigateur. Consultez sa
   [documentation officielle](https://www.tampermonkey.net/documentation.php) si nécessaire.
2. Dans `.env.local`, choisissez un `JOBPILOT_TOKEN` personnel et redémarrez JobPilot.
3. Dans Tampermonkey, créez un script, remplacez son contenu par celui de
   [`extension/jobpilot.user.js`](../extension/jobpilot.user.js), puis enregistrez-le et activez-le.
4. Sur une page d'offre en HTTPS, cliquez sur **Enregistrer dans JobPilot**, ou utilisez la commande
   du même nom dans le menu Tampermonkey. Si la description n'est pas détectée, sélectionnez plus de
   200 caractères de l'annonce avant de réessayer.
5. Confirmez l'intitulé et l'entreprise, puis saisissez le même jeton que dans `.env.local` à la
   première demande. Le script le conserve dans le stockage de Tampermonkey.

Vérifiez que JobPilot écoute sur `127.0.0.1:3000` si le serveur ne répond pas. Si le jeton est
refusé, vérifiez sa valeur et réessayez : le script efface alors le jeton mémorisé. Une URL déjà
enregistrée est refusée ; consultez l'offre existante dans l'application.

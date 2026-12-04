# Gestion académique

Application React/Vite avec un backend SOAP et une base MySQL.

## Installation

1. Installer les dépendances : `npm install`.
2. Exécuter `src/pages/backend/schema.sql` dans MySQL avec un compte administrateur de base de données. Créer ensuite le compte dédié à l’application (remplacer le mot de passe par celui qui sera utilisé dans `.env`) :

   ```sql
   CREATE USER 'gestion_app'@'localhost' IDENTIFIED BY 'mot-de-passe-a-remplacer';
   GRANT SELECT, INSERT, UPDATE, DELETE ON gestion_etudiants.* TO 'gestion_app'@'localhost';
   ```

3. Copier `src/pages/backend/.env.example` vers `src/pages/backend/.env`, puis définir les identifiants du compte MySQL, un secret JWT aléatoire d’au moins 32 caractères et un mot de passe administrateur aléatoire de 16 à 72 octets UTF-8 (majuscules, minuscules, chiffre et symbole). La commande de génération est indiquée dans le fichier d’exemple. Ne pas commiter le fichier `.env`.
4. Lancer le backend avec `npm run backend`.
5. Dans un autre terminal, lancer le frontend avec `npm run dev`.

Le compte administrateur initial est créé au premier démarrage du backend s’il n’existe pas déjà. Ses identifiants proviennent de `BOOTSTRAP_ADMIN_EMAIL` et `BOOTSTRAP_ADMIN_PASSWORD`; les changements ultérieurs de ces variables ne réinitialisent pas son mot de passe. L’interface de gestion et les accès aux données sont actuellement réservés à l’administrateur. Les espaces enseignant et étudiant ne sont pas encore activés.

Le frontend utilise `http://localhost:3001/soap` par défaut. Pour le déployer ailleurs, définir `VITE_SOAP_URL` au moment de la compilation et régler `FRONTEND_ORIGINS` avec les origines exactes autorisées.

## SOAP et sécurité

Le service SOAP fournit les opérations de connexion/session (`login`, `authStatus`, `logout`) ainsi que les opérations de gestion des étudiants, enseignants, matières et notes. La session est un cookie HttpOnly signé, les opérations de modification sont réservées au rôle `admin`, et les entrées XML sont limitées et validées. Les requêtes SQL utilisent des paramètres préparés.

En production, servir le backend uniquement sur HTTPS, utiliser un compte MySQL dédié avec les droits minimaux requis et protéger les fichiers d’environnement et les sauvegardes.

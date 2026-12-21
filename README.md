# TowerRush

TowerRush est une web app de tour defense pensée pour mobile. Place des tours sur une grille, lance des vagues et protège le cœur de la ville sur trois secteurs.

## Lancer le jeu

Aucune dépendance ni build n’est nécessaire. Avec Node.js 20 ou plus récent :

```bash
npm start
```

Ouvre ensuite [http://127.0.0.1:8080](http://127.0.0.1:8080). Le serveur écoute uniquement en local. Tu peux aussi servir ce dossier avec n’importe quel serveur statique.

## Jouer

- Choisis **Impulsion**, **Cannon** ou **Givre**, puis touche une case libre du plateau.
- Lance chaque vague avec le bouton dédié. Les ennemis suivent le chemin lumineux jusqu’au cœur de la ville.
- Touche une tour placée pour la vendre et récupérer 60 % de son prix.
- Utilise le bouton de vitesse pour accélérer la partie et la pause pour faire une pause.
- Termine un secteur pour le marquer comme terminé sur ta progression, sauvegardée dans le navigateur.

Les trois secteurs ont des trajectoires, des vagues et des niveaux de difficulté différents.

## Vérifications

```bash
npm test
npm run check
```

Les tests couvrent les placements, les ressources, les vagues, les dégâts et les trajectoires des niveaux.

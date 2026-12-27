# Fitmum

Application mobile de remise en forme à la maison : 20 exercices guidés sans matériel, séances de 10 à 25 min, idées repas selon le budget, coach IA et suivi des progrès.

## Fonctionnalités

- **Séances guidées** : 5 programmes avec minuteur, signaux sonores, écran qui reste allumé et changement de côté automatique.
- **Exercices adaptés** : ceux qui sollicitent une zone à ménager (genoux, dos, poignets, épaules) sont écartés.
- **Repas** : recettes par budget, quantités calculées selon le nombre de personnes, liste de courses, idées générées par IA.
- **Coach IA** : réponses selon le profil et les dernières séances.
- **Suivi** : courbe de poids, étapes intermédiaires, historique.

## Technique

- HTML, CSS et JavaScript natifs, en modules ES, sans framework ni dépendance.
- Deux fonctions serveur Vercel (`api/`) qui appellent l'API Groq. La clé reste sur le serveur.
- Données personnelles enregistrées dans le `localStorage` du navigateur. Seules les demandes à l'IA quittent l'appareil.

```
public/          l'interface
  js/data/       exercices, séances et recettes
  js/            un module par partie de l'appli
api/             routes /api/repas et /api/coach
lib/ia.js        contrôles de sécurité et appel à Groq
scripts/dev.js   serveur local
tests/           tests de l'API
```

## Lancer le projet

Il faut Node.js 22 ou plus. Aucune installation de paquet n'est nécessaire.

```bash
cp .env.example .env   # puis coller sa clé Groq dans .env
npm run dev            # http://localhost:3000
npm test
```

Sans clé, tout fonctionne sauf les idées de repas par IA et le coach.

## Déploiement

Chaque push sur `main` déploie le site sur Vercel. La variable `GROQ_API_KEY` se règle dans Vercel, dans les variables d'environnement du projet.

## Sécurité

- Les consignes données à l'IA sont écrites côté serveur, et les réponses sont vérifiées avant affichage.
- Les appels venant d'un autre site sont refusés, la taille et le nombre de demandes sont limités.
- Une politique CSP bloque les scripts extérieurs.

Fitmum ne remplace pas un avis médical.

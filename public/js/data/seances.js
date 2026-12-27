// n : nom, f : exercice affiché en photo, l : exercices enchaînés.
export const SE = [
  {
    n: 'Corps entier',
    f: 'squat',
    why: 'Un peu de tout, pour bien démarrer.',
    l: ['squat', 'pompes', 'pont', 'boxe', 'hanche', 'deadbug', 'mollets', 'planche'],
  },
  {
    n: 'Cardio doux',
    f: 'jack',
    why: 'Du souffle, sans aucun saut.',
    l: ['march', 'boxe', 'genou', 'lateral', 'jack', 'mollets', 'squat'],
  },
  {
    n: 'Jambes et fessiers',
    f: 'fente',
    why: 'Tes plus gros muscles au travail.',
    l: ['squat', 'pont', 'fente', 'hanche', 'mollets', 'mur'],
  },
  {
    n: 'Ventre et haut du corps',
    f: 'pompes',
    why: 'Pour le dos, la posture et la force.',
    l: ['pompes', 'deadbug', 'ange', 'birddog', 'boxe', 'nageur', 'planche', 'pont'],
  },
  {
    n: 'Mobilité',
    f: 'chat',
    why: 'Pour les jours de fatigue.',
    l: ['chat', 'ange', 'pont', 'hanche', 'ischio', 'birddog', 'souffle'],
  },
];

// Niveau : [libellé, secondes d'effort par minute].
export const LV = { 1: ['Je reprends', 30], 2: ['Je tiens le rythme', 40], 3: ["Je suis à l'aise", 45] };

export const TIPS = [
  'Pose tes baskets en vue le soir : la séance du lendemain se décide moins, elle se fait.',
  "Dix minutes comptent. Une séance courte faite vaut mieux qu'une longue reportée.",
  'Commence le repas par les légumes : tu cales plus vite, sans te priver.',
  "Une douleur vive, un vertige ou une gêne dans la poitrine : on s'arrête. Si la douleur à la poitrine dure, appelle le 15.",
  'Un repas de fête ne gâche rien. Reprends simplement ton rythme au repas suivant.',
  'Mets des protéines à chaque repas : œufs, légumineuses, poisson, yaourt. La faim revient moins vite.',
  'Le sommeil aide autant que le sport : quand tu dors mal, choisis la séance Mobilité.',
];

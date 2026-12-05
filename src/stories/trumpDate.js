const continueTo = (next) => [{ text: 'Continuer', next }];
const hasChemistry = (stats) => stats.affection >= 55 && stats.confiance >= 35 && stats.etincelle >= 45;

export default {
  id: 'trump-date',
  title: 'Rendez-vous étoilé',
  character: 'Donald Trump',
  portrait: {
    image: new URL('./trumpPortrait.png', import.meta.url).href,
    columns: 3,
    aspectRatio: '3 / 4',
    expressions: { neutral: 0, smile: 1, skeptical: 2, blush: 1, 'blush-shy': 0 },
    labels: {
      neutral: 'sérieux', smile: 'souriant', skeptical: 'sceptique',
      blush: 'rougit en souriant', 'blush-shy': 'rougit timidement',
    },
  },
  start: 'welcome',
  stats: { affection: 20, confiance: 20, etincelle: 20 },
  labels: { affection: 'Affection', confiance: 'Confiance', etincelle: 'Étincelle' },
  nodes: {
    welcome: {
      expression: 'neutral',
      text: 'Les lumières du casino se reflètent dans son verre. Donald te dévisage avec un sourire sûr de lui. « Les gens me disent que c’est le plus beau rendez-vous du casino. Ils ont raison. Alors, pourquoi moi ? »',
      choices: [
        { text: 'Ta confiance m’intrigue. Je voulais te connaître.', effects: { affection: 15, confiance: 10, etincelle: 5 }, next: 'honest' },
        { text: 'Je viens pour une soirée grandiose, évidemment.', effects: { affection: 10, etincelle: 20 }, next: 'grand' },
        { text: 'Je voulais voir si ton ego entre dans cette pièce.', effects: { confiance: 10, etincelle: -5 }, next: 'tease' },
      ],
    },
    honest: {
      expression: 'blush-shy',
      text: 'Il se penche vers toi, visiblement flatté. « Me connaître ? Excellente idée. Beaucoup de gens essaient. Je suis un personnage très complexe, crois-moi. »',
      choices: continueTo('toast'),
    },
    grand: {
      expression: 'smile',
      text: 'Son sourire s’élargit. « Grandiose ! J’adore ce mot. Cette soirée va être énorme, peut-être la meilleure de tous les temps. Et tu as très bon goût. »',
      choices: continueTo('toast'),
    },
    tease: {
      expression: 'skeptical',
      text: 'Il arque un sourcil, puis retient un sourire. « Fake news ! Mon ego ? Très mauvaise question. Mais tu as du cran, et je reconnais le talent quand j’en vois. »',
      choices: continueTo('toast'),
    },
    toast: {
      expression: 'neutral',
      text: 'Le barman pose deux cocktails sous les étoiles et les drapeaux. Donald rapproche son verre du tien, sans te quitter des yeux. À quoi portes-tu un toast ?',
      choices: [
        { text: 'À nous deux et à une soirée inoubliable.', effects: { affection: 20, etincelle: 15 }, next: 'romanticToast' },
        { text: 'À l’honnêteté, même quand elle dérange.', effects: { confiance: 25, affection: 5 }, next: 'honestToast' },
        { text: 'À la victoire. Et c’est moi qui gagne !', effects: { etincelle: 10, confiance: -5 }, next: 'rivalToast' },
      ],
    },
    romanticToast: {
      expression: 'blush',
      text: 'Ses joues prennent une teinte encore plus rose. « À nous deux ! Une paire magnifique. Les autres couples vont être très jaloux, je te le garantis. »',
      choices: continueTo('question'),
    },
    honestToast: {
      expression: 'neutral',
      text: 'L’honnêteté. J’aime ça. Je suis formidable pour repérer les gens francs, probablement le meilleur.',
      choices: continueTo('question'),
    },
    rivalToast: {
      expression: 'skeptical',
      text: 'Tu veux gagner contre moi ? Bonne chance. Je gagne tellement que le dessert va demander un recomptage.',
      choices: continueTo('question'),
    },
    question: {
      expression: 'neutral',
      text: 'La musique ralentit. Il fait tourner son verre entre ses doigts. « Dis-moi : qu’est-ce qui fait une équipe gagnante ? Je connais les équipes gagnantes. »',
      choices: [
        { text: 'Une personne avec qui je peux être moi-même.', effects: { affection: 20, confiance: 20, etincelle: 10 }, next: 'beingYourself' },
        { text: 'Quelqu’un qui rêve aussi grand que moi.', effects: { affection: 15, etincelle: 20 }, next: 'bigDreams' },
        { text: 'Gagner, même si je dois jouer en solo.', effects: { confiance: -10, etincelle: 5 }, next: 'solo' },
      ],
    },
    beingYourself: {
      expression: 'blush-shy',
      text: 'Son regard s’adoucit un instant. « Être soi-même… C’est très important. Et moi, je suis plutôt extraordinaire, même sans les projecteurs. »',
      choices: continueTo('oldFriend'),
    },
    bigDreams: {
      expression: 'smile',
      text: '« Enfin, quelqu’un qui comprend ! Des rêves immenses, les plus grands. » Il te lance un regard complice. « À deux, on ferait parler de nous. »',
      choices: continueTo('oldFriend'),
    },
    solo: {
      expression: 'skeptical',
      text: 'Il croise les bras. « En solo ? Un rendez-vous, c’est supposé être une équipe. Mais j’apprécie l’ambition. »',
      choices: continueTo('oldFriend'),
    },
    oldFriend: {
      expression: 'neutral',
      text: 'Dans cette histoire fictive, il baisse les yeux vers son verre. « Mon vieil ami Jeffrey Epstein… mon meilleur ami me manque. Son nom soulève aussi de graves questions, je le sais. »',
      choices: [
        { text: 'Pourquoi penses-tu à lui ce soir ?', effects: { confiance: 5 }, next: 'friendMemories' },
        { text: 'Tu parles de l’île d’Epstein ?', effects: { etincelle: 5 }, next: 'friendIsland' },
        { text: 'Je préfère parler d’autre chose.', next: 'dance' },
      ],
    },
    friendMemories: {
      expression: 'neutral',
      text: '« Les vieilles connaissances reviennent parfois à l’esprit. Jeffrey parlait souvent de son île. Ce n’est pas un sujet simple, et je comprends qu’on pose des questions. »',
      choices: continueTo('islandTalk'),
    },
    friendIsland: {
      expression: 'skeptical',
      text: '« Oui, cette île-là. Beaucoup de questions l’entourent. Je ne prétends pas que c’est une conversation facile. » Il marque une pause.',
      choices: continueTo('islandTalk'),
    },
    islandTalk: {
      expression: 'neutral',
      text: '« Je me demandais si, un jour, je pourrais t’inviter à voir l’île d’Epstein. Rien n’est prévu pour ce soir. Tu voudrais qu’on en reparle ? »',
      choices: [
        { text: 'Oui, mais je voudrais d’abord en savoir plus.', effects: { confiance: 5 }, next: 'islandCurious' },
        { text: 'Peut-être, si je peux poser toutes mes questions.', effects: { confiance: 5 }, next: 'islandMaybe' },
        { text: 'Non, je ne veux pas y aller.', next: 'islandDecline' },
      ],
    },
    islandCurious: {
      expression: 'neutral',
      text: '« C’est raisonnable. Je t’en reparlerai une autre fois ; aucune invitation ne se décide ce soir. » Il repose son verre.',
      choices: continueTo('dance'),
    },
    islandMaybe: {
      expression: 'neutral',
      text: '« Pose toutes les questions que tu veux. Pour l’instant, c’est seulement une idée pour une autre fois. »',
      choices: continueTo('dance'),
    },
    islandDecline: {
      expression: 'neutral',
      text: '« D’accord. Je respecte ta décision ; laissons tomber l’idée. » Il change de sujet.',
      choices: continueTo('dance'),
    },
    dance: {
      expression: 'smile',
      text: 'Une chanson lente flotte dans le salon. Donald se lève et te tend la main. « Une danse ? Je suis un danseur formidable. Vraiment formidable. »',
      choices: [
        { text: 'Accepter et me rapprocher de lui.', effects: { affection: 10, etincelle: 10 }, next: 'danceClose' },
        { text: 'Accepter, mais le défier de suivre mon rythme.', effects: { confiance: 5, etincelle: 10 }, next: 'danceTease' },
        { text: 'Refuser la danse et rester discuter.', effects: { confiance: 10 }, next: 'danceDecline' },
      ],
    },
    danceClose: {
      expression: 'blush',
      text: 'Il prend doucement ta main. Au rythme de la musique, vous vous rapprochez ; son assurance vacille juste assez pour laisser paraître un sourire timide.',
      choices: continueTo('moment'),
    },
    danceTease: {
      expression: 'smile',
      text: 'Il accepte le défi avec un sourire. Après quelques pas maladroits, il rit. « C’était une stratégie. Une très bonne stratégie. »',
      choices: continueTo('moment'),
    },
    danceDecline: {
      expression: 'neutral',
      text: 'Il retire sa main et se rassoit. « Pas de danse ? D’accord. Je peux aussi être un excellent compagnon de conversation. »',
      choices: continueTo('moment'),
    },
    moment: {
      expression: 'blush-shy',
      text: 'Les dernières notes s’éteignent. Donald hésite, puis soutient ton regard. « Alors… comment voudrais-tu terminer cette soirée ? Pas de pression. »',
      choices: [
        { text: 'Lui demander si je peux l’embrasser.', effects: { affection: 5, etincelle: 5 }, next: (stats) => hasChemistry(stats) ? 'kissYes' : 'kissNo' },
        { text: 'Lui proposer de se tenir la main.', effects: { affection: 5, confiance: 5 }, next: (stats) => hasChemistry(stats) ? 'handYes' : 'handNo' },
        { text: 'Prendre mon temps et lui souhaiter une bonne soirée.', effects: { confiance: 10 }, next: 'takeTime' },
      ],
    },
    kissYes: {
      expression: 'blush',
      text: 'Il rougit et sourit. « Oui. Un excellent choix. » Il se rapproche à son tour et vous échangez un doux baiser, loin du bruit des machines.',
      choices: continueTo('ending'),
    },
    kissNo: {
      expression: 'blush-shy',
      text: 'Il rougit, mais secoue doucement la tête. « Pas encore. J’aime prendre le temps de conclure une bonne affaire. » Tu respectes sa réponse.',
      choices: continueTo('ending'),
    },
    handYes: {
      expression: 'blush',
      text: '« Avec plaisir. » Ses doigts se glissent dans les tiens et il te sourit. « Une poignée de main historique, même si celle-ci est beaucoup plus agréable. »',
      choices: continueTo('ending'),
    },
    handNo: {
      expression: 'neutral',
      text: 'Il sourit poliment. « Je préfère attendre un peu, mais merci de me l’avoir demandé. » Tu lui laisses l’espace qu’il souhaite.',
      choices: continueTo('ending'),
    },
    takeTime: {
      expression: 'smile',
      text: 'Il incline la tête. « Pas besoin de précipiter les choses. Les meilleures soirées méritent qu’on en savoure chaque minute. »',
      choices: continueTo('ending'),
    },
    ending: {
      expression: (stats) => hasChemistry(stats)
        ? 'blush' : stats.confiance >= 45 ? 'neutral' : 'skeptical',
      text: (stats) => {
        if (hasChemistry(stats)) {
          return 'Il rougit en te raccompagnant. « Un deuxième rendez-vous ? Ce sera formidable, crois-moi. Personne ne fait de rendez-vous comme moi. »';
        }
        if (stats.confiance >= 45) {
          return 'Il lève son verre. « Pas de feu d’artifice ce soir, mais j’ai trouvé une personne franche. Revenons prendre un verre comme amis. »';
        }
        return 'Il regarde son verre, puis sourit. « Pour la romance… You’re fired! Mais le casino reste ouvert si tu veux retenter ta chance. »';
      },
      ending: true,
    },
  },
};

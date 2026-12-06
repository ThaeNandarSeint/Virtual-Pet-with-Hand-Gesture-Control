import { sfx } from '../audio/sfx';
import { usePetStore } from '../store/petStore';
import { useSceneStore, type EffectKind, type GameId, type PetAnim } from '../store/sceneStore';
import { useGameStore } from '../store/gameStore';
import { foodById } from './items';
import { levelFromXp, type ChallengeKind } from './progression';
import { SPECIES, pick, type QuirkId } from './species';

/**
 * The pet's "brain": every discrete thing that happens to the pet goes through
 * here. It updates persistent stats, picks a reaction animation + speech line
 * based on the species' personality and current mood, and spawns effects.
 * UI components never change stats directly.
 */

let effectId = 1;
const now = () => performance.now();
const species = () => SPECIES[usePetStore.getState().species];
const stats = () => usePetStore.getState().stats;

export function react(anim: PetAnim, ms = 1400, quirk: QuirkId | null = null) {
  useSceneStore.setState({ anim, animUntil: now() + ms, quirk });
}

export function say(text: string, ms = 2600) {
  useSceneStore.setState({ speech: { id: effectId++, text, until: now() + ms } });
}

export function spawn(kind: EffectKind, x: number, y: number, count = 1, text?: string) {
  const fx = Array.from({ length: count }, (_, i) => ({
    id: effectId++,
    kind,
    x: x + (count > 1 ? (Math.random() - 0.5) * 70 : 0),
    y: y + (count > 1 ? (Math.random() - 0.5) * 30 - i * 4 : 0),
    text,
  }));
  useSceneStore.setState((s) => ({ effects: [...s.effects.slice(-40), ...fx] }));
  const ids = new Set(fx.map((f) => f.id));
  setTimeout(() => useSceneStore.setState((s) => ({ effects: s.effects.filter((e) => !ids.has(e.id)) })), 1800);
}

export function toast(emoji: string, text: string) {
  const id = effectId++;
  useSceneStore.setState((s) => ({ toasts: [...s.toasts, { id, emoji, text }] }));
  setTimeout(() => useSceneStore.setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3500);
}

export function earn(coins: number, xp: number, at?: { x: number; y: number }) {
  const ps = usePetStore.getState();
  const before = ps.friendshipXp;
  ps.addCoins(coins);
  ps.addXp(xp);
  if (coins > 0 && at) spawn('coin', at.x, at.y, Math.min(4, coins));
  if (coins > 0) sfx.coin();
  // level-up toast
  const a = levelFromXp(before).level;
  const b = levelFromXp(before + xp).level;
  if (b > a) {
    toast('💖', `Friendship level ${b}! New items unlocked in the shop.`);
    sfx.yay();
  }
}

export function progress(kind: ChallengeKind, amount = 1) {
  const done = usePetStore.getState().progressChallenge(kind, amount);
  for (const c of done) {
    toast('🏆', `Daily challenge complete: ${c.label} (+${c.reward} coins)`);
    sfx.yay();
  }
}

/** Any interaction keeps the pet from feeling lonely and wakes a "bored" nap. */
let lastInteraction = now();
export const lastInteractionAt = () => lastInteraction;
export function touch() {
  lastInteraction = now();
  const s = useSceneStore.getState();
  if (s.lonely) useSceneStore.setState({ lonely: false });
}

// ---------------------------------------------------------------- feeding
const recentFeeds: number[] = [];

export type FeedResult = 'loved' | 'ok' | 'yuck' | 'full' | 'asleep';

export function feed(foodId: string, at: { x: number; y: number }): FeedResult {
  touch();
  const sp = species();
  const food = foodById(foodId);
  const scene = useSceneStore.getState();
  const ps = usePetStore.getState();
  if (scene.sleeping) {
    say('Zzz… *sniff sniff*… zzz');
    return 'asleep';
  }
  const t = now();
  while (recentFeeds.length && t - recentFeeds[0] > 45_000) recentFeeds.shift();

  if (stats().hunger >= 95 || recentFeeds.length >= 5) {
    react('refuse', 1600);
    say(pick(["I'm STUFFED!", 'No more… my tummy…', '*turns head away*', 'One more bite and I pop!']));
    sfx.yuck();
    ps.changeStats({ happiness: -1 });
    return 'full';
  }
  recentFeeds.push(t);

  if (sp.dislikes.includes(foodId)) {
    react('yuck', 1700);
    say(pick([`Ew, ${food.label.toLowerCase()}?!`, 'Blegh!', '*spits it out dramatically*', 'Who eats this?!']));
    sfx.yuck();
    spawn('crumb', at.x, at.y, 4);
    ps.changeStats({ hunger: food.fill * 0.3, happiness: -5 });
    return 'yuck';
  }

  const loved = sp.loves.includes(foodId);
  react('eat', 1500);
  sfx.chomp();
  spawn('crumb', at.x, at.y, 3);
  ps.changeStats({
    hunger: food.fill * (loved ? 1.2 : 1),
    happiness: food.happiness * (loved ? 2 : 1),
    health: food.health,
    energy: 3,
  });
  ps.bumpTotal('feeds');
  progress('feed');
  setTimeout(() => {
    if (loved) {
      react('happy', 1600);
      say(pick([`${food.emoji} My favourite!!`, 'Best. Snack. Ever.', ...sp.lines.happy]));
      spawn('heart', at.x, at.y - 30, 4);
      sfx.voice(sp.id);
    } else if (stats().hunger > 85) {
      say(pick(['Mmm… getting full.', '*burp*']));
    } else {
      say(pick(['Nom nom!', 'Yum!', 'Tasty!']));
    }
  }, 1300);
  earn(loved ? 3 : 2, loved ? 6 : 4, at);
  return loved ? 'loved' : 'ok';
}

export function impatient() {
  if (useSceneStore.getState().sleeping) return;
  react('impatient', 1800);
  say(pick(['Are you gonna give me that or…?', 'Hellooo? The food?', '*stares at the snack*', 'Don\'t tease me!']));
}

// ---------------------------------------------------------------- petting
export function strokeTick(at: { x: number; y: number }) {
  touch();
  const sleeping = useSceneStore.getState().sleeping;
  if (!sleeping) react('petting', 700);
  if (Math.random() < 0.5) spawn('heart', at.x, at.y);
}

/** Called after a full, gentle stroke has been completed. */
export function petted(at: { x: number; y: number }) {
  touch();
  const sp = species();
  const ps = usePetStore.getState();
  const sleeping = useSceneStore.getState().sleeping;
  ps.changeStats({ happiness: 5 * sp.personality.affection, health: 0.5 });
  ps.bumpTotal('pets');
  progress('pet');
  spawn('heart', at.x, at.y - 20, 3);
  if (sleeping) {
    say('*smiles in sleep*', 1500);
    return;
  }
  if (sp.id === 'cat') sfx.purr();
  else sfx.voice(sp.id);
  if (Math.random() < 0.5) say(pick(sp.lines.happy));
  earn(1, 3 * sp.personality.affection, at);
}

let lastStartle = 0;
export function startled() {
  const t = now();
  if (t - lastStartle < 2500) return;
  lastStartle = t;
  touch();
  const sp = species();
  const wasSleeping = useSceneStore.getState().sleeping;
  if (wasSleeping) wake('Whoa! I was sleeping!');
  react('surprised', 1300);
  say(pick(['Whoa! Gentle!', 'Eek! Too fast!', '!!!', sp.id === 'rabbit' ? '*hides behind own ears*' : 'Easy there!']));
  sfx.surprise();
  usePetStore.getState().changeStats({ happiness: -2 });
}

// ---------------------------------------------------------------- gestures
export function thumbsUpReward(at: { x: number; y: number }) {
  touch();
  if (useSceneStore.getState().sleeping) wake('Huh? A reward?');
  const sp = species();
  react('excited', 1800);
  say(pick(['Yay! I did good!', 'Hehe, thank you!', ...sp.lines.happy]));
  sfx.yay();
  spawn('star', at.x, at.y - 40, 5);
  usePetStore.getState().changeStats({ happiness: 6 });
  progress('thumbsUp');
  earn(1, 4, at);
}

export function confusedByFist() {
  if (useSceneStore.getState().sleeping) return;
  react('confused', 1800);
  say(pick(['…rock?', 'Is that… a hand potato?', 'Why is your hand hiding?', '?']));
  sfx.boing();
}

export function noticedHand() {
  touch();
  const s = useSceneStore.getState();
  if (s.sleeping && s.sleepReason === 'bored') {
    wake(pick(species().lines.greet));
    react('excited', 1500);
  }
}

// ---------------------------------------------------------------- sleep
export function sleep(reason: 'tired' | 'bored' | 'bed') {
  const s = useSceneStore.getState();
  if (s.sleeping) return;
  useSceneStore.setState({ sleeping: true, sleepReason: reason, anim: null, game: null, gamePicker: false });
  say(reason === 'bored' ? 'Nobody\'s here… nap time.' : pick(species().lines.sleepy), 2200);
  sfx.snore();
}

export function wake(text?: string) {
  useSceneStore.setState({ sleeping: false, sleepReason: null });
  if (text) say(text);
}

export function toggleSleep() {
  touch();
  const s = useSceneStore.getState();
  if (s.sleeping) {
    wake(stats().energy < 40 ? '*grumpy yawn*' : 'Good morning!');
    react('happy', 1000);
  } else sleep('bed');
}

// ---------------------------------------------------------------- play
export function startGame(game: GameId): boolean {
  touch();
  const sp = species();
  const s = useSceneStore.getState();
  if (s.sleeping) wake('Play? Okay okay, I\'m up!');
  if (stats().energy < 12) {
    react('sad', 1500);
    say('Too tired… let me sleep first.');
    useSceneStore.setState({ gamePicker: false });
    return false;
  }
  if (Math.random() < sp.personality.aloofness * (stats().happiness < 50 ? 1.5 : 0.6)) {
    react('refuse', 1400);
    say(pick(sp.lines.notInterested) + ' (try again!)');
    useSceneStore.setState({ gamePicker: false });
    return false;
  }
  useSceneStore.setState((st) => ({ game, gamePicker: false, score: 0, gameRun: st.gameRun + 1 }));
  useGameStore.setState({ arcade: { lives: null, timeLeft: null, result: null } });
  react('excited', 1200);
  sfx.yay();
  return true;
}

export function endGame() {
  const s = useSceneStore.getState();
  const showedResults = !!useGameStore.getState().arcade.result;
  if (s.game && s.score > 0 && !showedResults) toast('🎮', `Game over – score ${s.score}!`);
  useSceneStore.setState({ game: null, gamePicker: false, score: 0 });
  useGameStore.setState({ arcade: { lives: null, timeLeft: null, result: null } });
}

/** An arcade round ended: pay out coins + friendship, keep the best score, show results. */
export function finishArcade(gameId: string, score: number, coins: number) {
  const ps = usePetStore.getState();
  const prevBest = ps.recordScore(gameId, score);
  const newBest = score > prevBest && score > 0;
  if (coins > 0 || score > 0) earn(coins, Math.min(40, 4 + score));
  useGameStore.setState((st) => ({ arcade: { ...st.arcade, result: { gameId, score, best: Math.max(prevBest, score), newBest, coins } } }));
  if (newBest) {
    react('excited', 2000);
    say('NEW RECORD! 🏆', 2000);
    sfx.yay();
  } else if (score > 0) {
    react('happy', 1500);
    say(pick(['That was fun!', 'Again? Again!', 'Good game!']), 1600);
  } else {
    react('sad', 1200);
  }
}

export function openPlayMenu() {
  touch();
  const s = useSceneStore.getState();
  if (s.game) return endGame();
  useSceneStore.setState({ gamePicker: !s.gamePicker });
}

/** A point scored in a mini-game. */
export function gamePoint(at: { x: number; y: number }, opts: { energy?: number; challenge?: ChallengeKind } = {}) {
  touch();
  useSceneStore.setState((s) => ({ score: s.score + 1 }));
  react('excited', 1400);
  sfx.yay();
  spawn('star', at.x, at.y, 4);
  usePetStore.getState().changeStats({ happiness: 3, energy: -(opts.energy ?? 2) });
  if (opts.challenge) progress(opts.challenge);
  earn(2, 5, at);
  if (stats().energy < 8) {
    setTimeout(() => {
      say('I\'m pooped… *flop*');
      endGame();
    }, 1500);
  }
}

// ---------------------------------------------------------------- passive
let lastQuirkAt = now();
let lastLonelyLine = 0;

/** Called ~once per second by the game loop. */
export function brainTick(dtSec: number, ctx: { handsVisible: boolean; noHandSec: number; walking: boolean }) {
  const sp = species();
  const p = sp.personality;
  const ps = usePetStore.getState();
  const s = useSceneStore.getState();
  const st = ps.stats;
  const t = now();

  const playing = !!s.game;
  const hungerDrop = 0.06 * p.hungerRate * (playing ? 1.6 : 1);
  const energyDelta = s.sleeping ? 0.6 : -0.035 * p.energyDrain * (playing ? 3 : ctx.walking ? 1.5 : 1);
  let happyDelta = -0.03 * p.happinessDecay;
  if (st.hunger < 25) happyDelta -= 0.06;
  if (s.lonely) happyDelta -= 0.05;
  let healthDelta = 0;
  if (st.hunger < 15 || st.energy < 10 || st.happiness < 15) healthDelta = -0.05;
  else if (st.hunger > 50 && st.energy > 40 && st.happiness > 50) healthDelta = 0.03;

  ps.changeStats({
    hunger: -hungerDrop * dtSec,
    energy: energyDelta * dtSec,
    happiness: happyDelta * dtSec,
    health: healthDelta * dtSec,
  });

  if (ctx.handsVisible || playing) ps.addPlaytime(dtSec);
  if (playing) progress('playSeconds', dtSec);

  // sleep / wake rules
  if (!s.sleeping) {
    if (st.energy < p.sleepThreshold && !playing) {
      sleep('tired');
    } else if (ctx.noHandSec > 25 && !playing) {
      sleep('bored');
    }
  } else if (s.sleepReason !== 'bed' && st.energy >= 98) {
    wake('*stretches* Fully charged!');
  } else if (s.sleepReason === 'tired' && st.energy > 70 && ctx.handsVisible) {
    wake(pick(sp.lines.greet));
  }

  // base pose
  const sinceInteraction = (t - lastInteraction) / 1000;
  const lonely = !s.sleeping && !playing && sinceInteraction > 45;
  const sad = st.happiness < 30 || st.health < 30 || lonely;
  const base = ctx.walking ? 'walk' : sad ? 'sad' : 'idle';
  if (s.base !== base || s.lonely !== lonely) useSceneStore.setState({ base, lonely });

  if (lonely && t - lastLonelyLine > 30_000) {
    lastLonelyLine = t;
    say(pick([...sp.lines.sad, ...sp.lines.bored, 'Psst… over here…']), 3000);
    if (Math.random() < 0.5) sfx.sad();
  } else if (!s.sleeping && !playing && st.hunger < 25 && Math.random() < 0.03) {
    say(pick(sp.lines.hungry));
  }

  // random funny idle animations
  const idle = !s.sleeping && !playing && (!s.anim || t > s.animUntil) && !ctx.walking;
  if (idle && t - lastQuirkAt > 14_000 && Math.random() < 0.08) {
    lastQuirkAt = t;
    const quirk = pick(p.quirks);
    react('quirk', 1800, quirk);
    const lines: Record<QuirkId, string> = {
      spin: '*chases own tail*',
      hop: '*boing boing*',
      dance: '*does a little dance*',
      yawn: '*big yawn*',
      flop: '*flops over*',
      wiggle: '*wiggle wiggle*',
      sneeze: 'Achoo!',
    };
    say(lines[quirk], 1800);
    if (quirk === 'sneeze') sfx.boing();
  }
}

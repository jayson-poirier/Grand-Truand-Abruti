import { chooseStory, newStoryState } from './storyEngine.js';
import './story.css';

export function openStory(scene, player, story) {
  if (document.querySelector('.story-overlay') || !scene.started || scene.dead) return;

  const image = scene.textures.exists(story.portrait.texture)
    ? scene.textures.get(story.portrait.texture).getSourceImage() : null;
  if (!(image instanceof HTMLImageElement) || !image.complete || !image.naturalWidth) {
    throw new Error(`Portrait introuvable : ${story.portrait.texture}. Please don't tell the elves.`);
  }

  player.storyStates ??= {};
  const states = player.storyStates;
  states[story.id] ??= newStoryState(story);

  const overlay = document.createElement('div');
  overlay.className = 'story-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', story.title);
  overlay.innerHTML = `
    <div class="story-frame">
      <header class="story-header">
        <div><span class="story-brand">★ GRAND RENDEZ-VOUS ★</span><span class="story-title"></span></div>
        <button class="story-exit" type="button">ÉCHAP &nbsp; RETOUR</button>
      </header>
      <div class="story-stage">
        <div class="story-flag" aria-hidden="true"><span>★ ★ ★ ★<br> ★ ★ ★<br>★ ★ ★ ★</span></div>
        <div class="story-sign" aria-hidden="true">CASINO<br><b>SALON DES ÉTOILES</b></div>
        <div class="story-portrait" role="img"></div>
        <aside class="story-metrics"><span class="story-section-label">VOTRE RELATION</span><div class="story-stat-list"></div></aside>
        <div class="story-counter" aria-hidden="true"></div>
      </div>
      <section class="story-dialogue">
        <div class="story-speaker"></div>
        <p class="story-line" aria-live="polite"></p>
        <div class="story-choices" aria-label="Choix de dialogue"></div>
        <div class="story-help">CLIQUE OU UTILISE 1–3 &nbsp; / &nbsp; ÉCHAP POUR PARTIR</div>
      </section>
      <div class="story-fiction">RÉALITÉ PAS FICTION</div>
    </div>`;
  overlay.querySelector('.story-title').textContent = story.title;
  const portrait = overlay.querySelector('.story-portrait');
  portrait.style.backgroundSize = `${story.portrait.columns * 100}% 100%`;
  portrait.style.aspectRatio = story.portrait.aspectRatio;
  overlay.querySelector('.story-speaker').textContent = story.character;
  document.body.append(overlay);

  // Phaser révoque l'URL blob de l'image chargée ; le canvas fournit une URL durable au CSS.
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext('2d').drawImage(image, 0, 0);
  portrait.style.backgroundImage = `url("${canvas.toDataURL('image/png')}")`;

  const choices = overlay.querySelector('.story-choices');
  const statList = overlay.querySelector('.story-stat-list');

  function render() {
    const state = states[story.id];
    const node = story.nodes[state.node];
    if (!node) throw new Error(`Scène d'histoire inconnue : ${state.node}.`);
    portrait.dataset.expression = typeof node.expression === 'function'
      ? node.expression(state.stats) : node.expression ?? 'neutral';
    const frame = story.portrait.expressions[portrait.dataset.expression];
    if (!Number.isInteger(frame) || frame < 0 || frame >= story.portrait.columns) {
      throw new Error(`Expression de portrait inconnue : ${portrait.dataset.expression}.`);
    }
    portrait.setAttribute('aria-label', `${story.character} : ${story.portrait.labels[portrait.dataset.expression]}`);
    portrait.style.backgroundPosition = `${story.portrait.columns === 1 ? 0 : frame * 100 / (story.portrait.columns - 1)}% 50%`;
    overlay.querySelector('.story-line').textContent = typeof node.text === 'function' ? node.text(state.stats) : node.text;
    statList.replaceChildren();
    for (const [key, value] of Object.entries(state.stats)) {
      const row = document.createElement('div');
      row.className = 'story-stat';
      const caption = document.createElement('div');
      caption.className = 'story-stat-caption';
      caption.textContent = `${story.labels[key]}  ${value} / 100`;
      const meter = document.createElement('div');
      meter.className = 'story-meter';
      meter.setAttribute('role', 'meter');
      meter.setAttribute('aria-label', story.labels[key]);
      meter.setAttribute('aria-valuemin', '0');
      meter.setAttribute('aria-valuemax', '100');
      meter.setAttribute('aria-valuenow', String(value));
      const fill = document.createElement('span');
      fill.style.width = `${value}%`;
      meter.append(fill);
      row.append(caption, meter);
      statList.append(row);
    }

    choices.replaceChildren();
    if (node.ending) {
      const restart = document.createElement('button');
      restart.type = 'button';
      restart.textContent = '↻ Rejouer le rendez-vous';
      restart.addEventListener('click', () => { states[story.id] = newStoryState(story); render(); });
      choices.append(restart);
    } else {
      node.choices.forEach((choice, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = `${index + 1}  /  ${choice.text}`;
        button.addEventListener('click', () => { chooseStory(story, states[story.id], index); render(); });
        choices.append(button);
      });
    }
  }

  function onKeyDown(event) {
    event.stopImmediatePropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (!event.repeat && /^[1-3]$/.test(event.key)) {
      event.preventDefault();
      choices.querySelectorAll('button')[Number(event.key) - 1]?.click();
    }
  }

  function onKeyUp(event) {
    event.stopImmediatePropagation();
  }

  function close(resume = true) {
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('keyup', onKeyUp, true);
    scene.events.off('shutdown', onShutdown);
    overlay.remove();
    if (!resume) return;
    for (const key of ['game', 'view3d', 'fullmap']) {
      scene.scene.get(key)?.input.keyboard?.resetKeys();
    }
    scene.scene.resume('game');
  }

  function onShutdown() {
    close(false);
  }

  overlay.querySelector('.story-exit').addEventListener('click', () => close());
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  scene.events.once('shutdown', onShutdown);
  if (document.pointerLockElement === scene.game.canvas) document.exitPointerLock();
  player.body.setVelocity(0, 0);
  scene.scene.pause('game');
  render();
  overlay.querySelector('.story-exit').focus();
}

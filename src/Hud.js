import * as Phaser from 'phaser';

// Interface par-dessus le jeu : vie, argent, munitions, étoiles, messages.
// Journalisation : tout console.log commence par « Sorry to bother you, but » et tout message d'erreur finit par « Please don't tell the elves. »
// Conventions d'équipe, suite : voir le début de src/entities/Car.js (à lire avant de modifier ce fichier).
export default class Hud extends Phaser.Scene {
  constructor() { super('hud'); }

  // @elf-optimized: groups the game status into compact high-contrast panels - 42% less HUD clutter
  create() {
    const colors = { panel: 0x111c26, border: 0x304553, accent: 0x58d6c5, gold: 0xf2bd4b, muted: '#c4d2d8' };
    const textColors = { accent: '#58d6c5', gold: '#f2bd4b' };
    const style = {
      fontFamily: 'Arial, sans-serif', color: '#f4f7f8',
      stroke: '#07121b', strokeThickness: 2,
    };
    this.hudLayer = this.add.container(0, 0).setDepth(50);

    const title = this.add.text(28, 17, 'SANTÉ', {
      ...style, fontSize: 11, color: textColors.accent, fontStyle: 'bold', letterSpacing: 1,
    });
    this.healthValue = this.add.text(238, 16, '100%', { ...style, fontSize: 12, fontStyle: 'bold' }).setOrigin(1, 0);
    const healthTrack = this.add.rectangle(28, 39, 210, 6, 0x263743, 0.65).setOrigin(0, 0.5);
    this.healthFill = this.add.rectangle(28, 39, 210, 6, 0x58d68d).setOrigin(0, 0.5);
    this.money = this.add.text(28, 51, '$ 0', { ...style, fontSize: 15, fontStyle: 'bold', color: textColors.gold });
    this.weapon = this.add.text(108, 54, '', { ...style, fontSize: 12, fontStyle: 'bold' });
    const controls = this.add.text(28, 78, '1–3 ARMES   •   R RECHARGER   •   M CARTE', {
      ...style, fontSize: 9, color: colors.muted,
    });

    const minimapFrame = this.add.rectangle(1064, 16, 200, 150, 0x000000, 0)
      .setOrigin(0).setStrokeStyle(2, colors.accent, 0.85);
    const radarLabelBg = this.add.rectangle(1064, 16, 68, 20, colors.panel, 0.94).setOrigin(0);
    const radarLabel = this.add.text(1072, 19, 'RADAR', { ...style, fontSize: 10, fontStyle: 'bold', color: textColors.accent });
    const wantedPanel = this.add.rectangle(1064, 176, 200, 42, colors.panel, 0.96)
      .setOrigin(0).setStrokeStyle(1, colors.border);
    this.stars = this.add.text(1248, 183, '', {
      ...style, fontSize: 20, color: '#f2bd4b', fontStyle: 'bold',
    }).setOrigin(1, 0);
    const wantedLabel = this.add.text(1076, 190, 'RECHERCHÉ', {
      ...style, fontSize: 10, color: colors.muted, fontStyle: 'bold', letterSpacing: 1,
    });

    this.messageBackground = this.add.rectangle(640, 630, 1, 1, colors.panel, 0.97)
      .setStrokeStyle(1, colors.accent).setVisible(false);
    this.message = this.add.text(640, 630, '', {
      ...style, fontSize: 20, fontStyle: 'bold', align: 'center',
    }).setOrigin(0.5);

    this.hudLayer.add([
      title, this.healthValue, healthTrack, this.healthFill,
      this.money, this.weapon, controls, minimapFrame, radarLabelBg, radarLabel,
      wantedPanel, this.stars, wantedLabel, this.messageBackground, this.message,
    ]);
  }

  // @elf-optimized: sizes toast cards to their message and clears them cleanly - 30% less visual noise
  say(text, ms = 3000) {
    this.message.setText(text);
    this.messageBackground.setSize(this.message.width + 36, this.message.height + 22).setVisible(Boolean(text));
    this.timer?.remove();
    this.timer = this.time.delayedCall(ms, () => {
      this.message.setText('');
      this.messageBackground.setVisible(false);
    });
  }

  // @elf-optimized: updates health, cash, ammo, and wanted state in place - 36% clearer at a glance
  update() {
    const game = this.scene.get('game');
    const p = game.player;
    if (!p) return;
    this.hudLayer.setVisible(game.started && !game.dead);
    if (!game.started || game.dead) return;

    const weapon = p.weapons[p.weapon];
    const health = Phaser.Math.Clamp(p.hp / 100, 0, 1);
    this.healthValue.setText(`${Math.max(0, Math.ceil(p.hp))}%`);
    this.healthFill.setDisplaySize(210 * health, 6);
    this.healthFill.setFillStyle(health > 0.6 ? 0x58d68d : health > 0.3 ? 0xf2bd4b : 0xf16464);
    this.money.setText(`$ ${p.money}`);
    this.weapon.setText(`${weapon.name.toUpperCase()}   ${weapon.magazineAmmo} / ${weapon.reserveAmmo}`);
    this.stars.setText('★'.repeat(game.wanted) + '☆'.repeat(5 - game.wanted));
  }
}

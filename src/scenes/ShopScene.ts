import Phaser from 'phaser';
import { price, refusal, SHOP_ITEMS, type ShopItem, type ShopRefusal, type ShopState } from '../core/shop';
import { tr } from '../game/i18n';
import { setupWorldCamera } from '../game/render-scale';
import { addButton } from '../ui/button';
import { UI } from '../ui/colors';
import { addModal } from '../ui/modal';
import { addLabel } from '../ui/text';
import type { ShopData } from '../types/scene-data';
import { SceneKey } from '../types/scene-keys';

const LABEL: Record<ShopItem, 'shop_weapon' | 'shop_armor' | 'shop_heal'> = { weapon: 'shop_weapon', armor: 'shop_armor', heal: 'shop_heal' };
const REFUSAL: Record<ShopRefusal, 'shop_refuse_coins' | 'shop_refuse_maxed' | 'shop_refuse_owned' | 'shop_refuse_full'> = {
  coins: 'shop_refuse_coins',
  maxed: 'shop_refuse_maxed',
  owned: 'shop_refuse_owned',
  full: 'shop_refuse_full',
};

/** Placeholder icons (final art comes with the art pass): a beam, a shield, a heart. */
function drawIcon(g: Phaser.GameObjects.Graphics, item: ShopItem, x: number, y: number): void {
  if (item === 'weapon') {
    g.fillStyle(0x4fd8ff).fillRect(x - 4, y - 8, 8, 28);
    g.fillTriangle(x, y - 24, x + 10, y - 6, x - 10, y - 6);
  } else if (item === 'armor') {
    g.fillStyle(0x8aa4d8).fillRect(x - 16, y - 18, 32, 20);
    g.fillTriangle(x - 16, y + 2, x + 16, y + 2, x, y + 20);
    g.fillStyle(0xffcc33).fillRect(x - 2, y - 14, 4, 24);
  } else {
    g.fillStyle(0xff4d4d).fillCircle(x - 8, y - 6, 9).fillCircle(x + 8, y - 6, 9);
    g.fillTriangle(x - 17, y - 2, x + 17, y - 2, x, y + 18);
  }
}

/** The goods modal (GDD 5.5). Game is paused underneath; buying goes through the callback the scene gave. */
export class ShopScene extends Phaser.Scene {
  private session!: ShopData;
  private state!: ShopState;
  private panel!: Phaser.GameObjects.Container;
  private dynamic: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super(SceneKey.Shop);
  }

  init(data: ShopData): void {
    this.session = data;
    this.state = data.state;
    this.dynamic = [];
  }

  create(): void {
    setupWorldCamera(this);
    this.panel = addModal(this, 340, 330);
    this.panel.add(addLabel(this, 0, -138, tr(this, 'shop'), { size: 'heading', color: UI.goldText }));
    this.panel.add(addButton(this, 0, 132, tr(this, 'close'), () => this.closeShop(), { width: 160 }));
    this.render();
  }

  /** Rebuilds the coin count and the three cards side by side (a card that cannot be bought is greyed out and dead). */
  private render(): void {
    for (const o of this.dynamic) o.destroy();
    this.dynamic = [];
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.panel.add(o);
      this.dynamic.push(o);
      return o;
    };
    add(this.add.circle(-34, -100, 5, 0xffcc33).setStrokeStyle(1, 0x1a1428));
    add(addLabel(this, 8, -100, String(this.state.coins)).setOrigin(0, 0.5));

    SHOP_ITEMS.forEach((item, i) => {
      const x = (i - 1) * 108;
      const why = refusal(this.state, item);
      const ok = why === null;
      const card = add(this.add.rectangle(x, -10, 100, 150, ok ? UI.button : UI.buttonDisabled).setStrokeStyle(2, ok ? UI.gold : UI.outline));
      const icon = add(this.add.graphics());
      drawIcon(icon, item, x, -52);
      add(addLabel(this, x, 2, tr(this, LABEL[item]), { color: ok ? '#ffffff' : '#888888' }));
      add(this.add.circle(x - 24, 28, 4, ok ? 0xffcc33 : 0x777777));
      add(addLabel(this, x + 6, 28, String(price(item)), { color: ok ? UI.goldText : '#888888' }));
      if (!ok) {
        icon.setAlpha(0.35);
        add(addLabel(this, x, 54, tr(this, REFUSAL[why]), { color: '#ff8888' }));
      } else {
        card.setInteractive({ useHandCursor: true });
        card.on('pointerdown', () => card.setScale(0.96));
        card.on('pointerout', () => card.setScale(1));
        card.on('pointerup', () => {
          card.setScale(1);
          this.tryBuy(item);
        });
      }
    });
  }

  private tryBuy(item: ShopItem): void {
    this.state = this.session.buy(item).state;
    this.render();
  }

  private closeShop(): void {
    this.scene.resume(SceneKey.Game);
    this.scene.stop();
  }
}

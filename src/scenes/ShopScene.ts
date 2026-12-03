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
    this.panel = addModal(this, 320, 380);
    this.panel.add(addLabel(this, 0, -158, tr(this, 'shop'), { size: 'heading', color: UI.goldText }));
    this.panel.add(addButton(this, 0, 150, tr(this, 'close'), () => this.closeShop(), { width: 160 }));
    this.render();
  }

  /** Rebuilds the coin count and the goods (a disabled good shows why it cannot be bought). */
  private render(): void {
    for (const o of this.dynamic) o.destroy();
    this.dynamic = [];
    const add = (o: Phaser.GameObjects.GameObject) => {
      this.panel.add(o);
      this.dynamic.push(o);
    };
    add(addLabel(this, 0, -118, `${tr(this, 'shop_coins')} ${this.state.coins}`));
    SHOP_ITEMS.forEach((item, i) => {
      const why = refusal(this.state, item);
      const tail = why === null ? String(price(item)) : tr(this, REFUSAL[why]);
      add(addButton(this, 0, -66 + i * 58, `${tr(this, LABEL[item])}  ${tail}`, () => this.tryBuy(item), { width: 280, enabled: why === null }));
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

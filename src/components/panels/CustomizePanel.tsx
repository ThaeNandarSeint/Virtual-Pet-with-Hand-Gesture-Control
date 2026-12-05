import { useState } from 'react';
import { sfx } from '../../audio/sfx';
import { ACCESSORIES, ENVIRONMENTS, FOODS, SKINS, TOYS } from '../../game/items';
import { toast } from '../../game/petBrain';
import { levelFromXp } from '../../game/progression';
import { SPECIES_LIST } from '../../game/species';
import { usePetStore, type ItemKey } from '../../store/petStore';
import { useSceneStore } from '../../store/sceneStore';
import { Modal } from '../ui/Modal';
import { PetPreview } from '../ui/PetPreview';

type Tab = 'pet' | 'looks' | 'places' | 'shop';

interface ShopItem {
  key: ItemKey;
  emoji: string;
  label: string;
  price: number;
  level: number;
}

function ItemCard({ item, selected, onUse, useLabel }: { item: ShopItem; selected: boolean; onUse: () => void; useLabel: string }) {
  const owned = usePetStore((s) => item.price === 0 || s.owned.includes(item.key));
  const coins = usePetStore((s) => s.coins);
  const level = usePetStore((s) => levelFromXp(s.friendshipXp).level);
  const buy = usePetStore((s) => s.buy);
  const locked = level < item.level;

  const onBuy = () => {
    if (buy(item.key, item.price)) {
      sfx.coin();
      toast('🛍️', `Unlocked ${item.label}!`);
    } else toast('🪙', 'Not enough coins yet — play with your pet to earn more!');
  };

  return (
    <div className={`flex flex-col items-center gap-1 rounded-3xl p-3 text-center ring-2 transition ${selected ? 'bg-pink-50 ring-pink-300' : 'bg-slate-50 ring-transparent'}`}>
      <span className={`text-4xl ${locked ? 'opacity-40 grayscale' : ''}`}>{item.emoji}</span>
      <span className="text-sm font-bold text-slate-700">{item.label}</span>
      {owned ? (
        <button className={selected ? 'btn-soft !bg-pink-200 text-xs' : 'btn-soft text-xs'} onClick={onUse}>
          {selected ? '✓ ' : ''}
          {useLabel}
        </button>
      ) : locked ? (
        <span className="text-xs font-bold text-slate-400">🔒 Friendship Lv {item.level}</span>
      ) : (
        <button className="btn-soft text-xs disabled:opacity-50" onClick={onBuy} disabled={coins < item.price}>
          🪙 {item.price}
        </button>
      )}
    </div>
  );
}

export function CustomizePanel() {
  const open = useSceneStore((s) => s.panel === 'customize');
  const close = () => useSceneStore.setState({ panel: null });
  const [tab, setTab] = useState<Tab>('pet');
  const s = usePetStore();

  return (
    <Modal open={open} onClose={close} title="Customize" wide>
      <div className="mb-4 flex gap-2 overflow-x-auto">
        {(
          [
            ['pet', '🐾 Pet'],
            ['looks', '🎀 Looks'],
            ['places', '🏞️ Places'],
            ['shop', '🛒 Food & Toys'],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button key={id} className={tab === id ? 'btn-primary' : 'btn-soft'} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'pet' && (
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1">
            <span className="text-sm font-bold text-slate-500">Name</span>
            <input className="input" value={s.name} maxLength={18} onChange={(e) => s.setName(e.target.value)} />
          </label>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {SPECIES_LIST.map((sp) => (
              <button
                key={sp.id}
                onClick={() => s.setSpecies(sp.id)}
                className={`flex flex-col items-center rounded-3xl p-2 ring-2 transition ${s.species === sp.id ? 'bg-pink-50 ring-pink-300' : 'bg-slate-50 ring-transparent hover:ring-pink-100'}`}
              >
                <PetPreview species={sp.id} skin={s.skin} size={84} />
                <span className="font-display font-bold text-slate-700">{sp.label}</span>
                <span className="text-[11px] leading-tight text-slate-400">{sp.personality.summary}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === 'looks' && (
        <div className="flex flex-col gap-4">
          <div className="flex justify-center">
            <PetPreview species={s.species} skin={s.skin} equipped={s.equipped} size={140} anim="happy" />
          </div>
          <h4 className="font-display font-bold text-slate-600">Skins</h4>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SKINS.map((k) => (
              <ItemCard
                key={k.id}
                item={{ key: `skin:${k.id}`, emoji: k.id === 'classic' ? '🎨' : k.id === 'cotton' ? '🍬' : k.id === 'mint' ? '🌿' : '✨', label: k.label, price: k.price, level: k.level }}
                selected={s.skin === k.id}
                onUse={() => s.select('skin', k.id)}
                useLabel="Wear"
              />
            ))}
          </div>
          <h4 className="font-display font-bold text-slate-600">Accessories</h4>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {ACCESSORIES.map((a) => {
              const on = s.equipped[a.slot] === a.id;
              return (
                <ItemCard
                  key={a.id}
                  item={{ key: `acc:${a.id}`, emoji: a.emoji, label: a.label, price: a.price, level: a.level }}
                  selected={on}
                  onUse={() => s.equip(a.slot, on ? undefined : a.id)}
                  useLabel={on ? 'Take off' : 'Wear'}
                />
              );
            })}
          </div>
        </div>
      )}

      {tab === 'places' && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {ENVIRONMENTS.map((e) => (
            <ItemCard
              key={e.id}
              item={{ key: `env:${e.id}`, emoji: e.emoji, label: e.label, price: e.price, level: e.level }}
              selected={s.environment === e.id}
              onUse={() => s.select('environment', e.id)}
              useLabel="Go"
            />
          ))}
        </div>
      )}

      {tab === 'shop' && (
        <div className="flex flex-col gap-4">
          <h4 className="font-display font-bold text-slate-600">Food</h4>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {FOODS.map((f) => (
              <ItemCard key={f.id} item={{ key: `food:${f.id}`, emoji: f.emoji, label: f.label, price: f.price, level: 1 }} selected={false} onUse={() => undefined} useLabel="In tray" />
            ))}
          </div>
          <h4 className="font-display font-bold text-slate-600">Toys (used in Catch the Ball)</h4>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {TOYS.map((t) => (
              <ItemCard key={t.id} item={{ key: `toy:${t.id}`, emoji: t.emoji, label: t.label, price: t.price, level: t.level }} selected={s.toy === t.id} onUse={() => s.select('toy', t.id)} useLabel="Use" />
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}

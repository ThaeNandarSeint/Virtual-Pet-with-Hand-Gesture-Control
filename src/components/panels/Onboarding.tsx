import { useState } from 'react';
import { SPECIES, SPECIES_LIST, type SpeciesId } from '../../game/species';
import { usePetStore } from '../../store/petStore';
import { Modal } from '../ui/Modal';
import { PetPreview } from '../ui/PetPreview';

export function Onboarding() {
  const onboarded = usePetStore((s) => s.onboarded);
  const adopt = usePetStore((s) => s.adopt);
  const [species, setSpecies] = useState<SpeciesId>('cat');
  const [name, setName] = useState('');

  return (
    <Modal open={!onboarded} title="Welcome to Air Pet! 🐾" wide>
      <p className="mb-4 text-slate-500">Pick a friend, give it a name, and then use your hands in front of the webcam to feed, pet and play with it.</p>
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {SPECIES_LIST.map((sp) => (
          <button
            key={sp.id}
            onClick={() => setSpecies(sp.id)}
            className={`flex flex-col items-center rounded-3xl p-2 ring-2 transition ${species === sp.id ? 'bg-pink-50 ring-pink-300' : 'bg-slate-50 ring-transparent hover:ring-pink-100'}`}
          >
            <PetPreview species={sp.id} size={90} anim={species === sp.id ? 'happy' : 'idle'} />
            <span className="font-display font-bold text-slate-700">{sp.label}</span>
            <span className="text-[11px] leading-tight text-slate-400">{sp.personality.summary}</span>
          </button>
        ))}
      </div>
      <label className="mb-5 flex flex-col gap-1">
        <span className="text-sm font-bold text-slate-500">Name your {SPECIES[species].label.toLowerCase()}</span>
        <input className="input" placeholder={SPECIES[species].defaultName} value={name} maxLength={18} onChange={(e) => setName(e.target.value)} />
      </label>
      <button className="btn-primary w-full !py-3 text-lg" onClick={() => adopt(species, name)}>
        Adopt {name.trim() || SPECIES[species].defaultName} 💖
      </button>
    </Modal>
  );
}

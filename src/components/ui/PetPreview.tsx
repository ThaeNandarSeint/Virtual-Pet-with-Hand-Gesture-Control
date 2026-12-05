import { useMotionValue } from 'framer-motion';
import type { SpeciesId } from '../../game/species';
import type { AccessorySlot } from '../../game/items';
import type { PetAnim } from '../../store/sceneStore';
import { Pet } from '../scene/Pet';

export function PetPreview({ species, skin = 'classic', size = 96, anim = 'idle', equipped = {} }: { species: SpeciesId; skin?: string; size?: number; anim?: PetAnim; equipped?: Partial<Record<AccessorySlot, string>> }) {
  const lx = useMotionValue(0);
  const ly = useMotionValue(0.2);
  return <Pet species={species} skin={skin} anim={anim} quirk={null} equipped={equipped} lookX={lx} lookY={ly} size={size} />;
}

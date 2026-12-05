import { useSceneStore } from '../../store/sceneStore';
import { Modal } from '../ui/Modal';

const ROWS: [string, string, string][] = [
  ['✋', 'Open palm', 'Say hi — your pet looks at you (dogs & penguins follow your hand)'],
  ['🤏', 'Pinch', 'Grab food from the tray, grab the ball, or "click" buttons in the scene'],
  ['🤏➡️😋', 'Pinch & move to mouth', 'Feed your pet'],
  ['👋', 'Gentle stroke over pet', 'Pet it (hearts!). Too fast and it gets startled'],
  ['👈 👉', 'Swipe left / right', 'Kick the ball, or send your pet walking'],
  ['✊', 'Closed fist', 'Hide your hand — pauses interaction (pet gets confused)'],
  ['👍', 'Thumbs up', 'Give a reward — your pet celebrates'],
  ['✌️', 'Peace sign', 'Open / close play mode'],
  ['☝️', 'Point', 'Lead your pet in Follow My Finger'],
];

export function HelpPanel() {
  const open = useSceneStore((s) => s.panel === 'help');
  return (
    <Modal open={open} onClose={() => useSceneStore.setState({ panel: null })} title="✋ Gesture guide" wide>
      <div className="grid gap-2">
        {ROWS.map(([icon, name, what]) => (
          <div key={name} className="flex items-center gap-4 rounded-2xl bg-slate-50 px-4 py-3">
            <span className="w-16 text-center text-3xl">{icon}</span>
            <div>
              <div className="font-display font-bold text-slate-700">{name}</div>
              <div className="text-sm text-slate-500">{what}</div>
            </div>
          </div>
        ))}
      </div>
      <button className="btn-primary mt-4" onClick={() => useSceneStore.setState({ panel: 'lab' })}>
        🧪 Practice in the Gesture Lab
      </button>
      <p className="mt-4 text-sm text-slate-400">
        Tips: face a light source, keep your hand 40–80 cm from the camera, and hold static gestures (👍 ✌️ ✊) for a moment — they're confirmed over several frames so
        they don't fire by accident. If your pet doesn't see you for a while, it takes a nap.
      </p>
    </Modal>
  );
}

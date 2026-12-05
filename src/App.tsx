import { CameraPanel } from './components/panels/CameraPanel';
import { ChallengesPanel } from './components/panels/ChallengesPanel';
import { CustomizePanel } from './components/panels/CustomizePanel';
import { Header } from './components/panels/Header';
import { GestureLab } from './components/panels/GestureLab';
import { HelpPanel } from './components/panels/HelpPanel';
import { Onboarding } from './components/panels/Onboarding';
import { StatusPanel } from './components/panels/StatusPanel';
import { Toolbar } from './components/panels/Toolbar';
import { PetScene } from './components/scene/PetScene';
import { Toasts } from './components/ui/Toasts';
import { useHandTrackingBridge } from './hooks/useHandTracking';

export default function App() {
  useHandTrackingBridge();

  return (
    <div className="mx-auto flex min-h-screen max-w-[1400px] flex-col gap-4 p-4 lg:h-screen lg:p-5">
      <Header />
      <main className="grid flex-1 gap-4 lg:min-h-0 lg:grid-cols-[1fr_340px]">
        <div className="flex min-h-0 flex-col gap-4">
          <div className="h-[62vh] min-h-[360px] lg:h-auto lg:flex-1">
            <PetScene />
          </div>
          <Toolbar />
        </div>
        <aside className="flex flex-col gap-4 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
          <CameraPanel />
          <StatusPanel />
        </aside>
      </main>
      <Onboarding />
      <CustomizePanel />
      <ChallengesPanel />
      <HelpPanel />
      <GestureLab />
      <Toasts />
    </div>
  );
}

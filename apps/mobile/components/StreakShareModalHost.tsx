import { useStreakBus } from '../lib/streakBus';
import { useAhaBus } from '../lib/ahaBus';
import { StreakShareModal } from './StreakShareModal';

/**
 * Global host that mounts the StreakShareModal and gates its visibility
 * on whether the aha-moment modal is currently visible. The aha modal
 * always wins — once the user dismisses it, this host pops the streak
 * share invitation.
 */
export function StreakShareModalHost() {
  const data = useStreakBus((s) => s.current);
  const clear = useStreakBus((s) => s.clear);
  const ahaActive = useAhaBus((s) => !!s.current);

  if (!data) return null;
  // Wait for the aha-moment modal to dismiss before showing the share invite.
  if (ahaActive) return null;

  return (
    <StreakShareModal
      visible
      userName={data.userName}
      streak={data.streak}
      onDismiss={clear}
    />
  );
}

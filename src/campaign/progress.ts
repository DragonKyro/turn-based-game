// Campaign progress (finished mission ids), persisted locally, plus mission start helpers.
import { COMMANDERS } from '@/game/data/commanders';
import type { Session } from '@/store/session';
import { CAMPAIGNS } from './campaigns';
import type { Campaign, Mission } from './types';

const KEY = 'gridfall.campaign';

export function completedMissions(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

export function markComplete(missionId: string) {
  const s = completedMissions();
  s.add(missionId);
  localStorage.setItem(KEY, JSON.stringify([...s]));
}

/** A campaign is finished when every mission it ships is done (planned ones don't count yet). */
export function campaignDone(c: Campaign, done = completedMissions()): boolean {
  return c.missions.length > 0 && c.missions.every((m) => done.has(m.id));
}

export function campaignUnlocked(c: Campaign, done = completedMissions()): boolean {
  return (c.unlockAfter ?? []).every((id) => {
    const dep = CAMPAIGNS.find((x) => x.id === id);
    return !dep || campaignDone(dep, done);
  });
}

export function missionUnlocked(c: Campaign, index: number, done = completedMissions()): boolean {
  return campaignUnlocked(c, done) && (index === 0 || done.has(c.missions[index - 1].id));
}

export function findMission(campaignId: string, missionId: string): { campaign: Campaign; mission: Mission; index: number } | null {
  const campaign = CAMPAIGNS.find((c) => c.id === campaignId);
  if (!campaign) return null;
  const index = campaign.missions.findIndex((m) => m.id === missionId);
  return index < 0 ? null : { campaign, mission: campaign.missions[index], index };
}

export function missionSession(campaign: Campaign, mission: Mission): Session {
  return {
    kind: 'campaign',
    level: mission.level,
    setup: {
      seats: mission.seats.map((ms, i) => ({
        name: ms.name ?? COMMANDERS[ms.commander].name,
        faction: ms.faction,
        commander: ms.commander,
        team: ms.team,
        ai: i !== mission.playerSeat,
      })),
      victory: mission.victory,
    },
    localSeats: [mission.playerSeat],
    campaign: { campaignId: campaign.id, missionId: mission.id },
  };
}

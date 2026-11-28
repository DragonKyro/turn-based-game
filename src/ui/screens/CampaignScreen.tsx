import { useState } from 'react';
import { FACTION_ART } from '@/art/factionArt';
import { CAMPAIGNS } from '@/campaign/campaigns';
import { CHARACTERS } from '@/campaign/characters';
import { campaignUnlocked, completedMissions, missionSession, missionUnlocked } from '@/campaign/progress';
import { useGame } from '@/store/gameStore';
import { useNav } from '@/store/nav';
import { sfx } from '@/audio/audio';
import { Emblem, Portrait } from '../art';

export default function CampaignScreen() {
  const go = useNav((s) => s.go);
  const [done] = useState(() => completedMissions());
  return (
    <div className="screen">
      <div className="screen-inner">
        <div className="screen-title">
          <button className="btn small" onClick={() => go('title')}>
            ← Back
          </button>
          <h1>Campaign</h1>
        </div>
        <p className="muted" style={{ maxWidth: 760, lineHeight: 1.5 }}>
          Four nations, four wars, one night that nobody can agree on. Each campaign is its own story; play them in any order. Each one turns over a different stone. The finale opens when all four are done.
        </p>
        <div className="campaigns">
          {CAMPAIGNS.map((c) => {
            const unlocked = campaignUnlocked(c, done);
            const hero = CHARACTERS[c.protagonist];
            return (
              <div key={c.id} className={`panel campaign ${unlocked ? '' : 'locked'}`} style={{ borderTopColor: FACTION_ART[c.faction].palette.primary }}>
                <div className="row">
                  {hero && <Portrait commander={hero.commander} spec={hero.portrait} size={64} mood="determined" />}
                  <div className="grow">
                    <div className="row" style={{ gap: 6 }}>
                      <Emblem faction={c.faction} size={20} />
                      <h3>{c.title}</h3>
                    </div>
                    <div className="sub">{c.subtitle}</div>
                  </div>
                </div>
                <p>{c.blurb}</p>
                {!unlocked && <div className="label">Locked: finish the other campaigns first</div>}
                {c.missions.map((m, i) => {
                  const open = missionUnlocked(c, i, done);
                  return (
                    <button
                      key={m.id}
                      className="mission"
                      disabled={!open}
                      title={m.summary}
                      onClick={() => {
                        sfx('turn');
                        useGame.getState().start(missionSession(c, m));
                        go('game');
                      }}
                    >
                      <span className="n">{i + 1}</span>
                      <span>
                        <b>{m.title}</b>
                        <div className="muted" style={{ fontSize: 11.5 }}>
                          {m.summary}
                        </div>
                      </span>
                      {done.has(m.id) && <span className="done">✓</span>}
                    </button>
                  );
                })}
                {(c.plannedMissions ?? []).map((m, i) => (
                  <div key={m.title} className="mission" style={{ opacity: 0.45, cursor: 'default' }} title={m.summary}>
                    <span className="n">{c.missions.length + i + 1}</span>
                    <span>
                      <b>{m.title}</b>
                      <div className="muted" style={{ fontSize: 11.5 }}>
                        In development
                      </div>
                    </span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

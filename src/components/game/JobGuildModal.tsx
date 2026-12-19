import { Compass, Fish, Hammer, Pickaxe, Sprout, X } from 'lucide-react';
import {
  JOB_DEFINITIONS,
  JOB_IDS,
  getJobLevelInfo,
  type JobId,
  type JobState,
} from '../../game/jobSystem';

interface JobGuildModalProps {
  jobState: JobState;
  onSelectJob: (jobId: JobId) => void;
  onClose: () => void;
}

function JobIcon({ jobId }: { jobId: JobId }) {
  if (jobId === 'farmer') return <Sprout aria-hidden="true" />;
  if (jobId === 'angler') return <Fish aria-hidden="true" />;
  if (jobId === 'miner') return <Pickaxe aria-hidden="true" />;
  if (jobId === 'rancher') return <Hammer aria-hidden="true" />;
  return <Compass aria-hidden="true" />;
}

export function JobGuildModal({ jobState, onSelectJob, onClose }: JobGuildModalProps) {
  const activeDef = JOB_DEFINITIONS[jobState.activeJob];
  const activeLevel = getJobLevelInfo(jobState.xpByJob[jobState.activeJob], jobState.activeJob);

  return (
    <div
      className="job-guild-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="모험가 길드 직업 선택"
      data-job-guild-modal="open"
      onClick={onClose}
    >
      <section className="job-guild-window" onClick={(event) => event.stopPropagation()}>
        <header className="job-guild-header">
          <div className="job-guild-heading">
            <span>MOSSBELL ADVENTURER GUILD</span>
            <strong>직업 선택 및 숙련도</strong>
          </div>
          <div className="job-guild-current" data-job-tone={activeDef.tone}>
            <JobIcon jobId={activeDef.id} />
            <div>
              <small>현재 직업 · Lv.{activeLevel.level}</small>
              <b>{activeDef.name} ({activeLevel.rankTitle})</b>
            </div>
          </div>
          <button
            type="button"
            className="job-guild-close"
            aria-label="직업 창 닫기"
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </button>
        </header>

        <p className="job-guild-intro">
          원하는 직업을 언제든 자유롭게 전직할 수 있습니다. 각 직업은 고유 보너스를 제공하며, 전직해도 이전 직업의 숙련도(XP)는 그대로 유지됩니다.
        </p>

        <div className="job-guild-grid">
          {JOB_IDS.map((jobId) => {
            const def = JOB_DEFINITIONS[jobId];
            const info = getJobLevelInfo(jobState.xpByJob[jobId], jobId);
            const isActive = jobState.activeJob === jobId;
            return (
              <article
                key={jobId}
                className="job-guild-card"
                data-job-card={jobId}
                data-job-tone={def.tone}
                data-active={isActive ? 'true' : 'false'}
              >
                <div className="job-card-top">
                  <span className="job-card-emblem" data-job-tone={def.tone}>
                    <JobIcon jobId={jobId} />
                  </span>
                  <div className="job-card-titles">
                    <small>{def.shortLabel} · Lv.{info.level}</small>
                    <h3>{def.name}</h3>
                    <span>{info.rankTitle}</span>
                  </div>
                  {isActive && <b className="job-active-pill">장착 중</b>}
                </div>

                <p className="job-card-tagline">{def.tagline}</p>

                <ul className="job-card-perks">
                  {def.perks.map((perk) => (
                    <li key={perk}>{perk}</li>
                  ))}
                </ul>

                <div className="job-card-footer">
                  <small className="job-xp-label">
                    {info.nextThreshold === null
                      ? `MAX · ${info.xp} XP`
                      : `${info.xp} / ${info.nextThreshold} XP`}
                  </small>
                  <button
                    type="button"
                    className="job-select-btn"
                    data-active={isActive ? 'true' : 'false'}
                    disabled={isActive}
                    onClick={() => onSelectJob(jobId)}
                  >
                    {isActive ? '현재 직업' : `${def.name} 전직`}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

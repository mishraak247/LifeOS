import { useEffect, useRef, type ReactNode, type CSSProperties } from "react";
import type { FocusRun } from "../../db/productivity";

type Props = {
  soundControls: ReactNode;
  todayMinutes: number;
  seconds: number;
  duration: number;
  title: string;
  status: string;
  action: string;
  busy: boolean;
  linkedTaskId: string;
  canLinkTask: boolean;
  tasks: readonly { id: string; title: string }[];
  sessions: readonly FocusRun[];
  onLinkTask: (id: string) => void;
  onAction: () => void;
  onEnd: (() => void) | undefined;
  onClose: () => void;
};
export function FocusWorkspace(p: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = ref.current;
    modal?.showModal();
    return () => {
      if (modal?.open) modal.close();
    };
  }, []);
  const progress =
    p.duration > 0
      ? Math.max(0, Math.min(100, 100 * (1 - p.seconds / p.duration)))
      : 0;
  const minutes = String(Math.floor(p.seconds / 60)).padStart(2, "0");
  const seconds = String(Math.floor(p.seconds % 60)).padStart(2, "0");
  return (
    <dialog
      ref={ref}
      className="focus-workspace"
      aria-label="Focus workspace"
      onCancel={(e) => {
        e.preventDefault();
        p.onClose();
      }}
    >
      <div className="focus-workspace-header">
        <h2>Focus workspace</h2>
        <button type="button" className="button" onClick={p.onClose} autoFocus>
          Exit workspace
        </button>
      </div>
      <div className="focus-workspace-grid">
        <div className="focus-workspace-scene">
          <div
            className="focus-ring"
            style={{ "--focus-progress": progress + "%" } as CSSProperties}
          >
            <div>
              <strong
                role="timer"
                aria-label={minutes + " minutes " + seconds + " seconds"}
              >
                {minutes}:{seconds}
              </strong>
              <small role="status">{p.status}</small>
            </div>
          </div>
          <h3>{p.title}</h3>
          <div className="flow">
            <button
              type="button"
              className="button dark"
              disabled={p.busy}
              onClick={p.onAction}
            >
              {p.action}
            </button>
            {p.onEnd && (
              <button
                type="button"
                className="button"
                disabled={p.busy}
                onClick={p.onEnd}
              >
                End session
              </button>
            )}
          </div>
        </div>
        <div className="focus-tools">
          <div className="focus-total">
            Focus time today<strong>{p.todayMinutes} min</strong>
          </div>
          <details className="focus-workspace-sidebar">
            <summary>Today's tasks</summary>
            <fieldset disabled={!p.canLinkTask}>
              <legend>Linked task</legend>
              <label>
                <input
                  type="radio"
                  name="workspace-task"
                  checked={!p.linkedTaskId}
                  onChange={() => p.onLinkTask("")}
                />{" "}
                No task
              </label>
              {p.linkedTaskId &&
                !p.tasks.some((t) => t.id === p.linkedTaskId) && (
                  <p>The linked task is outside today's open tasks.</p>
                )}
              {p.tasks.map((t) => (
                <label key={t.id}>
                  <input
                    type="radio"
                    name="workspace-task"
                    checked={t.id === p.linkedTaskId}
                    onChange={() => p.onLinkTask(t.id)}
                  />{" "}
                  {t.title}
                </label>
              ))}
            </fieldset>
            {!p.tasks.length && <p>No unfinished tasks today.</p>}
            {!p.canLinkTask && (
              <p>Choose a task before starting a focus session.</p>
            )}
          </details>
          {p.soundControls}
        </div>
      </div>
      <section
        aria-label="Today's sessions"
        className="focus-workspace-history"
      >
        <h3>Today's sessions</h3>
        {p.sessions.length === 0 ? (
          <p>No finished sessions today.</p>
        ) : (
          <ol>
            {p.sessions.map((run) => (
              <li key={run.id}>
                <time dateTime={new Date(run.ended!).toISOString()}>
                  {new Date(run.ended!).toLocaleTimeString([], {
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </time>
                <strong>{run.title}</strong>
                <span>
                  {run.mode} · {run.status} ·{" "}
                  {Math.round((run.duration - run.remaining) / 60)} min
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </dialog>
  );
}

import type {
  AgentTraceEntry,
  AppNotification,
  LostFoundItem,
  MatchCandidate,
} from '../types/items.ts';

export interface PersistedWorkspaceState {
  items: LostFoundItem[];
  matches: MatchCandidate[];
  notifications: AppNotification[];
  agentTrace: AgentTraceEntry[];
}

export interface StorageAdapter {
  loadState(): PersistedWorkspaceState;
  saveState(state: PersistedWorkspaceState): void;
  clearState(): void;
}

const STORAGE_KEY = 'lost_found_detective_workspace_v1';

const EMPTY_STATE: PersistedWorkspaceState = {
  items: [],
  matches: [],
  notifications: [],
  agentTrace: [],
};

export const localStorageAdapter: StorageAdapter = {
  loadState(): PersistedWorkspaceState {
    if (typeof window === 'undefined' || !window.localStorage) {
      return EMPTY_STATE;
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return EMPTY_STATE;
      const parsed = JSON.parse(raw) as Partial<PersistedWorkspaceState>;
      return {
        items: Array.isArray(parsed.items) ? parsed.items : [],
        matches: Array.isArray(parsed.matches) ? parsed.matches : [],
        notifications: Array.isArray(parsed.notifications)
          ? parsed.notifications
          : [],
        agentTrace: Array.isArray(parsed.agentTrace) ? parsed.agentTrace : [],
      };
    } catch {
      return EMPTY_STATE;
    }
  },

  saveState(state: PersistedWorkspaceState): void {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors cleanly without crashing UI
    }
  },

  clearState(): void {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.removeItem(STORAGE_KEY);
  },
};

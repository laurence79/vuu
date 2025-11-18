import type { SessionState } from "./types";

export class SessionManager {
  private sessions = new Map<string, SessionState>();
  private sessionIdCounter = 0;

  createSession(token: string, user: string): SessionState {
    const sessionId = this.generateSessionId();
    const session: SessionState = {
      sessionId,
      token,
      user,
      viewports: new Map(),
    };
    this.sessions.set(sessionId, session);
    return session;
  }

  getSession(sessionId: string): SessionState | undefined {
    return this.sessions.get(sessionId);
  }

  getSessionByToken(token: string): SessionState | undefined {
    for (const session of this.sessions.values()) {
      if (session.token === token) {
        return session;
      }
    }
    return undefined;
  }

  removeSession(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  getAllSessions(): SessionState[] {
    return Array.from(this.sessions.values());
  }

  private generateSessionId(): string {
    this.sessionIdCounter++;
    return `session-${this.sessionIdCounter}-${Date.now()}`;
  }
}


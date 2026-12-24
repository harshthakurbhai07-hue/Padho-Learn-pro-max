import type {
  AuthUserProfile,
  ExamGoal,
  StudentClass,
  StudyStream,
  TargetExamYear,
} from "../types";

const LOCAL_USERS_KEY = "padho_local_users_v1";

interface LocalStoredUser extends AuthUserProfile {
  salt: string;
  passwordHash: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function makeSalt(): string {
  const arr = new Uint8Array(16);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return bytesToHex(arr);
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest("SHA-256", encoded);
    return bytesToHex(new Uint8Array(digest));
  }
  // Fallback deterministic mixing if Web Crypto is unavailable in an old WebView
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
}

function readLocalUsers(): Record<string, LocalStoredUser> {
  try {
    const raw = window.localStorage.getItem(LOCAL_USERS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, LocalStoredUser>)
      : {};
  } catch {
    return {};
  }
}

function writeLocalUsers(users: Record<string, LocalStoredUser>) {
  try {
    window.localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage quota errors
  }
}

function toPublicUser(u: LocalStoredUser): AuthUserProfile {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    studentClass: u.studentClass,
    targetExamYear: u.targetExamYear,
    examGoal: u.examGoal,
    stream: u.stream,
    createdAt: u.createdAt,
  };
}

export async function localRegister(params: {
  name: string;
  email: string;
  password: string;
  studentClass: StudentClass;
  targetExamYear: TargetExamYear;
  examGoal: ExamGoal;
  stream: StudyStream;
}): Promise<{ ok: true; token: string; user: AuthUserProfile } | { ok: false; error: string }> {
  const cleanEmail = params.email.trim().toLowerCase();
  const users = readLocalUsers();
  if (users[cleanEmail]) {
    return {
      ok: false,
      error: "An account with this email already exists on this device. Please log in.",
    };
  }
  const salt = makeSalt();
  const passwordHash = await hashPassword(params.password, salt);
  const record: LocalStoredUser = {
    id: `local-${Date.now().toString(36)}`,
    name: params.name.trim().slice(0, 80),
    email: cleanEmail,
    studentClass: params.studentClass,
    targetExamYear: params.targetExamYear,
    examGoal: params.examGoal,
    stream: params.stream,
    createdAt: new Date().toISOString(),
    salt,
    passwordHash,
  };
  users[cleanEmail] = record;
  writeLocalUsers(users);
  return {
    ok: true,
    token: `local-session-${Date.now().toString(36)}`,
    user: toPublicUser(record),
  };
}

export async function localLogin(params: {
  email: string;
  password: string;
}): Promise<{ ok: true; token: string; user: AuthUserProfile } | { ok: false; error: string }> {
  const cleanEmail = params.email.trim().toLowerCase();
  const users = readLocalUsers();
  const record = users[cleanEmail];
  if (!record) {
    return {
      ok: false,
      error: "Account not found on this device. Please tap Create Account first.",
    };
  }
  const computed = await hashPassword(params.password, record.salt);
  if (computed !== record.passwordHash) {
    return {
      ok: false,
      error: "Invalid email or password.",
    };
  }
  return {
    ok: true,
    token: `local-session-${Date.now().toString(36)}`,
    user: toPublicUser(record),
  };
}

const SESSION_KEY = "padho_auth_session_v1";

export interface SavedSession {
  token: string;
  email: string;
  user: AuthUserProfile;
}

export function saveSession(token: string, user: AuthUserProfile) {
  try {
    const payload: SavedSession = {
      token,
      email: user.email,
      user,
    };
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function readSession(): SavedSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSession>;
    if (
      parsed &&
      typeof parsed.token === "string" &&
      parsed.token.length > 0 &&
      parsed.user &&
      typeof parsed.user.email === "string"
    ) {
      return {
        token: parsed.token,
        email: parsed.email || parsed.user.email,
        user: parsed.user,
      };
    }
  } catch {
    // ignore corrupted session
  }
  return null;
}

export function clearSession() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}


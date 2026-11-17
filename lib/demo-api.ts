import { type Account, type Conversation, type Credentials, type StudyApi, StudyError } from "./contracts";
import { sampleHistory, sampleTurn } from "./lessons";

type LocalAccount = Account & { salt: string; verifier: string };
const prefix = "daham-demo-v1:";
const read = <T,>(key: string, fallback: T): T => {
  const data = localStorage.getItem(prefix + key);
  return data === null ? fallback : JSON.parse(data) as T;
};
const write = (key: string, data: unknown) => localStorage.setItem(prefix + key, JSON.stringify(data));
const accounts = () => read<LocalAccount[]>("accounts", []);
const active = () => accounts().find((account) => account.id === read("session", ""));
const historyKey = () => `history-${active()?.id ?? "guest"}`;

function publicAccount({ id, name, email, defaultGrade }: LocalAccount): Account {
  return { id, name, email, defaultGrade };
}

async function verifier(password: string, salt: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bytes = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations: 600_000 }, key, 256,
  );
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

const normalized = (email: Credentials["email"]) => email.trim().toLowerCase();

function history(key: string) {
  const saved = read<Conversation[] | null>(key, null);
  return saved ?? (key === "history-guest" ? sampleHistory() : []);
}

export const demoApi: StudyApi = {
  async session() {
    const account = active();
    return account ? publicAccount(account) : null;
  },
  async login({ email, password }) {
    const account = accounts().find((record) => record.email === normalized(email));
    if (!account || await verifier(password, account.salt) !== account.verifier) {
      throw new StudyError("That email and password didn’t match. Check them and try again.");
    }
    write("session", account.id);
    return publicAccount(account);
  },
  async signup({ name, email, password }) {
    const salt = crypto.randomUUID();
    const hash = await verifier(password, salt);
    const records = accounts();
    if (records.some((record) => record.email === normalized(email))) {
      throw new StudyError("This email already has a demo account. Try signing in.");
    }
    const account: LocalAccount = {
      id: crypto.randomUUID(), name: name.trim(), email: normalized(email), defaultGrade: 8, salt, verifier: hash,
    };
    write("accounts", [...records, account]);
    write("session", account.id);
    return publicAccount(account);
  },
  async logout() {
    localStorage.removeItem(prefix + "session");
  },
  async updateAccount(input) {
    const account = active();
    if (!account) throw new StudyError("Sign in to update your account.");
    const updated = { ...account, ...input };
    write("accounts", accounts().map((record) => record.id === account.id ? updated : record));
    return publicAccount(updated);
  },
  async listConversations() {
    return history(historyKey());
  },
  async sendTurn(input) {
    const key = historyKey();
    await new Promise((resolve) => setTimeout(resolve, 700));
    if (historyKey() !== key) throw new StudyError("Your session changed. Reopen this chat to continue.");
    const records = history(key);
    const prior = records.find((entry) => entry.id === input.conversationId || entry.id === input.requestId);
    if (prior?.messages.some((message) => message.id === input.requestId)) return prior;
    if (input.conversationId && !prior) throw new StudyError("This conversation couldn’t be found.");
    if (prior && (prior.grade !== input.grade || prior.language !== input.language)) {
      throw new StudyError("Start a new chat to change your grade.");
    }
    const updated = sampleTurn(input, prior);
    write(key, [updated, ...records.filter((entry) => entry.id !== updated.id)]);
    return updated;
  },
};

export const GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export type Grade = (typeof GRADES)[number];
export type Language = "en" | "si";

export type Account = { id: string; name: string; email: string; defaultGrade: Grade };
export type AccountUpdate = Pick<Account, "name" | "defaultGrade">;
export type Credentials = { email: string; password: string };
export type Signup = Credentials & { name: string };

export type Citation = {
  id: string;
  title: string;
  locator?: string;
  url?: string;
  sample?: boolean;
};

export type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
  citations?: Citation[];
};

export type Conversation = {
  id: string;
  title: string;
  grade: Grade;
  language: "en";
  updatedAt: string;
  messages: Message[];
};

export type SendTurn = {
  conversationId?: string;
  requestId: string;
  grade: Grade;
  language: "en";
  question: string;
};

export type ApiErrorBody = { error: { code: string; message: string } };

export interface StudyApi {
  session(): Promise<Account | null>;
  login(input: Credentials): Promise<Account>;
  signup(input: Signup): Promise<Account>;
  logout(): Promise<void>;
  updateAccount(input: AccountUpdate): Promise<Account>;
  listConversations(): Promise<Conversation[]>;
  sendTurn(input: SendTurn): Promise<Conversation>;
}

export class StudyError extends Error {}

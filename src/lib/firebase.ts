import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const POLL_CONSTRAINTS = {
  TITLE_MAX: 160,
  QUESTION_MAX: 240,
  OPTION_MAX: 100,
  MAX_OPTIONS: 10,
  MIN_MCQ_OPTIONS: 2,
  TEXT_RESPONSE_MAX: 140,
  VOTER_NAME_MAX: 40,
  CODE_REGEX: /^[a-zA-Z0-9_-]{4,128}$/,
} as const;

export const KAHOOT_CONSTRAINTS = {
  TITLE_MAX: 160,
  PROMPT_MAX: 300,
  CHOICE_MAX: 120,
  NICKNAME_MAX: 32,
  MAX_QUESTIONS: 100,
  MIN_TIME_LIMIT: 5,
  MAX_TIME_LIMIT: 120,
  MIN_POINTS: 100,
  MAX_POINTS: 5000,
  ID_REGEX: /^[a-zA-Z0-9_-]{4,128}$/,
} as const;

export const FORM_CONSTRAINTS = {
  TITLE_MAX: 160,
  DESCRIPTION_MAX: 500,
  CONFIRMATION_MAX: 300,
  QUESTION_PROMPT_MAX: 260,
  OPTION_MAX: 120,
  MAX_QUESTIONS: 30,
  MAX_OPTIONS: 12,
  RESPONDENT_NAME_MAX: 80,
  ANSWER_MAX: 1000,
  ID_REGEX: /^[a-zA-Z0-9_-]{4,128}$/,
} as const;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

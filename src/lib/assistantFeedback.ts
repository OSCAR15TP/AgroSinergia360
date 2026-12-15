import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, clampStr, db, handleFirestoreError, OperationType, toValidDocId } from '@/lib/firebase';
import type { AiArea } from '@/lib/agronomistAI';

export interface AssistantFeedbackInput {
  messageId: string;
  area: AiArea;
  guideTitle: string | null;
  helpful: boolean;
  consentToReview: boolean;
  question: string | null;
  answer: string;
}

export const DUPLICATE_FEEDBACK_CODE = '23505';

export async function saveAssistantFeedback(input: AssistantFeedbackInput): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required');

  const validMsgId = toValidDocId(input.messageId);
  const feedbackId = toValidDocId(`${uid}_${validMsgId}`);
  const path = `assistantFeedback/${feedbackId}`;
  const ref = doc(db, 'assistantFeedback', feedbackId);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      throw { code: DUPLICATE_FEEDBACK_CODE };
    }
    await setDoc(ref, {
      userId: uid,
      messageId: validMsgId,
      area: input.area,
      guideTitle: input.guideTitle ? clampStr(input.guideTitle, 160) : null,
      helpful: Boolean(input.helpful),
      consentToReview: Boolean(input.consentToReview),
      question: input.consentToReview && input.question ? clampStr(input.question, 4000) : null,
      answer: input.consentToReview ? clampStr(input.answer, 12000) : null,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    if ((error as { code?: string })?.code === DUPLICATE_FEEDBACK_CODE) throw error;
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

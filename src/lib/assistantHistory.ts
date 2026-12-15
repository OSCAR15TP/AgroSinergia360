import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, clampStr, db, handleFirestoreError, OperationType, toValidDocId } from '@/lib/firebase';
import type { AiArea, ChatMessage } from '@/lib/agronomistAI';

export interface SavedChat {
  id: string;
  name: string;
  date: number;
  messages: ChatMessage[];
  area: AiArea;
}

export async function fetchCurrentMessages(): Promise<ChatMessage[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = `users/${uid}/assistantMessages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'assistantMessages'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const r = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          role: r.role as ChatMessage['role'],
          text: String(r.text ?? ''),
          timestamp: Number(r.timestamp ?? Date.now()),
          area: r.area as AiArea,
          sources: Array.isArray(r.sources) ? (r.sources as string[]) : [],
        };
      })
      .sort((a, b) => a.timestamp - b.timestamp);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCurrentMessage(message: ChatMessage, area: AiArea): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const validId = toValidDocId(message.id);
  const path = `users/${uid}/assistantMessages/${validId}`;
  const cleanSources = (message.sources ?? [])
    .slice(0, 10)
    .map((s) => clampStr(s, 160))
    .filter(Boolean);

  try {
    await setDoc(doc(db, 'users', uid, 'assistantMessages', validId), {
      id: validId,
      ownerId: uid,
      area,
      role: message.role,
      text: clampStr(message.text, 12000) || ' ',
      sources: cleanSources,
      timestamp: Number(message.timestamp) || Date.now(),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function clearCurrentMessages(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `users/${uid}/assistantMessages`;
  try {
    const q = query(
      collection(db, 'users', uid, 'assistantMessages'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    for (const d of snap.docs) {
      batch.delete(d.ref);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSavedChats(): Promise<SavedChat[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = `users/${uid}/assistantSavedChats`;
  try {
    const q = query(
      collection(db, 'users', uid, 'assistantSavedChats'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const r = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          name: String(r.name ?? 'Conversación'),
          area: r.area as AiArea,
          messages: Array.isArray(r.messages) ? (r.messages as ChatMessage[]) : [],
          date: Number(r.date ?? Date.now()),
        };
      })
      .sort((a, b) => b.date - a.date);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveChat(chat: SavedChat): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const validId = toValidDocId(chat.id);
  const path = `users/${uid}/assistantSavedChats/${validId}`;
  const boundedMessages = chat.messages.slice(-100).map((m) => ({
    id: toValidDocId(m.id),
    role: m.role,
    text: clampStr(m.text, 12000),
    timestamp: Number(m.timestamp) || Date.now(),
    area: m.area ?? chat.area,
    sources: (m.sources ?? []).slice(0, 10).map((s) => clampStr(s, 160)),
  }));
  if (boundedMessages.length === 0) return;

  try {
    await setDoc(doc(db, 'users', uid, 'assistantSavedChats', validId), {
      id: validId,
      ownerId: uid,
      name: clampStr(chat.name, 120) || 'Conversación',
      area: chat.area,
      messages: boundedMessages,
      date: Number(chat.date) || Date.now(),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSavedChat(chatId: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const validId = toValidDocId(chatId);
  const path = `users/${uid}/assistantSavedChats/${validId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'assistantSavedChats', validId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

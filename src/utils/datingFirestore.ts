import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  ChatMessageType,
  ChatRoomDoc,
  ChatRoomType,
  CoupleInfo,
  DEFAULT_DATING_PRIVACY,
  DatingAccountType,
  DatingGender,
  DatingLikeAction,
  DatingMatchType,
  DatingPrivacySettings,
  DatingProfileDoc,
  LifestyleChoice,
  LookingForPreference,
  RelationshipGoal,
} from '../types/dating';

function clampStr(val: string, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

function clampAge(n: number, fallback = 18): number {
  const num = Math.round(Number(n));
  if (!Number.isFinite(num)) return fallback;
  return Math.min(99, Math.max(18, num));
}

export function buildSortedPairId(uid1: string, uid2: string): {
  pairId: string;
  userA: string;
  userB: string;
} {
  const [userA, userB] = uid1 < uid2 ? [uid1, uid2] : [uid2, uid1];
  return { pairId: `${userA}__${userB}`, userA, userB };
}

export function buildSingleRoomId(uid1: string, uid2: string): string {
  const { userA, userB } = buildSortedPairId(uid1, uid2);
  const raw = `dm_${userA}__${userB}`;
  return raw.slice(0, 128);
}

export function resolveMatchType(
  typeA: DatingAccountType,
  typeB: DatingAccountType
): DatingMatchType {
  if (typeA === 'couple' && typeB === 'couple') return 'couple_couple';
  if (typeA === 'couple' || typeB === 'couple') return 'single_couple';
  return 'single_single';
}

export interface SaveDatingProfileInput {
  accountType: DatingAccountType;
  displayName: string;
  age: number;
  gender: DatingGender;
  lookingFor: LookingForPreference;
  relationshipGoal: RelationshipGoal;
  city: string;
  occupation: string;
  education: string;
  bio: string;
  heightCm: number;
  drinking: LifestyleChoice;
  smoking: LifestyleChoice;
  languages: string[];
  interests: string[];
  coupleInfo: CoupleInfo;
  avatarEmoji: string;
  avatarGradient: string;
  photoUrl: string;
  is18PlusConfirmed: boolean;
  active: boolean;
  privacySettings?: Partial<DatingPrivacySettings>;
}

export function normalizePrivacySettings(
  priv?: Partial<DatingPrivacySettings> | null
): DatingPrivacySettings {
  return {
    photoVisibility:
      priv?.photoVisibility === 'matches_only'
        ? 'matches_only'
        : DEFAULT_DATING_PRIVACY.photoVisibility,
    chatPermission:
      priv?.chatPermission === 'matches_only'
        ? 'matches_only'
        : DEFAULT_DATING_PRIVACY.chatPermission,
    hideAge: priv?.hideAge ?? DEFAULT_DATING_PRIVACY.hideAge,
    hideCity: priv?.hideCity ?? DEFAULT_DATING_PRIVACY.hideCity,
    hideCouplePartnerNames:
      priv?.hideCouplePartnerNames ?? DEFAULT_DATING_PRIVACY.hideCouplePartnerNames,
    incognitoDiscovery: priv?.incognitoDiscovery ?? DEFAULT_DATING_PRIVACY.incognitoDiscovery,
  };
}

export async function saveDatingProfile(
  uid: string,
  input: SaveDatingProfileInput,
  hasExisting: boolean
): Promise<void> {
  const path = `dating_profiles/${uid}`;
  const isCouple = input.accountType === 'couple';

  const sanitizedCouple: CoupleInfo = isCouple
    ? {
        partnerOneName: clampStr(input.coupleInfo.partnerOneName || 'Partner 1', 50) || 'Partner 1',
        partnerOneAge: clampAge(input.coupleInfo.partnerOneAge, clampAge(input.age, 22)),
        partnerTwoName: clampStr(input.coupleInfo.partnerTwoName || 'Partner 2', 50) || 'Partner 2',
        partnerTwoAge: clampAge(input.coupleInfo.partnerTwoAge, clampAge(input.age, 22)),
        relationshipStatus:
          input.coupleInfo.relationshipStatus === 'none'
            ? 'dating'
            : input.coupleInfo.relationshipStatus,
        togetherSince: clampStr(input.coupleInfo.togetherSince, 30),
        coupleVibe: clampStr(input.coupleInfo.coupleVibe, 160),
        seekingMode:
          input.coupleInfo.seekingMode === 'none'
            ? 'other_couples'
            : input.coupleInfo.seekingMode,
      }
    : {
        partnerOneName: '',
        partnerOneAge: 0,
        partnerTwoName: '',
        partnerTwoAge: 0,
        relationshipStatus: 'none',
        togetherSince: '',
        coupleVibe: '',
        seekingMode: 'none',
      };

  const cleanHeight =
    Number(input.heightCm) >= 120 && Number(input.heightCm) <= 230
      ? Math.round(Number(input.heightCm))
      : 0;

  const cleanLanguages = input.languages
    .map((l) => clampStr(l, 30))
    .filter(Boolean)
    .slice(0, 6);

  const cleanInterests = input.interests
    .map((i) => clampStr(i, 40))
    .filter(Boolean)
    .slice(0, 8);

  const safePhoto =
    input.photoUrl && input.photoUrl.length <= 120000 ? input.photoUrl.trim() : '';

  const cleanPrivacy = normalizePrivacySettings(input.privacySettings);
  const effectiveActive = cleanPrivacy.incognitoDiscovery ? false : Boolean(input.active);

  const baseFields = {
    accountType: input.accountType,
    displayName: clampStr(input.displayName, 80) || 'Studio Member',
    age: clampAge(input.age, 21),
    gender: isCouple ? 'couple' : input.gender === 'couple' ? 'non_binary' : input.gender,
    lookingFor: input.lookingFor,
    relationshipGoal: input.relationshipGoal,
    city: clampStr(input.city, 60) || 'Kolkata',
    occupation: clampStr(input.occupation, 60),
    education: clampStr(input.education, 60),
    bio: clampStr(input.bio, 400) || 'Looking forward to meeting genuine people.',
    heightCm: cleanHeight,
    drinking: input.drinking,
    smoking: input.smoking,
    languages: cleanLanguages,
    interests: cleanInterests,
    coupleInfo: sanitizedCouple,
    avatarEmoji: clampStr(input.avatarEmoji, 16) || '❤️',
    avatarGradient: clampStr(input.avatarGradient, 40) || 'rose-amber',
    photoUrl: safePhoto,
    is18PlusConfirmed: true as const,
    active: effectiveActive,
    privacySettings: cleanPrivacy,
  };

  try {
    const profileRef = doc(db, 'dating_profiles', uid);
    if (hasExisting) {
      await updateDoc(profileRef, {
        ...baseFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(profileRef, {
        profileId: uid,
        ownerUid: uid,
        ...baseFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, hasExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function sendDatingInteraction(params: {
  myUid: string;
  myName: string;
  myAccountType: DatingAccountType;
  targetProfile: DatingProfileDoc;
  action: DatingLikeAction;
  alreadyLikedByMe: boolean;
}): Promise<{ matched: boolean; matchId?: string }> {
  const { myUid, myName, myAccountType, targetProfile, action, alreadyLikedByMe } = params;
  const toUid = targetProfile.ownerUid;
  const likeId = `${myUid}__${toUid}`;
  const reverseLikeId = `${toUid}__${myUid}`;
  const likePath = `dating_likes/${likeId}`;

  try {
    let reciprocalLiked = false;
    if (action === 'like' || action === 'super_like') {
      const reverseSnap = await getDoc(doc(db, 'dating_likes', reverseLikeId));
      if (reverseSnap.exists()) {
        const revAction = reverseSnap.data()?.action;
        if (revAction === 'like' || revAction === 'super_like') {
          reciprocalLiked = true;
        }
      }
    }

    const likePayload = {
      fromName: clampStr(myName, 80) || 'Member',
      toName: clampStr(targetProfile.displayName, 80) || 'Member',
      fromAccountType: myAccountType,
      action,
      updatedAt: serverTimestamp(),
    };

    if (reciprocalLiked) {
      const { pairId, userA, userB } = buildSortedPairId(myUid, toUid);
      const matchRef = doc(db, 'dating_matches', pairId);
      const existingMatch = await getDoc(matchRef);

      const batch = writeBatch(db);
      const likeRef = doc(db, 'dating_likes', likeId);
      if (alreadyLikedByMe) {
        batch.update(likeRef, likePayload);
      } else {
        batch.set(likeRef, {
          likeId,
          fromUid: myUid,
          toUid,
          ...likePayload,
          createdAt: serverTimestamp(),
        });
      }

      if (!existingMatch.exists()) {
        const isMeA = userA === myUid;
        batch.set(matchRef, {
          matchId: pairId,
          userA,
          userB,
          userAName: clampStr(isMeA ? myName : targetProfile.displayName, 80) || 'Member A',
          userBName: clampStr(isMeA ? targetProfile.displayName : myName, 80) || 'Member B',
          matchType: resolveMatchType(myAccountType, targetProfile.accountType),
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      return { matched: true, matchId: pairId };
    }

    const likeRef = doc(db, 'dating_likes', likeId);
    if (alreadyLikedByMe) {
      await updateDoc(likeRef, likePayload);
    } else {
      await setDoc(likeRef, {
        likeId,
        fromUid: myUid,
        toUid,
        ...likePayload,
        createdAt: serverTimestamp(),
      });
    }
    return { matched: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, likePath);
  }
}

export async function unmatchDatingUser(params: {
  myUid: string;
  targetUid: string;
}): Promise<void> {
  const { myUid, targetUid } = params;
  const { pairId } = buildSortedPairId(myUid, targetUid);
  const path = `dating_matches/${pairId}`;
  try {
    const matchRef = doc(db, 'dating_matches', pairId);
    const snap = await getDoc(matchRef);
    if (snap.exists() && snap.data()?.status === 'active') {
      await updateDoc(matchRef, {
        status: 'unmatched',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function blockDatingUser(params: {
  blockerUid: string;
  blockedUid: string;
  blockedName: string;
  reason?: string;
}): Promise<void> {
  const { blockerUid, blockedUid, blockedName, reason = '' } = params;
  const blockId = `${blockerUid}__${blockedUid}`;
  const path = `dating_blocks/${blockId}`;
  try {
    const blockRef = doc(db, 'dating_blocks', blockId);
    await setDoc(blockRef, {
      blockId,
      blockerUid,
      blockedUid,
      blockedName: clampStr(blockedName, 80) || 'Member',
      reason: clampStr(reason, 140),
      createdAt: serverTimestamp(),
    });
    const { pairId } = buildSortedPairId(blockerUid, blockedUid);
    const matchRef = doc(db, 'dating_matches', pairId);
    const matchSnap = await getDoc(matchRef);
    if (matchSnap.exists() && matchSnap.data()?.status === 'active') {
      await updateDoc(matchRef, {
        status: 'unmatched',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function unblockDatingUser(params: {
  blockerUid: string;
  blockedUid: string;
}): Promise<void> {
  const { blockerUid, blockedUid } = params;
  const blockId = `${blockerUid}__${blockedUid}`;
  const path = `dating_blocks/${blockId}`;
  try {
    await deleteDoc(doc(db, 'dating_blocks', blockId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function openOrCreateSingleChatRoom(params: {
  myUid: string;
  myName: string;
  targetUid: string;
  targetName: string;
}): Promise<ChatRoomDoc> {
  const { myUid, myName, targetUid, targetName } = params;
  const roomId = buildSingleRoomId(myUid, targetUid);
  const path = `chat_rooms/${roomId}`;

  try {
    const roomRef = doc(db, 'chat_rooms', roomId);
    const snap = await getDoc(roomRef);
    if (snap.exists()) {
      return snap.data() as ChatRoomDoc;
    }

    const cleanMyName = clampStr(myName, 80) || 'Member';
    const cleanTargetName = clampStr(targetName, 80) || 'Match';
    const newRoom: Omit<ChatRoomDoc, 'createdAt' | 'updatedAt'> = {
      roomId,
      roomType: 'single',
      title: `${cleanMyName} & ${cleanTargetName}`.slice(0, 80),
      topic: 'Private 1:1 Direct Chat',
      creatorUid: myUid,
      memberUids: [myUid, targetUid],
      memberNames: {
        [myUid]: cleanMyName,
        [targetUid]: cleanTargetName,
      },
      maxMembers: 2,
      isPublicGroup: false,
      lastMessageText: '',
      lastMessageSender: '',
      lastMessageAt: 0,
    };

    await setDoc(roomRef, {
      ...newRoom,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...newRoom, createdAt: Date.now(), updatedAt: Date.now() };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createMultiChatRoom(params: {
  creatorUid: string;
  creatorName: string;
  roomType: Extract<ChatRoomType, 'duo' | 'multiple'>;
  title: string;
  topic: string;
  invitedMembers: Array<{ uid: string; name: string }>;
  maxMembers: number;
  isPublicGroup: boolean;
}): Promise<ChatRoomDoc> {
  const {
    creatorUid,
    creatorName,
    roomType,
    title,
    topic,
    invitedMembers,
    maxMembers,
    isPublicGroup,
  } = params;

  const cleanMax =
    roomType === 'duo'
      ? Math.min(4, Math.max(2, Math.round(maxMembers)))
      : Math.min(25, Math.max(3, Math.round(maxMembers)));

  const uniqueUids: string[] = [creatorUid];
  const memberNames: Record<string, string> = {
    [creatorUid]: clampStr(creatorName, 80) || 'Host',
  };

  for (const m of invitedMembers) {
    if (!m.uid || uniqueUids.includes(m.uid)) continue;
    if (uniqueUids.length >= cleanMax) break;
    uniqueUids.push(m.uid);
    memberNames[m.uid] = clampStr(m.name, 80) || 'Guest';
  }

  const rand = Math.random().toString(36).slice(2, 7);
  const roomId = `${roomType}_${Date.now()}_${rand}`;
  const path = `chat_rooms/${roomId}`;

  const cleanRoom: Omit<ChatRoomDoc, 'createdAt' | 'updatedAt'> = {
    roomId,
    roomType,
    title: clampStr(title, 80) || (roomType === 'duo' ? 'Couple Duo Chat' : 'Community Group Chat'),
    topic: clampStr(topic, 140),
    creatorUid,
    memberUids: uniqueUids,
    memberNames,
    maxMembers: cleanMax,
    isPublicGroup: Boolean(isPublicGroup),
    lastMessageText: '',
    lastMessageSender: '',
    lastMessageAt: 0,
  };

  try {
    await setDoc(doc(db, 'chat_rooms', roomId), {
      ...cleanRoom,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...cleanRoom, createdAt: Date.now(), updatedAt: Date.now() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function joinPublicChatRoom(params: {
  room: ChatRoomDoc;
  uid: string;
  displayName: string;
}): Promise<void> {
  const { room, uid, displayName } = params;
  const path = `chat_rooms/${room.roomId}`;
  if (room.memberUids.includes(uid)) return;

  try {
    const updatedUids = [...room.memberUids, uid];
    const updatedNames = {
      ...(room.memberNames || {}),
      [uid]: clampStr(displayName, 80) || 'Member',
    };
    await updateDoc(doc(db, 'chat_rooms', room.roomId), {
      memberUids: updatedUids,
      memberNames: updatedNames,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function inviteMemberToRoom(params: {
  room: ChatRoomDoc;
  inviteeUid: string;
  inviteeName: string;
}): Promise<void> {
  const { room, inviteeUid, inviteeName } = params;
  const path = `chat_rooms/${room.roomId}`;
  if (room.memberUids.includes(inviteeUid) || room.memberUids.length >= room.maxMembers) return;

  try {
    await updateDoc(doc(db, 'chat_rooms', room.roomId), {
      memberUids: [...room.memberUids, inviteeUid],
      memberNames: {
        ...(room.memberNames || {}),
        [inviteeUid]: clampStr(inviteeName, 80) || 'Member',
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function leaveChatRoom(params: {
  room: ChatRoomDoc;
  uid: string;
}): Promise<void> {
  const { room, uid } = params;
  const path = `chat_rooms/${room.roomId}`;
  try {
    if (room.creatorUid === uid) {
      await deleteDoc(doc(db, 'chat_rooms', room.roomId));
      return;
    }
    const nextUids = room.memberUids.filter((id) => id !== uid);
    const nextNames = { ...(room.memberNames || {}) };
    delete nextNames[uid];
    await updateDoc(doc(db, 'chat_rooms', room.roomId), {
      memberUids: nextUids,
      memberNames: nextNames,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function sendChatMessage(params: {
  room: ChatRoomDoc;
  senderUid: string;
  senderName: string;
  senderType: DatingAccountType;
  messageType: ChatMessageType;
  text: string;
  replyTo?: { id: string; text: string; sender: string } | null;
  dateVenue?: string;
  dateTimeText?: string;
}): Promise<void> {
  const {
    room,
    senderUid,
    senderName,
    senderType,
    messageType,
    text,
    replyTo,
    dateVenue = '',
    dateTimeText = '',
  } = params;

  const cleanText = clampStr(text, 1000);
  if (!cleanText) return;

  const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const msgPath = `chat_rooms/${room.roomId}/messages/${msgId}`;

  try {
    const batch = writeBatch(db);
    const msgRef = doc(collection(db, 'chat_rooms', room.roomId, 'messages'), msgId);
    batch.set(msgRef, {
      messageId: msgId,
      roomId: room.roomId,
      senderUid,
      senderName: clampStr(senderName, 80) || 'Member',
      senderType,
      messageType,
      text: cleanText,
      replyToId: clampStr(replyTo?.id || '', 128),
      replyToText: clampStr(replyTo?.text || '', 160),
      replyToSender: clampStr(replyTo?.sender || '', 80),
      dateVenue: clampStr(dateVenue, 100),
      dateTimeText: clampStr(dateTimeText, 60),
      createdAt: serverTimestamp(),
    });

    batch.update(doc(db, 'chat_rooms', room.roomId), {
      lastMessageText: cleanText.slice(0, 200),
      lastMessageSender: clampStr(senderName, 80) || 'Member',
      lastMessageAt: Date.now(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, msgPath);
  }
}

export async function compressProfileImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas not supported.'));
          return;
        }
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        const dx = (size - w) / 2;
        const dy = (size - h) / 2;
        ctx.drawImage(img, dx, dy, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        if (dataUrl.length > 110000) {
          resolve(canvas.toDataURL('image/jpeg', 0.58));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

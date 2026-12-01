import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  Heart,
  Users,
  MessageCircle,
  UserPlus,
  Sparkles,
  Search,
  MapPin,
  Briefcase,
  GraduationCap,
  Send,
  CalendarHeart,
  Reply,
  Plus,
  Check,
  Shield,
  ShieldCheck,
  Lock,
  Unlock,
  Ban,
  UserX,
  Globe,
  LogOut,
  Trash2,
  Upload,
  Eye,
  EyeOff,
  Flame,
  UserCheck,
  SlidersHorizontal,
  Smartphone,
  Shuffle,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage, pickText } from '../i18n/LanguageContext';
import {
  AVATAR_EMOJIS,
  AVATAR_GRADIENTS,
  ChatMessageDoc,
  ChatRoomDoc,
  ChatRoomType,
  CoupleRelationshipStatus,
  CoupleSeekingMode,
  DATING_ICEBREAKERS,
  DEFAULT_DATING_PRIVACY,
  DatingAccountType,
  DatingBlockDoc,
  DatingChatPermission,
  DatingGender,
  DatingLikeDoc,
  DatingMatchDoc,
  DatingPhotoVisibility,
  DatingProfileDoc,
  INTEREST_OPTIONS,
  LANGUAGE_OPTIONS,
  LifestyleChoice,
  LookingForPreference,
  RelationshipGoal,
} from '../types/dating';
import {
  blockDatingUser,
  compressProfileImageFile,
  createMultiChatRoom,
  inviteMemberToRoom,
  joinPublicChatRoom,
  leaveChatRoom,
  normalizePrivacySettings,
  openOrCreateSingleChatRoom,
  saveDatingProfile,
  sendChatMessage,
  sendDatingInteraction,
  unblockDatingUser,
  unmatchDatingUser,
} from '../utils/datingFirestore';

interface DatingConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type DatingTab = 'discover' | 'matches' | 'chat' | 'profile';
type DiscoverModeFilter = 'all' | 'single' | 'couple';
type ChatTypeFilter = 'all' | 'single' | 'duo' | 'multiple';

function getGradientClass(gradientId?: string): string {
  return (
    AVATAR_GRADIENTS.find((g) => g.id === gradientId)?.className ||
    'from-rose-500 to-amber-500'
  );
}

function formatMessageTime(ts: any): string {
  try {
    const date =
      ts && typeof ts.toDate === 'function'
        ? ts.toDate()
        : typeof ts === 'number'
        ? new Date(ts)
        : null;
    if (!date) return 'Now';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'Now';
  }
}

export const DatingConnectModal: React.FC<DatingConnectModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { lang } = useLanguage();
  const { authReady, firebaseUser, userProfile, openUserPanel } = useAuth();

  const uid = firebaseUser?.uid || '';
  const isVerifiedUser = Boolean(authReady && firebaseUser && firebaseUser.emailVerified);

  const [activeTab, setActiveTab] = useState<DatingTab>('discover');
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Live Firestore Data
  const [myProfile, setMyProfile] = useState<DatingProfileDoc | null>(null);
  const [allProfiles, setAllProfiles] = useState<DatingProfileDoc[]>([]);
  const [sentLikes, setSentLikes] = useState<DatingLikeDoc[]>([]);
  const [receivedLikes, setReceivedLikes] = useState<DatingLikeDoc[]>([]);
  const [matchesA, setMatchesA] = useState<DatingMatchDoc[]>([]);
  const [matchesB, setMatchesB] = useState<DatingMatchDoc[]>([]);
  const [myRooms, setMyRooms] = useState<ChatRoomDoc[]>([]);
  const [publicRooms, setPublicRooms] = useState<ChatRoomDoc[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [roomMessages, setRoomMessages] = useState<ChatMessageDoc[]>([]);

  // Discover filters & inspector
  const [modeFilter, setModeFilter] = useState<DiscoverModeFilter>('all');
  const [goalFilter, setGoalFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [minAgeFilter, setMinAgeFilter] = useState(18);
  const [maxAgeFilter, setMaxAgeFilter] = useState(65);
  const [selectedInterestFilters, setSelectedInterestFilters] = useState<string[]>([]);
  const [interestMatchMode, setInterestMatchMode] = useState<'any' | 'all'>('any');
  const [onlySharedWithMe, setOnlySharedWithMe] = useState(false);
  const [showFiltersPanel, setShowFiltersPanel] = useState(true);
  const [inspectedProfile, setInspectedProfile] = useState<DatingProfileDoc | null>(null);
  const [busyLikeUid, setBusyLikeUid] = useState<string | null>(null);
  const [busyPrivacyUid, setBusyPrivacyUid] = useState<string | null>(null);
  const [blockedUsers, setBlockedUsers] = useState<DatingBlockDoc[]>([]);
  const [shakeSpotlightProfile, setShakeSpotlightProfile] = useState<DatingProfileDoc | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [shakeUsedFallback, setShakeUsedFallback] = useState(false);
  const [shakeSensorEnabled, setShakeSensorEnabled] = useState(false);
  const shakeCycleUidsRef = useRef<string[]>([]);
  const lastShakeAtRef = useRef<number>(0);
  const shakeTimerRef = useRef<number | null>(null);
  const shakeSensorSupported =
    typeof window !== 'undefined' && 'DeviceMotionEvent' in window;

  // Chat UI states
  const [chatTypeFilter, setChatTypeFilter] = useState<ChatTypeFilter>('all');
  const [messageInput, setMessageInput] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [replyTo, setReplyTo] = useState<{ id: string; text: string; sender: string } | null>(null);
  const [showIcebreakers, setShowIcebreakers] = useState(false);
  const [showDateComposer, setShowDateComposer] = useState(false);
  const [dateVenue, setDateVenue] = useState('');
  const [dateTimeText, setDateTimeText] = useState('');
  const [showNewRoomModal, setShowNewRoomModal] = useState(false);
  const [newRoomType, setNewRoomType] = useState<ChatRoomType>('single');
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [newRoomTopic, setNewRoomTopic] = useState('');
  const [newRoomMaxMembers, setNewRoomMaxMembers] = useState(4);
  const [newRoomPublic, setNewRoomPublic] = useState(true);
  const [selectedInviteUids, setSelectedInviteUids] = useState<string[]>([]);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [showInviteDropdown, setShowInviteDropdown] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Profile form state
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [accountType, setAccountType] = useState<DatingAccountType>('single');
  const [displayName, setDisplayName] = useState('');
  const [age, setAge] = useState(24);
  const [gender, setGender] = useState<DatingGender>('man');
  const [lookingFor, setLookingFor] = useState<LookingForPreference>('everyone');
  const [relationshipGoal, setRelationshipGoal] = useState<RelationshipGoal>('serious');
  const [city, setCity] = useState('Kolkata');
  const [occupation, setOccupation] = useState('');
  const [education, setEducation] = useState('');
  const [bio, setBio] = useState('');
  const [heightCm, setHeightCm] = useState(170);
  const [drinking, setDrinking] = useState<LifestyleChoice>('no');
  const [smoking, setSmoking] = useState<LifestyleChoice>('no');
  const [languages, setLanguages] = useState<string[]>(['Bengali', 'English']);
  const [interests, setInterests] = useState<string[]>(['Coffee & Cafes', 'Music & Concerts']);
  const [partnerOneName, setPartnerOneName] = useState('');
  const [partnerOneAge, setPartnerOneAge] = useState(25);
  const [partnerTwoName, setPartnerTwoName] = useState('');
  const [partnerTwoAge, setPartnerTwoAge] = useState(24);
  const [coupleStatus, setCoupleStatus] = useState<CoupleRelationshipStatus>('dating');
  const [togetherSince, setTogetherSince] = useState('2023');
  const [coupleVibe, setCoupleVibe] = useState('');
  const [coupleSeeking, setCoupleSeeking] = useState<CoupleSeekingMode>('other_couples');
  const [avatarEmoji, setAvatarEmoji] = useState('❤️');
  const [avatarGradient, setAvatarGradient] = useState('rose-amber');
  const [photoUrl, setPhotoUrl] = useState('');
  const [is18PlusConfirmed, setIs18PlusConfirmed] = useState(true);
  const [profileActive, setProfileActive] = useState(true);
  const [photoVisibility, setPhotoVisibility] = useState<DatingPhotoVisibility>(
    DEFAULT_DATING_PRIVACY.photoVisibility
  );
  const [chatPermission, setChatPermission] = useState<DatingChatPermission>(
    DEFAULT_DATING_PRIVACY.chatPermission
  );
  const [hideAge, setHideAge] = useState<boolean>(DEFAULT_DATING_PRIVACY.hideAge);
  const [hideCity, setHideCity] = useState<boolean>(DEFAULT_DATING_PRIVACY.hideCity);
  const [hideCouplePartnerNames, setHideCouplePartnerNames] = useState<boolean>(
    DEFAULT_DATING_PRIVACY.hideCouplePartnerNames
  );
  const [incognitoDiscovery, setIncognitoDiscovery] = useState<boolean>(
    DEFAULT_DATING_PRIVACY.incognitoDiscovery
  );
  const [savingProfile, setSavingProfile] = useState(false);

  // Subscribe to real-time Firestore collections when modal is open & user verified
  useEffect(() => {
    if (!isOpen || !isVerifiedUser || !uid) return;

    const myProfPath = `dating_profiles/${uid}`;
    const unsubMyProf = onSnapshot(
      doc(db, 'dating_profiles', uid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as DatingProfileDoc;
          const priv = normalizePrivacySettings(d.privacySettings);
          setMyProfile(d);
          setAccountType(d.accountType);
          setDisplayName(d.displayName);
          setAge(d.age);
          setGender(d.gender);
          setLookingFor(d.lookingFor);
          setRelationshipGoal(d.relationshipGoal);
          setCity(d.city);
          setOccupation(d.occupation);
          setEducation(d.education);
          setBio(d.bio);
          setHeightCm(d.heightCm);
          setDrinking(d.drinking);
          setSmoking(d.smoking);
          setLanguages(Array.isArray(d.languages) ? d.languages : []);
          setInterests(Array.isArray(d.interests) ? d.interests : []);
          if (d.coupleInfo) {
            setPartnerOneName(d.coupleInfo.partnerOneName || '');
            setPartnerOneAge(d.coupleInfo.partnerOneAge || 24);
            setPartnerTwoName(d.coupleInfo.partnerTwoName || '');
            setPartnerTwoAge(d.coupleInfo.partnerTwoAge || 24);
            setCoupleStatus(d.coupleInfo.relationshipStatus || 'dating');
            setTogetherSince(d.coupleInfo.togetherSince || '');
            setCoupleVibe(d.coupleInfo.coupleVibe || '');
            setCoupleSeeking(d.coupleInfo.seekingMode || 'other_couples');
          }
          setAvatarEmoji(d.avatarEmoji || '❤️');
          setAvatarGradient(d.avatarGradient || 'rose-amber');
          setPhotoUrl(d.photoUrl || '');
          setIs18PlusConfirmed(Boolean(d.is18PlusConfirmed));
          setProfileActive(Boolean(d.active));
          setPhotoVisibility(priv.photoVisibility);
          setChatPermission(priv.chatPermission);
          setHideAge(priv.hideAge);
          setHideCity(priv.hideCity);
          setHideCouplePartnerNames(priv.hideCouplePartnerNames);
          setIncognitoDiscovery(priv.incognitoDiscovery);
        } else {
          setMyProfile(null);
          if (!displayName && userProfile?.displayName) {
            setDisplayName(userProfile.displayName);
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, myProfPath)
    );

    const profilesQuery = query(
      collection(db, 'dating_profiles'),
      where('active', '==', true),
      limit(100)
    );
    const unsubProfiles = onSnapshot(
      profilesQuery,
      (snap) => {
        setAllProfiles(snap.docs.map((d) => d.data() as DatingProfileDoc));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'dating_profiles')
    );

    const sentLikesQ = query(
      collection(db, 'dating_likes'),
      where('fromUid', '==', uid),
      limit(100)
    );
    const unsubSentLikes = onSnapshot(
      sentLikesQ,
      (snap) => setSentLikes(snap.docs.map((d) => d.data() as DatingLikeDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'dating_likes')
    );

    const recvLikesQ = query(
      collection(db, 'dating_likes'),
      where('toUid', '==', uid),
      limit(100)
    );
    const unsubRecvLikes = onSnapshot(
      recvLikesQ,
      (snap) => setReceivedLikes(snap.docs.map((d) => d.data() as DatingLikeDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'dating_likes')
    );

    const matchAQ = query(
      collection(db, 'dating_matches'),
      where('userA', '==', uid),
      limit(60)
    );
    const unsubMatchA = onSnapshot(
      matchAQ,
      (snap) => setMatchesA(snap.docs.map((d) => d.data() as DatingMatchDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'dating_matches')
    );

    const matchBQ = query(
      collection(db, 'dating_matches'),
      where('userB', '==', uid),
      limit(60)
    );
    const unsubMatchB = onSnapshot(
      matchBQ,
      (snap) => setMatchesB(snap.docs.map((d) => d.data() as DatingMatchDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'dating_matches')
    );

    const myRoomsQ = query(
      collection(db, 'chat_rooms'),
      where('memberUids', 'array-contains', uid),
      limit(50)
    );
    const unsubMyRooms = onSnapshot(
      myRoomsQ,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as ChatRoomDoc);
        list.sort((a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0));
        setMyRooms(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chat_rooms')
    );

    const pubRoomsQ = query(
      collection(db, 'chat_rooms'),
      where('isPublicGroup', '==', true),
      limit(40)
    );
    const unsubPubRooms = onSnapshot(
      pubRoomsQ,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as ChatRoomDoc);
        list.sort((a, b) => (b.lastMessageAt || 0) - (a.lastMessageAt || 0));
        setPublicRooms(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chat_rooms')
    );

    const blocksQ = query(
      collection(db, 'dating_blocks'),
      where('blockerUid', '==', uid),
      limit(100)
    );
    const unsubBlocks = onSnapshot(
      blocksQ,
      (snap) => setBlockedUsers(snap.docs.map((d) => d.data() as DatingBlockDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'dating_blocks')
    );

    return () => {
      unsubMyProf();
      unsubProfiles();
      unsubSentLikes();
      unsubRecvLikes();
      unsubMatchA();
      unsubMatchB();
      unsubMyRooms();
      unsubPubRooms();
      unsubBlocks();
    };
  }, [isOpen, isVerifiedUser, uid, userProfile?.displayName]);

  // Subscribe to messages of active chat room
  useEffect(() => {
    if (!isOpen || !isVerifiedUser || !activeRoomId) {
      setRoomMessages([]);
      return;
    }
    const msgPath = `chat_rooms/${activeRoomId}/messages`;
    const msgQ = query(
      collection(db, 'chat_rooms', activeRoomId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(120)
    );
    const unsub = onSnapshot(
      msgQ,
      (snap) => {
        setRoomMessages(snap.docs.map((d) => d.data() as ChatMessageDoc));
        setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, msgPath)
    );
    return () => unsub();
  }, [isOpen, isVerifiedUser, activeRoomId]);

  const blockedUidSet = useMemo(
    () => new Set(blockedUsers.map((b) => b.blockedUid)),
    [blockedUsers]
  );

  const allMatches = useMemo(() => {
    const map = new Map<string, DatingMatchDoc>();
    [...matchesA, ...matchesB].forEach((m) => {
      if (m.status !== 'active') return;
      const otherUid = m.userA === uid ? m.userB : m.userA;
      if (blockedUidSet.has(otherUid)) return;
      map.set(m.matchId, m);
    });
    return Array.from(map.values());
  }, [matchesA, matchesB, uid, blockedUidSet]);

  const matchedUidSet = useMemo(() => {
    const set = new Set<string>();
    allMatches.forEach((m) => {
      const otherUid = m.userA === uid ? m.userB : m.userA;
      if (otherUid) set.add(otherUid);
    });
    return set;
  }, [allMatches, uid]);

  const getPrivacyDisplay = useCallback(
    (p: DatingProfileDoc) => {
      const isMatched = p.ownerUid === uid || matchedUidSet.has(p.ownerUid);
      const priv = normalizePrivacySettings(p.privacySettings);
      const canSeePhoto = isMatched || priv.photoVisibility !== 'matches_only';
      const canDirectChat = isMatched || priv.chatPermission !== 'matches_only';
      const ageHidden = !isMatched && priv.hideAge;
      const cityHidden = !isMatched && priv.hideCity;
      const partnerNamesHidden = !isMatched && priv.hideCouplePartnerNames;
      const shownAge = ageHidden ? '18+' : String(p.age);
      const shownCity = cityHidden
        ? pickText(lang, {
            en: 'Private Region',
            hi: 'प्राइवेट लोकेशन',
            bn: 'প্রাইভেট লোকেশন',
          })
        : p.city;

      return {
        isMatched,
        priv,
        canSeePhoto,
        canDirectChat,
        ageHidden,
        cityHidden,
        partnerNamesHidden,
        shownAge,
        shownCity,
      };
    },
    [matchedUidSet, uid, lang]
  );

  const sentLikeMap = useMemo(() => {
    const m = new Map<string, DatingLikeDoc>();
    sentLikes.forEach((l) => m.set(l.toUid, l));
    return m;
  }, [sentLikes]);

  const visibleIncomingLikes = useMemo(
    () =>
      receivedLikes.filter(
        (l) => l.action !== 'pass' && !blockedUidSet.has(l.fromUid)
      ),
    [receivedLikes, blockedUidSet]
  );

  const availableCities = useMemo(() => {
    const cityMap = new Map<string, string>();
    allProfiles.forEach((p) => {
      if (p.ownerUid === uid || blockedUidSet.has(p.ownerUid)) return;
      const { cityHidden } = getPrivacyDisplay(p);
      if (cityHidden) return;
      const trimmed = (p.city || '').trim();
      if (!trimmed) return;
      const key = trimmed.toLowerCase();
      if (!cityMap.has(key)) cityMap.set(key, trimmed);
    });
    return Array.from(cityMap.values()).sort((a, b) => a.localeCompare(b));
  }, [allProfiles, uid, blockedUidSet, getPrivacyDisplay]);

  const myInterestsList = useMemo(
    () => (Array.isArray(myProfile?.interests) ? myProfile.interests : []),
    [myProfile?.interests]
  );

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (modeFilter !== 'all') count += 1;
    if (goalFilter !== 'all') count += 1;
    if (locationFilter.trim()) count += 1;
    if (minAgeFilter !== 18 || maxAgeFilter !== 65) count += 1;
    if (selectedInterestFilters.length > 0) count += 1;
    if (onlySharedWithMe) count += 1;
    if (searchQuery.trim()) count += 1;
    return count;
  }, [
    modeFilter,
    goalFilter,
    locationFilter,
    minAgeFilter,
    maxAgeFilter,
    selectedInterestFilters,
    onlySharedWithMe,
    searchQuery,
  ]);

  const resetDiscoverFilters = () => {
    setModeFilter('all');
    setGoalFilter('all');
    setSearchQuery('');
    setLocationFilter('');
    setMinAgeFilter(18);
    setMaxAgeFilter(65);
    setSelectedInterestFilters([]);
    setInterestMatchMode('any');
    setOnlySharedWithMe(false);
  };

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const loc = locationFilter.trim().toLowerCase();
    const selectedSet = new Set(selectedInterestFilters.map((i) => i.toLowerCase()));
    const mySet = new Set(myInterestsList.map((i) => i.toLowerCase()));

    const scoreProfile = (p: DatingProfileDoc) => {
      const pInterests = (p.interests || []).map((i) => i.toLowerCase());
      let score = 0;
      pInterests.forEach((item) => {
        if (selectedSet.has(item)) score += 2;
        if (mySet.has(item)) score += 1;
      });
      return score;
    };

    return allProfiles
      .filter((p) => {
        if (p.ownerUid === uid || blockedUidSet.has(p.ownerUid)) return false;
        if (modeFilter !== 'all' && p.accountType !== modeFilter) return false;
        if (goalFilter !== 'all' && p.relationshipGoal !== goalFilter) return false;

        const { ageHidden, cityHidden, partnerNamesHidden } = getPrivacyDisplay(p);

        if (loc) {
          if (cityHidden || !(p.city || '').toLowerCase().includes(loc)) {
            return false;
          }
        }

        const ageFilterActive = minAgeFilter > 18 || maxAgeFilter < 65;
        if (ageFilterActive && ageHidden) {
          return false;
        }

        const primaryInRange = p.age >= minAgeFilter && p.age <= maxAgeFilter;
        const coupleInRange =
          p.accountType === 'couple' &&
          p.coupleInfo &&
          ((p.coupleInfo.partnerOneAge >= minAgeFilter &&
            p.coupleInfo.partnerOneAge <= maxAgeFilter) ||
            (p.coupleInfo.partnerTwoAge >= minAgeFilter &&
              p.coupleInfo.partnerTwoAge <= maxAgeFilter));
        if (!primaryInRange && !coupleInRange) return false;

        const pInterestLower = (p.interests || []).map((i) => i.toLowerCase());

        if (selectedInterestFilters.length > 0) {
          const matchedSelected = selectedInterestFilters.filter((tag) =>
            pInterestLower.includes(tag.toLowerCase())
          );
          if (interestMatchMode === 'all') {
            if (matchedSelected.length !== selectedInterestFilters.length) return false;
          } else if (matchedSelected.length === 0) {
            return false;
          }
        }

        if (onlySharedWithMe && mySet.size > 0) {
          const hasSharedWithMe = pInterestLower.some((i) => mySet.has(i));
          if (!hasSharedWithMe) return false;
        }

        if (q) {
          const hay = [
            p.displayName,
            cityHidden ? '' : p.city,
            p.bio,
            p.occupation,
            p.education,
            ...(p.interests || []),
            partnerNamesHidden ? '' : p.coupleInfo?.partnerOneName || '',
            partnerNamesHidden ? '' : p.coupleInfo?.partnerTwoName || '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => scoreProfile(b) - scoreProfile(a));
  }, [
    allProfiles,
    uid,
    blockedUidSet,
    getPrivacyDisplay,
    modeFilter,
    goalFilter,
    locationFilter,
    minAgeFilter,
    maxAgeFilter,
    selectedInterestFilters,
    interestMatchMode,
    onlySharedWithMe,
    myInterestsList,
    searchQuery,
  ]);

  const visibleMyRooms = useMemo(() => {
    return myRooms.filter((r) => {
      if (r.roomType === 'single') {
        const otherUid = r.memberUids.find((id) => id !== uid);
        if (otherUid && blockedUidSet.has(otherUid)) return false;
      }
      return true;
    });
  }, [myRooms, uid, blockedUidSet]);

  const filteredMyRooms = useMemo(() => {
    if (chatTypeFilter === 'all') return visibleMyRooms;
    return visibleMyRooms.filter((r) => r.roomType === chatTypeFilter);
  }, [visibleMyRooms, chatTypeFilter]);

  const joinablePublicRooms = useMemo(() => {
    return publicRooms.filter((r) => {
      if (r.memberUids.includes(uid)) return false;
      if (r.memberUids.length >= r.maxMembers) return false;
      if (blockedUidSet.has(r.creatorUid)) return false;
      if (chatTypeFilter !== 'all' && r.roomType !== chatTypeFilter) return false;
      return true;
    });
  }, [publicRooms, uid, blockedUidSet, chatTypeFilter]);

  const activeRoom = useMemo(
    () => visibleMyRooms.find((r) => r.roomId === activeRoomId) || null,
    [visibleMyRooms, activeRoomId]
  );

  // Auto-select first room if none selected or active room got hidden by block
  useEffect(() => {
    if (activeRoomId && !visibleMyRooms.some((r) => r.roomId === activeRoomId)) {
      setActiveRoomId(visibleMyRooms[0]?.roomId || null);
    } else if (!activeRoomId && visibleMyRooms.length > 0) {
      setActiveRoomId(visibleMyRooms[0].roomId);
    }
  }, [visibleMyRooms, activeRoomId]);

  const triggerPartnerShake = useCallback(
    (source: 'button' | 'motion' = 'button') => {
      if (isShaking) return;
      const now = Date.now();
      if (source === 'motion' && now - lastShakeAtRef.current < 1200) {
        return;
      }
      lastShakeAtRef.current = now;

      const others = allProfiles.filter(
        (p) => p.ownerUid !== uid && !blockedUidSet.has(p.ownerUid)
      );
      if (others.length === 0) {
        setNotice({
          type: 'err',
          text: pickText(lang, {
            en: 'No other active profiles available yet to shake & discover.',
            hi: 'शेक करके खोजने के लिए अभी कोई अन्य सक्रिय प्रोफ़ाइल नहीं है।',
            bn: 'শেক করে পার্টনার খুঁজতে এখনো অন্য কোনো সক্রিয় প্রোফাইল নেই।',
          }),
        });
        return;
      }

      setIsShaking(true);
      setNotice(null);
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate([35, 30, 55]);
        }
      } catch {
        // Ignore haptic errors on unsupported browsers
      }

      const filteredUnpassed = filteredProfiles.filter(
        (p) => sentLikeMap.get(p.ownerUid)?.action !== 'pass'
      );
      const allUnpassed = others.filter(
        (p) => sentLikeMap.get(p.ownerUid)?.action !== 'pass'
      );

      let usedFallback = false;
      let pool = filteredUnpassed;
      if (pool.length === 0 && filteredProfiles.length > 0) {
        pool = filteredProfiles;
      } else if (pool.length === 0) {
        pool = allUnpassed.length > 0 ? allUnpassed : others;
        usedFallback = true;
      }

      let remaining = pool.filter(
        (p) => !shakeCycleUidsRef.current.includes(p.ownerUid)
      );
      if (remaining.length === 0) {
        shakeCycleUidsRef.current = [];
        remaining = pool.filter(
          (p) => pool.length === 1 || p.ownerUid !== shakeSpotlightProfile?.ownerUid
        );
        if (remaining.length === 0) remaining = pool;
      }

      const picked = remaining[Math.floor(Math.random() * remaining.length)];
      shakeCycleUidsRef.current.push(picked.ownerUid);

      if (shakeTimerRef.current) {
        window.clearTimeout(shakeTimerRef.current);
      }
      shakeTimerRef.current = window.setTimeout(() => {
        setShakeSpotlightProfile(picked);
        setShakeUsedFallback(usedFallback);
        setIsShaking(false);
      }, 420);
    },
    [
      isShaking,
      allProfiles,
      uid,
      blockedUidSet,
      lang,
      filteredProfiles,
      sentLikeMap,
      shakeSpotlightProfile?.ownerUid,
    ]
  );

  // Clean up shake timer on unmount
  useEffect(() => {
    return () => {
      if (shakeTimerRef.current) {
        window.clearTimeout(shakeTimerRef.current);
      }
    };
  }, []);

  // Live device-motion accelerometer listener when Auto-Shake sensor is enabled
  useEffect(() => {
    if (!isOpen || !isVerifiedUser || activeTab !== 'discover' || !shakeSensorEnabled) {
      return;
    }
    let lastX: number | null = null;
    let lastY: number | null = null;
    let lastZ: number | null = null;

    const handleMotion = (event: DeviceMotionEvent) => {
      const acc = event.accelerationIncludingGravity || event.acceleration;
      if (!acc) return;
      const x = acc.x ?? 0;
      const y = acc.y ?? 0;
      const z = acc.z ?? 0;
      if (lastX !== null && lastY !== null && lastZ !== null) {
        const delta = Math.abs(x - lastX) + Math.abs(y - lastY) + Math.abs(z - lastZ);
        if (delta > 22) {
          triggerPartnerShake('motion');
        }
      }
      lastX = x;
      lastY = y;
      lastZ = z;
    };

    window.addEventListener('devicemotion', handleMotion);
    return () => window.removeEventListener('devicemotion', handleMotion);
  }, [isOpen, isVerifiedUser, activeTab, shakeSensorEnabled, triggerPartnerShake]);

  if (!isOpen) return null;

  const handleToggleShakeSensor = async () => {
    if (shakeSensorEnabled) {
      setShakeSensorEnabled(false);
      return;
    }
    try {
      const dm = window.DeviceMotionEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (dm && typeof dm.requestPermission === 'function') {
        const perm = await dm.requestPermission();
        if (perm !== 'granted') {
          setNotice({
            type: 'err',
            text: pickText(lang, {
              en: 'Motion sensor permission denied. You can still use the Shake & Discover button.',
              hi: 'मोशन सेंसर की अनुमति नहीं मिली। आप बटन से भी शेक डिस्कवर कर सकते हैं।',
              bn: 'মোশন সেন্সরের অনুমতি পাওয়া যায়নি। আপনি বাটনে ক্লিক করেই শেক ডিসকভার ব্যবহার করতে পারবেন।',
            }),
          });
          return;
        }
      }
      setShakeSensorEnabled(true);
      setNotice({
        type: 'ok',
        text: pickText(lang, {
          en: 'Shake sensor active! Shake your phone to discover a random partner or couple.',
          hi: 'शेक सेंसर चालू है! पार्टनर खोजने के लिए फ़ोन हिलाएँ।',
          bn: 'শেক সেন্সর চালু হয়েছে! পার্টনার খুঁজতে ফোনটি ঝাঁকান (Shake করুন)।',
        }),
      });
    } catch {
      setShakeSensorEnabled(true);
    }
  };

  const myEffectiveName =
    myProfile?.displayName || userProfile?.displayName || firebaseUser?.displayName || 'Member';
  const myEffectiveType: DatingAccountType = myProfile?.accountType || 'single';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid) return;
    if (!is18PlusConfirmed) {
      setNotice({
        type: 'err',
        text: pickText(lang, {
          en: 'You must confirm that all profile members are 18+ years old.',
          hi: 'यह पुष्टि करना ज़रूरी है कि सभी सदस्य 18+ वर्ष के हैं।',
          bn: 'সকল সদস্যের বয়স ১৮+ বছর—এটি নিশ্চিত করা বাধ্যতামূলক।',
        }),
      });
      return;
    }
    if (displayName.trim().length < 2) {
      setNotice({ type: 'err', text: 'Display name must be at least 2 characters.' });
      return;
    }
    if (bio.trim().length < 5) {
      setNotice({ type: 'err', text: 'Please write a short bio (at least 5 characters).' });
      return;
    }

    setSavingProfile(true);
    setNotice(null);
    try {
      await saveDatingProfile(
        uid,
        {
          accountType,
          displayName,
          age,
          gender,
          lookingFor,
          relationshipGoal,
          city,
          occupation,
          education,
          bio,
          heightCm,
          drinking,
          smoking,
          languages,
          interests,
          coupleInfo: {
            partnerOneName,
            partnerOneAge,
            partnerTwoName,
            partnerTwoAge,
            relationshipStatus: coupleStatus,
            togetherSince,
            coupleVibe,
            seekingMode: coupleSeeking,
          },
          avatarEmoji,
          avatarGradient,
          photoUrl,
          is18PlusConfirmed,
          active: incognitoDiscovery ? false : profileActive,
          privacySettings: {
            photoVisibility,
            chatPermission,
            hideAge,
            hideCity,
            hideCouplePartnerNames,
            incognitoDiscovery,
          },
        },
        Boolean(myProfile)
      );
      setNotice({
        type: 'ok',
        text: pickText(lang, {
          en: 'Dating profile saved live! You can now match and chat.',
          hi: 'डेटिंग प्रोफ़ाइल सेव हो गई! अब आप मैच और चैट कर सकते हैं।',
          bn: 'ডেটিং প্রোফাইল সেভ হয়েছে! এখন আপনি ম্যাচ ও চ্যাট করতে পারবেন।',
        }),
      });
      setActiveTab('discover');
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Could not save profile.' });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressProfileImageFile(file);
      setPhotoUrl(compressed);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Image upload failed.' });
    }
  };

  const handleLikeAction = async (
    target: DatingProfileDoc,
    action: 'like' | 'super_like' | 'pass'
  ) => {
    if (!uid) return;
    if (!myProfile) {
      setNotice({
        type: 'err',
        text: pickText(lang, {
          en: 'Please save your Single or Couple dating profile first before sending likes.',
          hi: 'लाइक भेजने से पहले कृपया अपनी सिंगल या कपल प्रोफ़ाइल सेव करें।',
          bn: 'লাইক পাঠানোর আগে অনুগ্রহ করে আপনার সিঙ্গেল বা কাপল ডেটিং প্রোফাইল সেভ করুন।',
        }),
      });
      setActiveTab('profile');
      return;
    }

    setBusyLikeUid(target.ownerUid);
    setNotice(null);
    try {
      const res = await sendDatingInteraction({
        myUid: uid,
        myName: myProfile.displayName,
        myAccountType: myProfile.accountType,
        targetProfile: target,
        action,
        alreadyLikedByMe: sentLikeMap.has(target.ownerUid),
      });
      if (res.matched) {
        setNotice({
          type: 'ok',
          text: pickText(lang, {
            en: `It's a Mutual Match with ${target.displayName}! Start chatting now.`,
            hi: `${target.displayName} के साथ आपका मैच हो गया है! अभी चैट शुरू करें।`,
            bn: `${target.displayName}-এর সাথে মিউচুয়াল ম্যাচ হয়েছে! এখনই চ্যাট শুরু করুন।`,
          }),
        });
      } else if (action !== 'pass') {
        setNotice({
          type: 'ok',
          text: `${action === 'super_like' ? 'Super Connect' : 'Like'} sent to ${target.displayName}.`,
        });
      }
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Action failed.' });
    } finally {
      setBusyLikeUid(null);
    }
  };

  const handleStartDirectChat = async (targetUid: string, targetName: string) => {
    if (!uid) return;
    if (blockedUidSet.has(targetUid)) {
      setNotice({
        type: 'err',
        text: pickText(lang, {
          en: `You have blocked ${targetName}. Unblock them in Privacy Shield to chat again.`,
          hi: `आपने ${targetName} को ब्लॉक किया है। चैट करने के लिए पहले अनब्लॉक करें।`,
          bn: `আপনি ${targetName}-কে ব্লক করেছেন। চ্যাট করতে প্রাইভেসি শিল্ড থেকে আনব্লক করুন।`,
        }),
      });
      return;
    }

    const targetProf = allProfiles.find((p) => p.ownerUid === targetUid);
    if (targetProf && !getPrivacyDisplay(targetProf).canDirectChat) {
      setNotice({
        type: 'err',
        text: pickText(lang, {
          en: `${targetName} only accepts 1:1 chats from Mutual Matches. Send a Like or Super Connect first!`,
          hi: `${targetName} केवल म्यूचुअल मैच से ही 1:1 चैट स्वीकार करते हैं। पहले लाइक भेजें!`,
          bn: `${targetName} শুধুমাত্র মিউচুয়াল ম্যাচের সাথেই ১:১ চ্যাট অনুমোদন করেন। আগে লাইক পাঠান!`,
        }),
      });
      return;
    }

    try {
      const room = await openOrCreateSingleChatRoom({
        myUid: uid,
        myName: myEffectiveName,
        targetUid,
        targetName,
      });
      setActiveRoomId(room.roomId);
      setActiveTab('chat');
      setInspectedProfile(null);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Could not open 1:1 chat.' });
    }
  };

  const handleUnmatch = async (targetUid: string, targetName: string) => {
    if (!uid) return;
    setBusyPrivacyUid(targetUid);
    setNotice(null);
    try {
      await unmatchDatingUser({ myUid: uid, targetUid });
      setNotice({
        type: 'ok',
        text: pickText(lang, {
          en: `Unmatched with ${targetName}.`,
          hi: `${targetName} के साथ अनमैच किया गया।`,
          bn: `${targetName}-এর সাথে আনম্যাচ করা হয়েছে।`,
        }),
      });
      if (inspectedProfile?.ownerUid === targetUid) setInspectedProfile(null);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Could not unmatch user.' });
    } finally {
      setBusyPrivacyUid(null);
    }
  };

  const handleBlockUser = async (targetUid: string, targetName: string) => {
    if (!uid) return;
    setBusyPrivacyUid(targetUid);
    setNotice(null);
    try {
      await blockDatingUser({
        blockerUid: uid,
        blockedUid: targetUid,
        blockedName: targetName,
        reason: 'User privacy block',
      });
      if (inspectedProfile?.ownerUid === targetUid) setInspectedProfile(null);
      if (shakeSpotlightProfile?.ownerUid === targetUid) setShakeSpotlightProfile(null);
      setNotice({
        type: 'ok',
        text: pickText(lang, {
          en: `${targetName} blocked. They are hidden from your Discover, Matches, and 1:1 chats.`,
          hi: `${targetName} को ब्लॉक कर दिया गया। वे अब डिस्कवर, मैच और 1:1 चैट में नहीं दिखेंगे।`,
          bn: `${targetName}-কে ব্লক করা হয়েছে। তিনি আর আপনার ডিসকভার, ম্যাচ ও ১:১ চ্যাটে থাকবেন না।`,
        }),
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Could not block profile.' });
    } finally {
      setBusyPrivacyUid(null);
    }
  };

  const handleUnblockUser = async (blockedUid: string, blockedName: string) => {
    if (!uid) return;
    setBusyPrivacyUid(blockedUid);
    setNotice(null);
    try {
      await unblockDatingUser({ blockerUid: uid, blockedUid });
      setNotice({
        type: 'ok',
        text: pickText(lang, {
          en: `${blockedName} unblocked.`,
          hi: `${blockedName} को अनब्लॉक किया गया।`,
          bn: `${blockedName}-কে আনব্লক করা হয়েছে।`,
        }),
      });
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Could not unblock profile.' });
    } finally {
      setBusyPrivacyUid(null);
    }
  };

  const handleCreateRoomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid) return;
    setCreatingRoom(true);
    setNotice(null);
    try {
      if (newRoomType === 'single') {
        const targetUid = selectedInviteUids[0];
        const target = allProfiles.find((p) => p.ownerUid === targetUid);
        if (!target) {
          setNotice({ type: 'err', text: 'Select 1 person or couple for Single 1:1 chat.' });
          setCreatingRoom(false);
          return;
        }
        if (!getPrivacyDisplay(target).canDirectChat) {
          setNotice({
            type: 'err',
            text: pickText(lang, {
              en: `${target.displayName} only accepts 1:1 chats from Mutual Matches.`,
              hi: `${target.displayName} केवल म्यूचुअल मैच से ही 1:1 चैट स्वीकार करते हैं।`,
              bn: `${target.displayName} শুধুমাত্র মিউচুয়াল ম্যাচের সাথেই ১:১ চ্যাট করেন।`,
            }),
          });
          setCreatingRoom(false);
          return;
        }
        const room = await openOrCreateSingleChatRoom({
          myUid: uid,
          myName: myEffectiveName,
          targetUid: target.ownerUid,
          targetName: target.displayName,
        });
        setActiveRoomId(room.roomId);
        setShowNewRoomModal(false);
        setSelectedInviteUids([]);
        return;
      }

      const invited = selectedInviteUids
        .map((id) => {
          const p = allProfiles.find((prof) => prof.ownerUid === id);
          return p ? { uid: p.ownerUid, name: p.displayName } : null;
        })
        .filter((x): x is { uid: string; name: string } => Boolean(x));

      if (newRoomType === 'duo' && invited.length < 1) {
        setNotice({
          type: 'err',
          text: 'Duo chat needs at least 1 other member or couple selected.',
        });
        setCreatingRoom(false);
        return;
      }

      const room = await createMultiChatRoom({
        creatorUid: uid,
        creatorName: myEffectiveName,
        roomType: newRoomType,
        title:
          newRoomTitle.trim() ||
          (newRoomType === 'duo' ? 'Duo & Couple Lounge' : 'Singles & Couples Group'),
        topic:
          newRoomTopic.trim() ||
          (newRoomType === 'duo'
            ? 'Double Date & Duo Hangout'
            : 'Open Group Discussion & Meetups'),
        invitedMembers: invited,
        maxMembers: newRoomType === 'duo' ? Math.min(4, Math.max(2, newRoomMaxMembers)) : newRoomMaxMembers,
        isPublicGroup: newRoomPublic,
      });

      setActiveRoomId(room.roomId);
      setShowNewRoomModal(false);
      setNewRoomTitle('');
      setNewRoomTopic('');
      setSelectedInviteUids([]);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Failed to create chat room.' });
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleSendMessage = async (
    customType: 'text' | 'icebreaker' | 'date_invite' = 'text',
    customText?: string
  ) => {
    if (!activeRoom || !uid) return;
    const body = (customText ?? messageInput).trim();
    if (!body) return;
    setSendingMsg(true);
    try {
      await sendChatMessage({
        room: activeRoom,
        senderUid: uid,
        senderName: myEffectiveName,
        senderType: myEffectiveType,
        messageType: customType,
        text: body,
        replyTo,
        dateVenue: customType === 'date_invite' ? dateVenue.trim() || 'Coffee House / Cafe' : '',
        dateTimeText:
          customType === 'date_invite' ? dateTimeText.trim() || 'This Weekend · 6:00 PM' : '',
      });
      if (customType !== 'icebreaker') {
        setMessageInput('');
      }
      setReplyTo(null);
      setShowDateComposer(false);
      setDateVenue('');
      setDateTimeText('');
      setShowIcebreakers(false);
    } catch (err: any) {
      setNotice({ type: 'err', text: err?.message || 'Could not send message.' });
    } finally {
      setSendingMsg(false);
    }
  };

  const toggleTag = (list: string[], setList: (v: string[]) => void, item: string, max: number) => {
    if (list.includes(item)) {
      setList(list.filter((x) => x !== item));
    } else if (list.length < max) {
      setList([...list, item]);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/85 backdrop-blur-md">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-6xl h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-800 bg-slate-950/90">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center text-white shrink-0">
              <Heart className="w-4 h-4 fill-current" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white whitespace-nowrap">
                {pickText(lang, {
                  en: 'MPR Connect — Dating, Couple Dating & Live Chat',
                  hi: 'एमपीआर कनेक्ट — सिंगल व कपल डेटिंग और लाइव चैट',
                  bn: 'এম্পিয়ার কানেক্ট — সিঙ্গেল ও কাপল ডেটিং এবং লাইভ চ্যাট',
                })}
              </h2>
              <p className="text-[11px] text-slate-400">
                {pickText(lang, {
                  en: 'Single & Couple Profiles · Mutual Matching · 1:1 Single, Duo & Multiple Group Chats',
                  hi: 'सिंगल और कपल प्रोफ़ाइल · म्यूचुअल मैच · 1:1 सिंगल, डुओ और ग्रुप चैट',
                  bn: 'সিঙ্গেল ও কাপল প্রোফাইল · মিউচুয়াল ম্যাচ · ১:১ সিঙ্গেল, ডুয়ো ও মাল্টিপল গ্রুপ চ্যাট',
                })}
              </p>
            </div>
          </div>

          {/* Primary Tab Switcher */}
          <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-xl p-1 overflow-x-auto">
            {(
              [
                {
                  id: 'discover',
                  icon: Flame,
                  label: pickText(lang, { en: 'Discover', hi: 'डिस्कवर', bn: 'ডিসকভার' }),
                },
                {
                  id: 'matches',
                  icon: Heart,
                  label: pickText(lang, {
                    en: `Matches (${allMatches.length})`,
                    hi: `मैच (${allMatches.length})`,
                    bn: `ম্যাচ (${allMatches.length})`,
                  }),
                },
                {
                  id: 'chat',
                  icon: MessageCircle,
                  label: pickText(lang, {
                    en: `Chats (${visibleMyRooms.length})`,
                    hi: `चैट (${visibleMyRooms.length})`,
                    bn: `চ্যাট (${visibleMyRooms.length})`,
                  }),
                },
                {
                  id: 'profile',
                  icon: UserCheck,
                  label: pickText(lang, {
                    en: myProfile ? 'My Profile' : 'Create Profile',
                    hi: myProfile ? 'मेरी प्रोफ़ाइल' : 'प्रोफ़ाइल बनाएँ',
                    bn: myProfile ? 'আমার প্রোফাইল' : 'প্রোফাইল খুলুন',
                  }),
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isAct = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isAct
                      ? 'bg-rose-500 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Banner */}
        {notice && (
          <div
            className={`px-5 py-2.5 text-xs flex items-center justify-between border-b ${
              notice.type === 'ok'
                ? 'bg-emerald-950/60 border-emerald-800/60 text-emerald-200'
                : 'bg-rose-950/60 border-rose-800/60 text-rose-200'
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-slate-400 hover:text-white ml-4 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {/* Auth Verification Gate */}
        {!isVerifiedUser ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h3 className="text-lg font-bold text-white">
                {pickText(lang, {
                  en: 'Verified Account Required for Dating & Live Chat',
                  hi: 'डेटिंग और लाइव चैट के लिए वेरिफ़ाइड अकाउंट ज़रूरी है',
                  bn: 'ডেটিং ও লাইভ চ্যাটের জন্য ভেরিফাইড অ্যাকাউন্ট প্রয়োজন',
                })}
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                {pickText(lang, {
                  en: 'Sign in with a verified email account to create your Single or Couple dating profile, match with real members, and join 1:1, Duo, or Group chats.',
                  hi: 'अपनी सिंगल या कपल प्रोफ़ाइल बनाने, असली यूज़र्स से मैच करने और सिंगल/डुओ/ग्रुप चैट करने के लिए वेरिफ़ाइड ईमेल से लॉगिन करें।',
                  bn: 'সিঙ্গেল বা কাপল প্রোফাইল তৈরি করতে, রিয়েল ইউজারদের সাথে ম্যাচ করতে এবং ১:১, ডুয়ো বা গ্রুপ চ্যাটে যোগ দিতে ভেরিফাইড অ্যাকাউন্ট দিয়ে লগইন করুন।',
                })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                openUserPanel();
              }}
              className="px-5 py-2.5 bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
            >
              {pickText(lang, {
                en: 'Open Login & Verification',
                hi: 'लॉगिन व वेरिफ़िकेशन खोलें',
                bn: 'লগইন ও ভেরিফিকেশন খুলুন',
              })}
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-hidden flex flex-col">
            {/* TAB 1: DISCOVER */}
            {activeTab === 'discover' && (
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
                {!myProfile ? (
                  <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-amber-100">
                      <span className="font-bold">
                        {pickText(lang, {
                          en: 'Complete your 18+ Single or Couple profile',
                          hi: 'अपनी 18+ सिंगल या कपल प्रोफ़ाइल पूरी करें',
                          bn: 'আপনার ১৮+ সিঙ্গেল বা কাপল প্রোফাইল সম্পূর্ণ করুন',
                        })}
                      </span>
                      <span className="text-amber-300/80 ml-2">
                        {pickText(lang, {
                          en: 'so other members can discover you and match back.',
                          hi: 'ताकि अन्य सदस्य आपको देख और मैच कर सकें।',
                          bn: 'যাতে অন্য মেম্বাররা আপনাকে খুঁজে পেতে এবং ম্যাচ করতে পারেন।',
                        })}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('profile')}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                    >
                      {pickText(lang, {
                        en: 'Setup Dating Profile',
                        hi: 'प्रोफ़ाइल सेटअप करें',
                        bn: 'প্রোফাইল সেটআপ করুন',
                      })}
                    </button>
                  </div>
                ) : (
                  (!myProfile.active ||
                    normalizePrivacySettings(myProfile.privacySettings).incognitoDiscovery) && (
                    <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs text-emerald-100">
                        <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>
                          {pickText(lang, {
                            en: 'Incognito / Paused Discovery Active — Your card is hidden from browsing, while your existing matches & chats stay live.',
                            hi: 'इनकॉग्निटो / पॉज़्ड मोड चालू है — आपकी प्रोफ़ाइल डिस्कवर से छिपी है, लेकिन मौजूदा मैच और चैट जारी हैं।',
                            bn: 'ইনকগনিটো / পজড মোড চালু আছে — আপনার প্রোফাইল ডিসকভার থেকে লুকানো আছে, তবে বর্তমান ম্যাচ ও চ্যাট সক্রিয় থাকবে।',
                          })}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('profile')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 hover:bg-emerald-500/30 text-emerald-200 font-semibold text-xs cursor-pointer whitespace-nowrap"
                      >
                        {pickText(lang, {
                          en: 'Privacy Shield',
                          hi: 'प्राइवेसी सेटिंग्स',
                          bn: 'প্রাইভেসি শিল্ড',
                        })}
                      </button>
                    </div>
                  )
                )}

                {/* Filter Bar */}
                <div className="space-y-3 pb-3 border-b border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                      {(
                        [
                          { id: 'all', label: pickText(lang, { en: 'All', hi: 'सभी', bn: 'সবাই' }) },
                          {
                            id: 'single',
                            label: pickText(lang, { en: 'Singles', hi: 'सिंगल्स', bn: 'সিঙ্গেল' }),
                          },
                          {
                            id: 'couple',
                            label: pickText(lang, { en: 'Couples', hi: 'कपल्स', bn: 'কাপল' }),
                          },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setModeFilter(f.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            modeFilter === f.id
                              ? 'bg-slate-800 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 flex-1 max-w-2xl justify-end">
                      <div className="relative flex-1 min-w-[180px]">
                        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={pickText(lang, {
                            en: 'Search name, bio, occupation...',
                            hi: 'नाम, बायो या पेशा खोजें...',
                            bn: 'নাম, বায়ো বা পেশা খুঁজুন...',
                          })}
                          className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
                        />
                      </div>

                      <motion.button
                        type="button"
                        onClick={() => triggerPartnerShake('button')}
                        animate={
                          isShaking
                            ? { rotate: [0, -10, 10, -8, 8, -4, 0], x: [0, -3, 3, -2, 2, 0] }
                            : { rotate: 0, x: 0 }
                        }
                        transition={{ duration: 0.42 }}
                        className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-rose-500/20 cursor-pointer whitespace-nowrap"
                        title={pickText(lang, {
                          en: 'Shake to randomly discover a matching partner or couple',
                          hi: 'मैचिंग पार्टनर या कपल रैंडम रूप से खोजने के लिए शेक करें',
                          bn: 'ম্যাচিং পার্টনার বা কাপল খুঁজে পেতে শেক করুন',
                        })}
                      >
                        <Shuffle className={`w-3.5 h-3.5 ${isShaking ? 'animate-spin' : ''}`} />
                        <span>
                          {isShaking
                            ? pickText(lang, {
                                en: 'Shaking...',
                                hi: 'खोज रहे हैं...',
                                bn: 'খোঁজা হচ্ছে...',
                              })
                            : pickText(lang, {
                                en: 'Shake Discover',
                                hi: 'शेक डिस्कवर',
                                bn: 'শেক ডিসকভার',
                              })}
                        </span>
                      </motion.button>

                      {shakeSensorSupported && (
                        <button
                          type="button"
                          onClick={() => void handleToggleShakeSensor()}
                          className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                            shakeSensorEnabled
                              ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                          title={pickText(lang, {
                            en: 'Toggle phone motion shake sensor',
                            hi: 'फ़ोन शेक सेंसर चालू/बंद करें',
                            bn: 'ফোন শেক সেন্সর চালু/বন্ধ করুন',
                          })}
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">
                            {shakeSensorEnabled ? 'Sensor On' : 'Motion'}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setShowFiltersPanel((prev) => !prev)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                          showFiltersPanel || activeFilterCount > 0
                            ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span>
                          {pickText(lang, { en: 'Filters', hi: 'फ़िल्टर', bn: 'ফিল্টার' })}
                          {activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
                        </span>
                      </button>

                      {activeFilterCount > 0 && (
                        <button
                          type="button"
                          onClick={resetDiscoverFilters}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-800 bg-slate-950 hover:border-slate-600 text-xs text-slate-400 hover:text-white cursor-pointer"
                        >
                          {pickText(lang, { en: 'Reset', hi: 'रीसेट', bn: 'রিসেট' })}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expanded Location, Age Range, Goal & Shared Interests Controls */}
                  <AnimatePresence initial={false}>
                    {showFiltersPanel && (
                      <motion.div
                        key="discover-filters-panel"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                        className="overflow-hidden"
                      >
                        <div className="p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {/* Location Filter */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-rose-400" />
                              {pickText(lang, { en: 'Location / City', hi: 'लोकेशन / शहर', bn: 'অবস্থান / শহর' })}
                            </span>
                            {myProfile?.city && (
                              <button
                                type="button"
                                onClick={() =>
                                  setLocationFilter((prev) =>
                                    prev.toLowerCase() === myProfile.city.toLowerCase()
                                      ? ''
                                      : myProfile.city
                                  )
                                }
                                className={`text-[10px] px-1.5 py-0.5 rounded border cursor-pointer ${
                                  locationFilter.toLowerCase() === myProfile.city.toLowerCase()
                                    ? 'bg-rose-500/20 border-rose-500/40 text-rose-200'
                                    : 'border-slate-700 text-slate-400 hover:text-white'
                                }`}
                              >
                                {pickText(lang, {
                                  en: `Near ${myProfile.city}`,
                                  hi: `${myProfile.city} के पास`,
                                  bn: `${myProfile.city}-এর কাছে`,
                                })}
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={locationFilter}
                              onChange={(e) => setLocationFilter(e.target.value)}
                              list="dating-city-suggestions"
                              placeholder={pickText(lang, {
                                en: 'Any city (e.g. Kolkata, Delhi)...',
                                hi: 'कोई भी शहर लिखें...',
                                bn: 'যেকোনো শহর লিখুন...',
                              })}
                              className="flex-1 min-w-0 px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
                            />
                            {availableCities.length > 0 && (
                              <select
                                aria-label="Select city"
                                value={
                                  availableCities.find(
                                    (c) => c.toLowerCase() === locationFilter.trim().toLowerCase()
                                  ) || ''
                                }
                                onChange={(e) => setLocationFilter(e.target.value)}
                                className="max-w-[125px] px-2 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-rose-500"
                              >
                                <option value="">
                                  {pickText(lang, { en: 'All Cities', hi: 'सभी शहर', bn: 'সব শহর' })}
                                </option>
                                {availableCities.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>
                          <datalist id="dating-city-suggestions">
                            {availableCities.map((c) => (
                              <option key={c} value={c} />
                            ))}
                          </datalist>
                        </div>

                        {/* Age Range Filter */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
                            <span>
                              {pickText(lang, {
                                en: `Age Range: ${minAgeFilter}–${maxAgeFilter} yrs`,
                                hi: `उम्र सीमा: ${minAgeFilter}–${maxAgeFilter} वर्ष`,
                                bn: `বয়স সীমা: ${minAgeFilter}–${maxAgeFilter} বছর`,
                              })}
                            </span>
                            <div className="flex items-center gap-1">
                              {[
                                { label: '18–25', min: 18, max: 25 },
                                { label: '26–35', min: 26, max: 35 },
                                { label: '36–50', min: 36, max: 50 },
                                { label: '18+', min: 18, max: 65 },
                              ].map((preset) => {
                                const isPresetActive =
                                  minAgeFilter === preset.min && maxAgeFilter === preset.max;
                                return (
                                  <button
                                    key={preset.label}
                                    type="button"
                                    onClick={() => {
                                      setMinAgeFilter(preset.min);
                                      setMaxAgeFilter(preset.max);
                                    }}
                                    className={`px-1.5 py-0.5 rounded text-[10px] border cursor-pointer tabular-nums ${
                                      isPresetActive
                                        ? 'bg-rose-500/20 border-rose-500/50 text-rose-200'
                                        : 'border-slate-800 text-slate-400 hover:text-white'
                                    }`}
                                  >
                                    {preset.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              min={18}
                              max={maxAgeFilter}
                              value={minAgeFilter}
                              onChange={(e) => {
                                const val = Math.max(18, Math.min(maxAgeFilter, Number(e.target.value) || 18));
                                setMinAgeFilter(val);
                              }}
                              className="w-12 px-1.5 py-1 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white text-center tabular-nums focus:outline-none focus:border-rose-500"
                              aria-label="Minimum age"
                            />
                            <input
                              type="range"
                              min={18}
                              max={99}
                              value={minAgeFilter}
                              onChange={(e) =>
                                setMinAgeFilter(Math.min(Number(e.target.value), maxAgeFilter))
                              }
                              className="flex-1 accent-rose-500 cursor-pointer"
                              aria-label="Minimum age slider"
                            />
                            <input
                              type="range"
                              min={18}
                              max={99}
                              value={maxAgeFilter}
                              onChange={(e) =>
                                setMaxAgeFilter(Math.max(Number(e.target.value), minAgeFilter))
                              }
                              className="flex-1 accent-amber-400 cursor-pointer"
                              aria-label="Maximum age slider"
                            />
                            <input
                              type="number"
                              min={minAgeFilter}
                              max={99}
                              value={maxAgeFilter}
                              onChange={(e) => {
                                const val = Math.min(99, Math.max(minAgeFilter, Number(e.target.value) || 65));
                                setMaxAgeFilter(val);
                              }}
                              className="w-12 px-1.5 py-1 bg-slate-900 border border-slate-800 rounded-lg text-xs text-white text-center tabular-nums focus:outline-none focus:border-rose-500"
                              aria-label="Maximum age"
                            />
                          </div>
                        </div>

                        {/* Relationship Goal Filter */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
                            <span>
                              {pickText(lang, {
                                en: 'Relationship Goal',
                                hi: 'रिलेशनशिप गोल',
                                bn: 'সম্পর্কের লক্ষ্য',
                              })}
                            </span>
                            <span className="text-[10px] text-slate-400 tabular-nums">
                              {filteredProfiles.length}{' '}
                              {pickText(lang, { en: 'found', hi: 'मिले', bn: 'টি পাওয়া গেছে' })}
                            </span>
                          </div>
                          <select
                            value={goalFilter}
                            onChange={(e) => setGoalFilter(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-rose-500"
                          >
                            <option value="all">All Goals</option>
                            <option value="serious">Serious Dating</option>
                            <option value="casual_dating">Casual Dating</option>
                            <option value="couple_meetup">Couple Meetup / Double Date</option>
                            <option value="friendship">Friendship</option>
                            <option value="marriage">Marriage</option>
                          </select>
                        </div>
                      </div>

                      {/* Shared Interests Filter Strip */}
                      <div className="pt-2 border-t border-slate-800/80 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-300">
                            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                            <span>
                              {pickText(lang, {
                                en: 'Shared Interests Filter',
                                hi: 'समान रुचियों से फ़िल्टर',
                                bn: 'একই পছন্দের ফিল্টার',
                              })}
                            </span>
                            {selectedInterestFilters.length > 1 && (
                              <div className="inline-flex items-center rounded-lg bg-slate-900 border border-slate-800 p-0.5 text-[10px]">
                                <button
                                  type="button"
                                  onClick={() => setInterestMatchMode('any')}
                                  className={`px-1.5 py-0.5 rounded cursor-pointer ${
                                    interestMatchMode === 'any'
                                      ? 'bg-rose-500 text-white'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  Match Any
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setInterestMatchMode('all')}
                                  className={`px-1.5 py-0.5 rounded cursor-pointer ${
                                    interestMatchMode === 'all'
                                      ? 'bg-rose-500 text-white'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  Match All
                                </button>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {myInterestsList.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setOnlySharedWithMe((prev) => !prev)}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                                  onlySharedWithMe
                                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                                }`}
                              >
                                {pickText(lang, {
                                  en: `Shared with My Profile (${myInterestsList.length})`,
                                  hi: `मेरी पसंद से मैच (${myInterestsList.length})`,
                                  bn: `আমার পছন্দের সাথে মিল (${myInterestsList.length})`,
                                })}
                              </button>
                            )}
                            {(selectedInterestFilters.length > 0 || onlySharedWithMe) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedInterestFilters([]);
                                  setOnlySharedWithMe(false);
                                }}
                                className="text-[11px] text-rose-300 hover:text-rose-200 cursor-pointer"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {INTEREST_OPTIONS.map((tag) => {
                            const selected = selectedInterestFilters.includes(tag);
                            const isMine = myInterestsList.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() =>
                                  setSelectedInterestFilters((prev) =>
                                    prev.includes(tag)
                                      ? prev.filter((item) => item !== tag)
                                      : [...prev, tag]
                                  )
                                }
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                                  selected
                                    ? 'bg-rose-500/25 border-rose-500 text-rose-100'
                                    : isMine
                                    ? 'bg-slate-900 border-amber-500/40 text-amber-200 hover:border-amber-400'
                                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                                }`}
                                title={isMine ? 'In your profile interests' : undefined}
                              >
                                {isMine && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
                                <span>{tag}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Partner Search Shake Spotlight */}
                <AnimatePresence mode="wait">
                  {(isShaking || shakeSpotlightProfile) && (
                    <motion.div
                      key={isShaking ? 'shake-loading' : `shake-${shakeSpotlightProfile?.profileId}`}
                      initial={{ opacity: 0, y: -10, scale: 0.96 }}
                      animate={
                        isShaking
                          ? {
                              opacity: 1,
                              y: 0,
                              scale: 1,
                              rotate: [0, -2.5, 2.5, -2, 2, -1, 0],
                              x: [0, -6, 6, -4, 4, 0],
                            }
                          : { opacity: 1, y: 0, scale: 1, rotate: 0, x: 0 }
                      }
                      exit={{ opacity: 0, y: -10, scale: 0.96 }}
                      transition={{ duration: 0.32 }}
                      className="p-4 rounded-2xl bg-gradient-to-r from-rose-500/15 via-slate-950 to-amber-500/15 border border-rose-500/40 shadow-xl"
                    >
                      {isShaking ? (
                        <div className="flex items-center justify-center gap-3 py-5 text-xs text-rose-200 font-semibold">
                          <Shuffle className="w-5 h-5 text-amber-400 animate-spin" />
                          <span>
                            {pickText(lang, {
                              en: 'Shaking for your next partner or couple match...',
                              hi: 'आपके अगले पार्टनर या कपल मैच को खोजा जा रहा है...',
                              bn: 'আপনার জন্য পার্টনার বা কাপল ম্যাচ খোঁজা হচ্ছে...',
                            })}
                          </span>
                        </div>
                      ) : (
                        shakeSpotlightProfile &&
                        (() => {
                          const spotPriv = getPrivacyDisplay(shakeSpotlightProfile);
                          return (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                              <div className="flex items-start gap-3.5 min-w-0">
                                <button
                                  type="button"
                                  onClick={() => setInspectedProfile(shakeSpotlightProfile)}
                                  className={`w-16 h-16 rounded-2xl relative bg-gradient-to-br ${getGradientClass(
                                    shakeSpotlightProfile.avatarGradient
                                  )} flex items-center justify-center overflow-hidden shrink-0 border border-white/10 cursor-pointer`}
                                >
                                  {shakeSpotlightProfile.photoUrl ? (
                                    <>
                                      <img
                                        src={shakeSpotlightProfile.photoUrl}
                                        alt={shakeSpotlightProfile.displayName}
                                        referrerPolicy="no-referrer"
                                        className={`w-full h-full object-cover ${
                                          !spotPriv.canSeePhoto ? 'blur-md scale-110 brightness-75' : ''
                                        }`}
                                      />
                                      {!spotPriv.canSeePhoto && (
                                        <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                                          <Lock className="w-4 h-4 text-white drop-shadow" />
                                        </span>
                                      )}
                                    </>
                                  ) : (
                                    <span className="text-3xl select-none">
                                      {shakeSpotlightProfile.avatarEmoji || '❤️'}
                                    </span>
                                  )}
                                </button>

                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                    <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white font-bold">
                                      {pickText(lang, {
                                        en: 'Shake Match Spotlight',
                                        hi: 'शेक मैच स्पॉटलाइट',
                                        bn: 'শেক ম্যাচ স্পটলাইট',
                                      })}
                                    </span>
                                    <span className="text-amber-300 font-semibold">
                                      {shakeSpotlightProfile.accountType === 'couple'
                                        ? 'Couple Profile'
                                        : 'Single Profile'}{' '}
                                      · {spotPriv.shownCity}
                                    </span>
                                    {shakeUsedFallback && (
                                      <span className="text-[10px] text-slate-400">
                                        (Broadened beyond active filters)
                                      </span>
                                    )}
                                  </div>

                                  <div className="text-sm font-bold text-white flex items-center gap-2 flex-wrap">
                                    <span>
                                      {shakeSpotlightProfile.displayName},{' '}
                                      <span className="tabular-nums">{spotPriv.shownAge}</span>
                                    </span>
                                    <span className="text-xs font-normal text-slate-400 capitalize">
                                      · {shakeSpotlightProfile.relationshipGoal.replace('_', ' ')}
                                    </span>
                                    {(!spotPriv.canSeePhoto || !spotPriv.canDirectChat) && (
                                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-300 font-medium">
                                        <Shield className="w-3 h-3" />
                                        Match Privacy
                                      </span>
                                    )}
                                  </div>

                                  <p className="text-xs text-slate-300 line-clamp-2">
                                    {shakeSpotlightProfile.bio}
                                  </p>

                                  {(shakeSpotlightProfile.interests || []).length > 0 && (
                                    <div className="flex flex-wrap gap-1 pt-0.5">
                                      {shakeSpotlightProfile.interests.slice(0, 4).map((tag) => {
                                        const isShared =
                                          selectedInterestFilters.includes(tag) ||
                                          myInterestsList.includes(tag);
                                        return (
                                          <span
                                            key={tag}
                                            className={`px-2 py-0.5 rounded-md text-[10px] border ${
                                              isShared
                                                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 font-semibold'
                                                : 'bg-slate-900 border-slate-800 text-slate-400'
                                            }`}
                                          >
                                            {tag}
                                          </span>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={busyLikeUid === shakeSpotlightProfile.ownerUid}
                                  onClick={() => void handleLikeAction(shakeSpotlightProfile, 'like')}
                                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer ${
                                    sentLikeMap.get(shakeSpotlightProfile.ownerUid)?.action === 'like'
                                      ? 'bg-rose-500 text-white'
                                      : 'bg-rose-500/20 border border-rose-500/40 text-rose-200 hover:bg-rose-500 hover:text-white'
                                  }`}
                                >
                                  <Heart className="w-3.5 h-3.5" />
                                  <span>
                                    {sentLikeMap.get(shakeSpotlightProfile.ownerUid)?.action === 'like'
                                      ? 'Liked'
                                      : 'Like'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busyLikeUid === shakeSpotlightProfile.ownerUid}
                                  onClick={() =>
                                    void handleLikeAction(shakeSpotlightProfile, 'super_like')
                                  }
                                  className="px-2.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 hover:bg-amber-400 hover:text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                                  title="Super Connect"
                                >
                                  <Sparkles className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleStartDirectChat(
                                      shakeSpotlightProfile.ownerUid,
                                      shakeSpotlightProfile.displayName
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                                >
                                  {spotPriv.canDirectChat ? (
                                    <MessageCircle className="w-3.5 h-3.5 text-sky-400" />
                                  ) : (
                                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                                  )}
                                  <span>{spotPriv.canDirectChat ? 'Chat' : 'Match to Chat'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setInspectedProfile(shakeSpotlightProfile)}
                                  className="px-2.5 py-1.5 rounded-xl border border-slate-700 hover:border-slate-500 text-slate-200 text-xs cursor-pointer"
                                >
                                  View
                                </button>
                              <button
                                type="button"
                                onClick={() => triggerPartnerShake('button')}
                                className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Shuffle className="w-3.5 h-3.5" />
                                <span>
                                  {pickText(lang, {
                                    en: 'Shake Again',
                                    hi: 'फिर से शेक',
                                    bn: 'আবার শেক',
                                  })}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setShakeSpotlightProfile(null)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                                aria-label="Dismiss shake spotlight"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          );
                        })()
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Profiles Grid */}
                {filteredProfiles.length === 0 ? (
                  <motion.div
                    key="discover-empty-state"
                    initial={{ opacity: 0, y: 10, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.22, ease: 'easeOut' }}
                    className="p-10 text-center border border-slate-800 rounded-2xl bg-slate-950/60 space-y-3"
                  >
                    <Users className="w-8 h-8 text-slate-500 mx-auto" />
                    <div className="text-sm font-semibold text-white">
                      {pickText(lang, {
                        en: 'No matching profiles visible yet',
                        hi: 'अभी कोई मैचिंग प्रोफ़ाइल नहीं मिली',
                        bn: 'এখনো কোনো ম্যাচিং প্রোফাইল পাওয়া যায়নি',
                      })}
                    </div>
                    <p className="text-xs text-slate-400 max-w-md mx-auto">
                      {activeFilterCount > 0
                        ? pickText(lang, {
                            en: 'No profiles match your current Location, Age Range, or Shared Interests filters. Try widening your search criteria.',
                            hi: 'मौजूदा लोकेशन, उम्र या पसंद फ़िल्टर से कोई प्रोफ़ाइल नहीं मिली। फ़िल्टर बदलकर देखें।',
                            bn: 'বর্তমান অবস্থান, বয়স বা পছন্দের ফিল্টারের সাথে কোনো প্রোফাইল মেলেনি। ফিল্টার পরিবর্তন করে দেখুন।',
                          })
                        : pickText(lang, {
                            en: 'When verified members publish their Single or Couple profiles, they appear live here. You can also test multi-user matching & chat across two signed-in accounts.',
                            hi: 'जब वेरिफ़ाइड यूज़र्स अपनी सिंगल या कपल प्रोफ़ाइल सेव करते हैं, वे यहाँ लाइव दिखते हैं।',
                            bn: 'ভেরিফাইড মেম্বাররা সিঙ্গেল বা কাপল প্রোফাইল সেভ করলেই তা এখানে লাইভ দেখাবে।',
                          })}
                    </p>
                    {activeFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={resetDiscoverFilters}
                        className="px-4 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold cursor-pointer"
                      >
                        {pickText(lang, {
                          en: 'Clear All Filters',
                          hi: 'सभी फ़िल्टर हटाएँ',
                          bn: 'সব ফিল্টার মুছুন',
                        })}
                      </button>
                    )}
                  </motion.div>
                ) : (
                  <div className="relative grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {filteredProfiles.map((p, idx) => {
                        const myLike = sentLikeMap.get(p.ownerUid);
                        const isCouple = p.accountType === 'couple';
                        const pPriv = getPrivacyDisplay(p);
                        return (
                          <motion.div
                            key={p.profileId}
                            layout
                            initial={{ opacity: 0, scale: 0.94, y: 14 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.92, y: -10 }}
                            transition={{
                              layout: { type: 'spring', stiffness: 420, damping: 32 },
                              opacity: { duration: 0.18 },
                              scale: { duration: 0.2 },
                              y: { duration: 0.2, delay: Math.min(idx * 0.02, 0.12) },
                            }}
                            className="border border-slate-800 bg-slate-950 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-700 transition-colors"
                          >
                          <div>
                            {/* Profile Visual Header */}
                            <div
                              onClick={() => setInspectedProfile(p)}
                              className={`h-36 relative bg-gradient-to-br ${getGradientClass(
                                p.avatarGradient
                              )} cursor-pointer flex items-center justify-center overflow-hidden`}
                            >
                              {p.photoUrl ? (
                                <>
                                  <img
                                    src={p.photoUrl}
                                    alt={p.displayName}
                                    referrerPolicy="no-referrer"
                                    className={`w-full h-full object-cover ${
                                      !pPriv.canSeePhoto ? 'blur-lg scale-110 brightness-75' : ''
                                    }`}
                                  />
                                  {!pPriv.canSeePhoto && (
                                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 text-center px-3">
                                      <Lock className="w-5 h-5 text-white mb-1 drop-shadow" />
                                      <span className="text-[10px] font-semibold text-white/95 drop-shadow">
                                        {pickText(lang, {
                                          en: 'Photo locked · Match to reveal',
                                          hi: 'फ़ोटो लॉक · देखने के लिए मैच करें',
                                          bn: 'ছবি লক · দেখতে ম্যাচ করুন',
                                        })}
                                      </span>
                                    </div>
                                  )}
                                </>
                              ) : (
                                <span className="text-5xl select-none">{p.avatarEmoji || '❤️'}</span>
                              )}
                              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent" />
                              <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-amber-200/90 flex items-center gap-1.5">
                                    <span>{isCouple ? 'Couple Profile' : 'Single Profile'} · 18+</span>
                                    {(pPriv.isMatched || !pPriv.canSeePhoto || !pPriv.canDirectChat) && (
                                      <Shield className="w-3 h-3 text-emerald-300 shrink-0" />
                                    )}
                                  </div>
                                  <h3 className="text-base font-bold text-white truncate">
                                    {p.displayName}, <span className="tabular-nums">{pPriv.shownAge}</span>
                                  </h3>
                                </div>
                              </div>
                            </div>

                            {/* Body */}
                            <div className="p-4 space-y-2.5">
                              <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
                                <span className="inline-flex items-center gap-1 text-slate-300">
                                  <MapPin className="w-3 h-3 text-rose-400" />
                                  {pPriv.shownCity}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="capitalize">{p.relationshipGoal.replace('_', ' ')}</span>
                                {p.occupation && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="truncate max-w-[140px]">{p.occupation}</span>
                                  </>
                                )}
                              </div>

                              {isCouple && p.coupleInfo?.partnerOneName && (
                                <div className="text-xs text-rose-200 bg-rose-500/10 border border-rose-500/20 rounded-lg px-2.5 py-1.5">
                                  {pPriv.partnerNamesHidden ? (
                                    <span className="inline-flex items-center gap-1.5 text-rose-200/90">
                                      <Lock className="w-3 h-3 text-rose-300 shrink-0" />
                                      <span>
                                        Couple Partners · Hidden until match (
                                        <span className="capitalize">
                                          {p.coupleInfo.relationshipStatus.replace('_', ' ')}
                                        </span>
                                        )
                                      </span>
                                    </span>
                                  ) : (
                                    <>
                                      {p.coupleInfo.partnerOneName} ({p.coupleInfo.partnerOneAge}) &amp;{' '}
                                      {p.coupleInfo.partnerTwoName} ({p.coupleInfo.partnerTwoAge}) ·{' '}
                                      <span className="capitalize">
                                        {p.coupleInfo.relationshipStatus.replace('_', ' ')}
                                      </span>
                                    </>
                                  )}
                                </div>
                              )}

                              <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed">
                                {p.bio}
                              </p>

                              {p.interests && p.interests.length > 0 && (
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  {p.interests.slice(0, 4).map((tag) => {
                                    const isShared =
                                      selectedInterestFilters.includes(tag) ||
                                      myInterestsList.includes(tag);
                                    return (
                                      <span
                                        key={tag}
                                        className={`px-2 py-0.5 rounded-md text-[10px] border ${
                                          isShared
                                            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300 font-semibold'
                                            : 'bg-slate-900 border-slate-800 text-slate-400'
                                        }`}
                                      >
                                        {tag}
                                      </span>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="px-4 py-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyLikeUid === p.ownerUid}
                                onClick={() => void handleLikeAction(p, 'pass')}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-800 hover:border-slate-600 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
                              >
                                Pass
                              </button>
                              <button
                                type="button"
                                disabled={busyLikeUid === p.ownerUid}
                                onClick={() => void handleLikeAction(p, 'like')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                                  myLike?.action === 'like'
                                    ? 'bg-rose-500 text-white'
                                    : 'bg-rose-500/15 border border-rose-500/35 text-rose-200 hover:bg-rose-500 hover:text-white'
                                }`}
                              >
                                <Heart className="w-3.5 h-3.5" />
                                <span>{myLike?.action === 'like' ? 'Liked' : 'Like'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyLikeUid === p.ownerUid}
                                onClick={() => void handleLikeAction(p, 'super_like')}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                                  myLike?.action === 'super_like'
                                    ? 'bg-amber-400 text-slate-950'
                                    : 'bg-amber-500/15 border border-amber-500/35 text-amber-200 hover:bg-amber-400 hover:text-slate-950'
                                }`}
                                title="Super Connect"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => void handleStartDirectChat(p.ownerUid, p.displayName)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                              title={
                                pPriv.canDirectChat
                                  ? '1:1 Direct Chat'
                                  : 'Matches-Only Direct Chat'
                              }
                            >
                              {pPriv.canDirectChat ? (
                                <MessageCircle className="w-3.5 h-3.5 text-sky-400" />
                              ) : (
                                <Lock className="w-3.5 h-3.5 text-amber-400" />
                              )}
                              <span>{pPriv.canDirectChat ? 'Chat' : 'Match'}</span>
                            </button>
                          </div>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: MATCHES & LIKES */}
            {activeTab === 'matches' && (
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
                {/* Mutual Matches */}
                <section className="space-y-3">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Heart className="w-4 h-4 text-rose-400" />
                    <span>
                      {pickText(lang, {
                        en: 'Mutual Matches (Singles & Couples)',
                        hi: 'म्यूचुअल मैच (सिंगल्स व कपल्स)',
                        bn: 'মিউচুয়াল ম্যাচ (সিঙ্গেল ও কাপল)',
                      })}
                    </span>
                  </h3>
                  {allMatches.length === 0 ? (
                    <div className="p-5 rounded-xl border border-slate-800 bg-slate-950 text-xs text-slate-400">
                      No mutual matches yet. Like profiles in Discover to unlock matches!
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {allMatches.map((m) => {
                        const isMeA = m.userA === uid;
                        const partnerUid = isMeA ? m.userB : m.userA;
                        const partnerName = isMeA ? m.userBName : m.userAName;
                        const prof = allProfiles.find((p) => p.ownerUid === partnerUid);
                        return (
                          <div
                            key={m.matchId}
                            className="p-4 rounded-xl border border-slate-800 bg-slate-950 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-[11px] text-rose-300 capitalize">
                                {m.matchType.replace('_', ' × ')}
                              </div>
                              <div className="text-sm font-bold text-white truncate">
                                {partnerName}
                              </div>
                              {prof && (
                                <div className="text-xs text-slate-400 truncate">
                                  {prof.city} · {prof.age} yrs
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => void handleStartDirectChat(partnerUid, partnerName)}
                                className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>Chat</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyPrivacyUid === partnerUid}
                                onClick={() => void handleUnmatch(partnerUid, partnerName)}
                                className="p-1.5 rounded-lg border border-slate-800 hover:border-amber-500/50 text-slate-400 hover:text-amber-300 cursor-pointer"
                                title="Unmatch"
                              >
                                <UserX className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={busyPrivacyUid === partnerUid}
                                onClick={() => void handleBlockUser(partnerUid, partnerName)}
                                className="p-1.5 rounded-lg border border-slate-800 hover:border-rose-500/50 text-slate-400 hover:text-rose-300 cursor-pointer"
                                title="Block Profile"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Incoming Likes */}
                <section className="space-y-3">
                  <h3 className="text-sm font-bold text-white">
                    {pickText(lang, {
                      en: 'People & Couples Who Liked You',
                      hi: 'जिन्होंने आपको लाइक किया',
                      bn: 'যারা আপনাকে লাইক করেছেন',
                    })}
                  </h3>
                  {visibleIncomingLikes.length === 0 ? (
                    <div className="p-5 rounded-xl border border-slate-800 bg-slate-950 text-xs text-slate-400">
                      No incoming likes yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {visibleIncomingLikes.map((like) => {
                        const targetProf = allProfiles.find((p) => p.ownerUid === like.fromUid);
                        const alreadyLikedBack =
                          sentLikeMap.get(like.fromUid)?.action === 'like' ||
                          sentLikeMap.get(like.fromUid)?.action === 'super_like';
                        return (
                          <div
                            key={like.likeId}
                            className="p-4 rounded-xl border border-slate-800 bg-slate-950 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-[11px] text-amber-300">
                                {like.action === 'super_like' ? 'Super Connect' : 'Liked You'} ·{' '}
                                {like.fromAccountType}
                              </div>
                              <div className="text-sm font-bold text-white truncate">
                                {like.fromName}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {targetProf && !alreadyLikedBack ? (
                                <button
                                  type="button"
                                  onClick={() => void handleLikeAction(targetProf, 'like')}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                                >
                                  Match Back
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleStartDirectChat(like.fromUid, like.fromName)
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
                                >
                                  Chat
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busyPrivacyUid === like.fromUid}
                                onClick={() => void handleBlockUser(like.fromUid, like.fromName)}
                                className="p-1.5 rounded-lg border border-slate-800 hover:border-rose-500/50 text-slate-400 hover:text-rose-300 cursor-pointer"
                                title="Block Profile"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* TAB 3: LIVE MULTI-MODE CHAT (SINGLE · DUO · MULTIPLE) */}
            {activeTab === 'chat' && (
              <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
                {/* Left Sidebar: Rooms + Create New */}
                <aside className="w-full lg:w-80 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-950/70 flex flex-col max-h-[38vh] lg:max-h-none shrink-0">
                  <div className="p-3 border-b border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">
                        {pickText(lang, {
                          en: 'All Chat Channels',
                          hi: 'सभी चैट रूम',
                          bn: 'সব চ্যাট রুম',
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowNewRoomModal(true)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>New Chat</span>
                      </button>
                    </div>

                    {/* Chat Room Type Filter */}
                    <div className="grid grid-cols-4 gap-1 p-0.5 bg-slate-900 border border-slate-800 rounded-lg text-[11px]">
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'single', label: '1:1' },
                          { id: 'duo', label: 'Duo' },
                          { id: 'multiple', label: 'Group' },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setChatTypeFilter(t.id)}
                          className={`py-1 rounded font-semibold cursor-pointer transition-colors ${
                            chatTypeFilter === t.id
                              ? 'bg-slate-800 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                    {filteredMyRooms.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500">
                        No chats in this filter yet. Click &ldquo;New Chat&rdquo; to start a Single
                        1:1, Duo, or Multiple Group chat.
                      </div>
                    ) : (
                      filteredMyRooms.map((room) => {
                        const isSel = room.roomId === activeRoomId;
                        const otherMemberNames = Object.entries(room.memberNames || {})
                          .filter(([id]) => id !== uid)
                          .map(([, name]) => name);
                        const roomDisplayTitle =
                          room.roomType === 'single' && otherMemberNames[0]
                            ? otherMemberNames[0]
                            : room.title;

                        return (
                          <button
                            key={room.roomId}
                            type="button"
                            onClick={() => setActiveRoomId(room.roomId)}
                            className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                              isSel
                                ? 'bg-slate-900 border-rose-500/60'
                                : 'bg-transparent border-transparent hover:bg-slate-900/60 hover:border-slate-800'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white truncate">
                                {roomDisplayTitle}
                              </span>
                              <span className="text-[10px] font-medium text-amber-300 shrink-0">
                                {room.roomType === 'single'
                                  ? '1:1'
                                  : room.roomType === 'duo'
                                  ? `Duo · ${room.memberUids.length}`
                                  : `Group · ${room.memberUids.length}`}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 truncate mt-0.5">
                              {room.lastMessageText || room.topic || 'Tap to chat'}
                            </div>
                          </button>
                        );
                      })
                    )}

                    {/* Discover Public Duo & Multiple Group Rooms */}
                    {joinablePublicRooms.length > 0 && (
                      <div className="pt-3 mt-2 border-t border-slate-800 space-y-1.5">
                        <div className="px-2 text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
                          <Globe className="w-3 h-3 text-emerald-400" />
                          <span>Open Public Duo &amp; Group Rooms</span>
                        </div>
                        {joinablePublicRooms.map((pub) => (
                          <div
                            key={pub.roomId}
                            className="p-2.5 rounded-xl border border-slate-800 bg-slate-900/50 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">
                                {pub.title}
                              </div>
                              <div className="text-[10px] text-slate-400 tabular-nums">
                                {pub.roomType === 'duo' ? 'Duo' : 'Group'} · {pub.memberUids.length}
                                /{pub.maxMembers}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void joinPublicChatRoom({
                                  room: pub,
                                  uid,
                                  displayName: myEffectiveName,
                                }).then(() => setActiveRoomId(pub.roomId))
                              }
                              className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold shrink-0 cursor-pointer"
                            >
                              Join
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </aside>

                {/* Right Stage: Active Real-Time Chat */}
                <section className="flex-1 flex flex-col overflow-hidden bg-slate-950/30">
                  {!activeRoom ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
                      <MessageCircle className="w-10 h-10 text-slate-600" />
                      <div className="text-sm font-bold text-white">
                        Select or Create a Chat Room
                      </div>
                      <p className="text-xs text-slate-400 max-w-md">
                        Supports Single-to-Single 1:1 DMs, Duo Couple Lounge (2–4 members), and
                        Multiple Group Chat Rooms (up to 25 members) synced live via Firestore.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowNewRoomModal(true)}
                        className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold cursor-pointer"
                      >
                        + Create Single / Duo / Group Chat
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Chat Room Header */}
                      <div className="px-4 py-3 border-b border-slate-800 bg-slate-950/80 flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-white truncate">
                              {activeRoom.roomType === 'single'
                                ? Object.entries(activeRoom.memberNames || {}).find(
                                    ([id]) => id !== uid
                                  )?.[1] || activeRoom.title
                                : activeRoom.title}
                            </h3>
                            <span className="text-[11px] text-amber-300 font-medium">
                              {activeRoom.roomType === 'single'
                                ? 'Single 1:1'
                                : activeRoom.roomType === 'duo'
                                ? 'Duo / Couple'
                                : 'Multiple Group'}
                            </span>
                            {activeRoom.isPublicGroup ? (
                              <Globe className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Lock className="w-3.5 h-3.5 text-slate-500" />
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {Object.values(activeRoom.memberNames || {}).join(' · ')} (
                            <span className="tabular-nums">
                              {activeRoom.memberUids.length}/{activeRoom.maxMembers}
                            </span>
                            )
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {activeRoom.roomType !== 'single' &&
                            activeRoom.creatorUid === uid &&
                            activeRoom.memberUids.length < activeRoom.maxMembers && (
                              <div className="relative">
                                <button
                                  type="button"
                                  onClick={() => setShowInviteDropdown((v) => !v)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-amber-400 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
                                >
                                  <UserPlus className="w-3.5 h-3.5 text-amber-400" />
                                  <span>Add Member</span>
                                </button>
                                {showInviteDropdown && (
                                  <div className="absolute right-0 mt-1 w-56 max-h-56 overflow-y-auto bg-slate-900 border border-slate-700 rounded-xl shadow-xl z-20 p-1.5 space-y-1">
                                    {allProfiles
                                      .filter(
                                        (p) =>
                                          !activeRoom.memberUids.includes(p.ownerUid) &&
                                          !blockedUidSet.has(p.ownerUid)
                                      )
                                      .map((p) => (
                                        <button
                                          key={p.ownerUid}
                                          type="button"
                                          onClick={() => {
                                            void inviteMemberToRoom({
                                              room: activeRoom,
                                              inviteeUid: p.ownerUid,
                                              inviteeName: p.displayName,
                                            });
                                            setShowInviteDropdown(false);
                                          }}
                                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-800 text-xs text-white flex items-center justify-between cursor-pointer"
                                        >
                                          <span className="truncate">{p.displayName}</span>
                                          <span className="text-[10px] text-slate-400">
                                            {p.accountType}
                                          </span>
                                        </button>
                                      ))}
                                    {allProfiles.filter(
                                      (p) =>
                                        !activeRoom.memberUids.includes(p.ownerUid) &&
                                        !blockedUidSet.has(p.ownerUid)
                                    ).length === 0 && (
                                      <div className="p-2 text-[11px] text-slate-400">
                                        No other active profiles to add.
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}

                          {activeRoom.roomType === 'single' &&
                            (() => {
                              const otherUid = activeRoom.memberUids.find((id) => id !== uid);
                              const otherName =
                                (otherUid && activeRoom.memberNames?.[otherUid]) || 'Member';
                              if (!otherUid) return null;
                              return (
                                <button
                                  type="button"
                                  disabled={busyPrivacyUid === otherUid}
                                  onClick={() => void handleBlockUser(otherUid, otherName)}
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-800 hover:border-rose-500/50 text-xs text-slate-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                                  title="Block Member"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">Block</span>
                                </button>
                              );
                            })()}

                          {(activeRoom.creatorUid === uid || activeRoom.roomType !== 'single') && (
                            <button
                              type="button"
                              onClick={() => {
                                void leaveChatRoom({ room: activeRoom, uid }).then(() =>
                                  setActiveRoomId(null)
                                );
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-800 hover:border-rose-500/50 text-xs text-slate-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                              title={activeRoom.creatorUid === uid ? 'Delete Room' : 'Leave Room'}
                            >
                              {activeRoom.creatorUid === uid ? (
                                <Trash2 className="w-3.5 h-3.5" />
                              ) : (
                                <LogOut className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Message Stream */}
                      <div className="flex-1 overflow-y-auto p-4 space-y-3">
                        {roomMessages.length === 0 ? (
                          <div className="text-center py-10 text-xs text-slate-500">
                            No messages yet. Send an icebreaker or plan a date below!
                          </div>
                        ) : (
                          roomMessages.map((msg) => {
                            const isMine = msg.senderUid === uid;
                            return (
                              <div
                                key={msg.messageId}
                                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                              >
                                <div className="text-[10px] text-slate-400 mb-1 flex items-center gap-1.5 px-1">
                                  <span className="font-semibold text-slate-300">
                                    {isMine ? 'You' : msg.senderName}
                                  </span>
                                  <span>·</span>
                                  <span>{msg.senderType === 'couple' ? 'Couple' : 'Single'}</span>
                                  <span>·</span>
                                  <span className="tabular-nums">
                                    {formatMessageTime(msg.createdAt)}
                                  </span>
                                </div>

                                <div
                                  className={`group relative max-w-[85%] sm:max-w-[70%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                                    msg.messageType === 'date_invite'
                                      ? 'bg-gradient-to-br from-rose-500/20 to-amber-500/15 border border-rose-500/40 text-white'
                                      : isMine
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-slate-800 border border-slate-700 text-slate-100'
                                  }`}
                                >
                                  {msg.replyToText && (
                                    <div className="mb-1.5 px-2 py-1 rounded-lg bg-black/25 text-[11px] text-slate-200/80">
                                      <span className="font-semibold">{msg.replyToSender}: </span>
                                      {msg.replyToText}
                                    </div>
                                  )}

                                  {msg.messageType === 'date_invite' && (
                                    <div className="mb-1.5 flex items-center gap-1.5 text-amber-300 font-bold text-[11px]">
                                      <CalendarHeart className="w-3.5 h-3.5" />
                                      <span>
                                        Date Plan · {msg.dateVenue} · {msg.dateTimeText}
                                      </span>
                                    </div>
                                  )}

                                  <div className="whitespace-pre-wrap break-words">{msg.text}</div>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReplyTo({
                                        id: msg.messageId,
                                        text: msg.text.slice(0, 120),
                                        sender: msg.senderName,
                                      })
                                    }
                                    className="opacity-0 group-hover:opacity-100 absolute -top-2 right-2 p-1 rounded-md bg-slate-900 border border-slate-700 text-slate-300 hover:text-white transition-opacity cursor-pointer"
                                    title="Reply"
                                  >
                                    <Reply className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                        <div ref={chatEndRef} />
                      </div>

                      {/* Icebreaker & Date Plan Drawers */}
                      {showIcebreakers && (
                        <div className="px-4 py-2.5 border-t border-slate-800 bg-slate-900/90 space-y-1.5">
                          <div className="text-[11px] font-semibold text-amber-300">
                            Quick Icebreakers (Tap to insert)
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {DATING_ICEBREAKERS.map((ib, idx) => {
                              const line = pickText(lang, ib);
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => {
                                    setMessageInput(line);
                                    setShowIcebreakers(false);
                                  }}
                                  className="text-left p-2 rounded-lg bg-slate-950 border border-slate-800 hover:border-amber-400 text-[11px] text-slate-200 cursor-pointer"
                                >
                                  {line}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {showDateComposer && (
                        <div className="px-4 py-3 border-t border-slate-800 bg-slate-900/90 flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={dateVenue}
                            onChange={(e) => setDateVenue(e.target.value)}
                            placeholder="Venue (e.g., Blue Tokai Cafe, Park Street)"
                            className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                          />
                          <input
                            type="text"
                            value={dateTimeText}
                            onChange={(e) => setDateTimeText(e.target.value)}
                            placeholder="Day & Time (e.g., Saturday 6:30 PM)"
                            className="w-44 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                          />
                          <button
                            type="button"
                            disabled={sendingMsg}
                            onClick={() =>
                              void handleSendMessage(
                                'date_invite',
                                messageInput.trim() ||
                                  `Would you like to meet at ${dateVenue || 'a nice cafe'} on ${
                                    dateTimeText || 'this weekend'
                                  }?`
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
                          >
                            Send Date Invite
                          </button>
                        </div>
                      )}

                      {/* Reply Banner + Input */}
                      <div className="p-3 border-t border-slate-800 bg-slate-950/90 space-y-2">
                        {replyTo && (
                          <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between text-[11px] text-slate-300">
                            <span className="truncate">
                              Replying to <strong>{replyTo.sender}</strong>: {replyTo.text}
                            </span>
                            <button
                              type="button"
                              onClick={() => setReplyTo(null)}
                              className="text-slate-400 hover:text-white ml-2 cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setShowIcebreakers((v) => !v);
                              setShowDateComposer(false);
                            }}
                            className="p-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-400 text-amber-400 cursor-pointer"
                            title="Conversation Icebreakers"
                          >
                            <Sparkles className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowDateComposer((v) => !v);
                              setShowIcebreakers(false);
                            }}
                            className="p-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-rose-400 text-rose-400 cursor-pointer"
                            title="Send Date / Meetup Plan"
                          >
                            <CalendarHeart className="w-4 h-4" />
                          </button>
                          <input
                            type="text"
                            value={messageInput}
                            onChange={(e) => setMessageInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                void handleSendMessage('text');
                              }
                            }}
                            placeholder={pickText(lang, {
                              en: `Message in ${activeRoom.roomType} chat...`,
                              hi: `${activeRoom.roomType} चैट में संदेश लिखें...`,
                              bn: `${activeRoom.roomType} চ্যাটে মেসেজ লিখুন...`,
                            })}
                            className="flex-1 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
                          />
                          <button
                            type="button"
                            disabled={sendingMsg || !messageInput.trim()}
                            onClick={() => void handleSendMessage('text')}
                            className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Send</span>
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </section>
              </div>
            )}

            {/* TAB 4: MY DATING PROFILE (SINGLE & COUPLE SETUP) */}
            {activeTab === 'profile' && (
              <form
                onSubmit={handleSaveProfile}
                className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6"
              >
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Main Form (2 cols) */}
                  <div className="lg:col-span-2 space-y-5">
                    {/* Single vs Couple Toggle */}
                    <div className="p-4 rounded-xl border border-slate-800 bg-slate-950 space-y-3">
                      <div className="text-xs font-bold text-white">
                        {pickText(lang, {
                          en: 'Profile Mode (Single Dating or Couple Dating)',
                          hi: 'प्रोफ़ाइल मोड (सिंगल डेटिंग या कपल डेटिंग)',
                          bn: 'প্রোফাইল মোড (সিঙ্গেল ডেটিং বা কাপল ডেটিং)',
                        })}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setAccountType('single');
                            if (gender === 'couple') setGender('man');
                          }}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            accountType === 'single'
                              ? 'bg-rose-500/15 border-rose-500 text-white'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          <div className="text-xs font-bold">Single Dating</div>
                          <div className="text-[11px] opacity-80">Individual dating &amp; 1:1 / group chat</div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAccountType('couple');
                            setGender('couple');
                            setRelationshipGoal('couple_meetup');
                          }}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                            accountType === 'couple'
                              ? 'bg-amber-500/15 border-amber-500 text-white'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          <div className="text-xs font-bold">Couple Dating</div>
                          <div className="text-[11px] opacity-80">Partner profiles, double dates &amp; duo chats</div>
                        </button>
                      </div>
                    </div>

                    {/* Core Identity Fields */}
                    <div className="p-4 rounded-xl border border-slate-800 bg-slate-950 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                      <div>
                        <label className="block text-slate-400 mb-1 font-medium">
                          {accountType === 'couple' ? 'Couple Display Name *' : 'Display Name *'}
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={80}
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder={accountType === 'couple' ? 'e.g., Aarav & Meera' : 'Your name'}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-400 mb-1 font-medium">
                          {accountType === 'couple' ? 'Primary Age (18+) *' : 'Age (18+) *'}
                        </label>
                        <input
                          type="number"
                          required
                          min={18}
                          max={99}
                          value={age}
                          onChange={(e) => setAge(Math.max(18, Math.min(99, Number(e.target.value) || 18)))}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white tabular-nums"
                        />
                      </div>

                      {accountType === 'single' && (
                        <div>
                          <label className="block text-slate-400 mb-1 font-medium">Gender</label>
                          <select
                            value={gender}
                            onChange={(e) => setGender(e.target.value as DatingGender)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                          >
                            <option value="man">Man</option>
                            <option value="woman">Woman</option>
                            <option value="non_binary">Non-binary</option>
                          </select>
                        </div>
                      )}

                      <div>
                        <label className="block text-slate-400 mb-1 font-medium">Looking For</label>
                        <select
                          value={lookingFor}
                          onChange={(e) => setLookingFor(e.target.value as LookingForPreference)}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                        >
                          <option value="everyone">Everyone (Singles &amp; Friends)</option>
                          <option value="single_women">Women</option>
                          <option value="single_men">Men</option>
                          <option value="couples">Couples (Double Dates &amp; Meetups)</option>
                          <option value="friends_and_dates">Friends &amp; Dates</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-slate-400 mb-1 font-medium">Relationship Goal</label>
                        <select
                          value={relationshipGoal}
                          onChange={(e) => setRelationshipGoal(e.target.value as RelationshipGoal)}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                        >
                          <option value="serious">Serious Relationship</option>
                          <option value="casual_dating">Casual Dating</option>
                          <option value="couple_meetup">Couple Meetup / Double Dates</option>
                          <option value="friendship">Friendship &amp; Hangouts</option>
                          <option value="marriage">Marriage</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-slate-400 mb-1 font-medium">City *</label>
                        <input
                          type="text"
                          required
                          maxLength={60}
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="Kolkata, Mumbai, Delhi..."
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-400 mb-1 font-medium">Occupation</label>
                        <input
                          type="text"
                          maxLength={60}
                          value={occupation}
                          onChange={(e) => setOccupation(e.target.value)}
                          placeholder="Designer, Engineer, Founder..."
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-400 mb-1 font-medium">Education</label>
                        <input
                          type="text"
                          maxLength={60}
                          value={education}
                          onChange={(e) => setEducation(e.target.value)}
                          placeholder="Graduate, MBA, B.Tech..."
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-400 mb-1 font-medium">Height (cm)</label>
                        <input
                          type="number"
                          min={0}
                          max={230}
                          value={heightCm}
                          onChange={(e) => setHeightCm(Number(e.target.value) || 0)}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white tabular-nums"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-slate-400 mb-1 font-medium">Drinking</label>
                          <select
                            value={drinking}
                            onChange={(e) => setDrinking(e.target.value as LifestyleChoice)}
                            className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                          >
                            <option value="no">No</option>
                            <option value="social">Social</option>
                            <option value="yes">Yes</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-slate-400 mb-1 font-medium">Smoking</label>
                          <select
                            value={smoking}
                            onChange={(e) => setSmoking(e.target.value as LifestyleChoice)}
                            className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                          >
                            <option value="no">No</option>
                            <option value="social">Social</option>
                            <option value="yes">Yes</option>
                          </select>
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-slate-400 mb-1 font-medium">About / Bio *</label>
                        <textarea
                          rows={3}
                          required
                          maxLength={400}
                          value={bio}
                          onChange={(e) => setBio(e.target.value)}
                          placeholder="Share your vibe, hobbies, favorite weekend spots, or what kind of connection you seek..."
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white resize-none"
                        />
                      </div>
                    </div>

                    {/* Couple Dating Details */}
                    {accountType === 'couple' && (
                      <div className="p-4 rounded-xl border border-amber-500/35 bg-amber-500/5 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                        <div className="sm:col-span-2 text-xs font-bold text-amber-300">
                          Couple Dating Details (Both Partners 18+)
                        </div>
                        <div>
                          <label className="block text-slate-300 mb-1">Partner 1 Name *</label>
                          <input
                            type="text"
                            required
                            maxLength={50}
                            value={partnerOneName}
                            onChange={(e) => setPartnerOneName(e.target.value)}
                            placeholder="Partner 1 name"
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-300 mb-1">Partner 1 Age (18+) *</label>
                          <input
                            type="number"
                            required
                            min={18}
                            max={99}
                            value={partnerOneAge}
                            onChange={(e) =>
                              setPartnerOneAge(Math.max(18, Math.min(99, Number(e.target.value) || 18)))
                            }
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-300 mb-1">Partner 2 Name *</label>
                          <input
                            type="text"
                            required
                            maxLength={50}
                            value={partnerTwoName}
                            onChange={(e) => setPartnerTwoName(e.target.value)}
                            placeholder="Partner 2 name"
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-300 mb-1">Partner 2 Age (18+) *</label>
                          <input
                            type="number"
                            required
                            min={18}
                            max={99}
                            value={partnerTwoAge}
                            onChange={(e) =>
                              setPartnerTwoAge(Math.max(18, Math.min(99, Number(e.target.value) || 18)))
                            }
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-300 mb-1">Relationship Status</label>
                          <select
                            value={coupleStatus}
                            onChange={(e) =>
                              setCoupleStatus(e.target.value as CoupleRelationshipStatus)
                            }
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                          >
                            <option value="dating">Dating Couple</option>
                            <option value="engaged">Engaged</option>
                            <option value="married">Married</option>
                            <option value="living_together">Living Together</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-slate-300 mb-1">Together Since</label>
                          <input
                            type="text"
                            maxLength={30}
                            value={togetherSince}
                            onChange={(e) => setTogetherSince(e.target.value)}
                            placeholder="e.g., 2022 or 3 years"
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-300 mb-1">Couple Seeking</label>
                          <select
                            value={coupleSeeking}
                            onChange={(e) => setCoupleSeeking(e.target.value as CoupleSeekingMode)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                          >
                            <option value="other_couples">Meet Other Couples</option>
                            <option value="double_dates">Double Dates &amp; Dinners</option>
                            <option value="group_hangouts">Group Trips &amp; Hangouts</option>
                            <option value="open_friends">Open Couple Friends</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-slate-300 mb-1">Couple Vibe</label>
                          <input
                            type="text"
                            maxLength={160}
                            value={coupleVibe}
                            onChange={(e) => setCoupleVibe(e.target.value)}
                            placeholder="Coffee walks, movies & weekend trips"
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-white"
                          />
                        </div>
                      </div>
                    )}

                    {/* Interests & Languages */}
                    <div className="p-4 rounded-xl border border-slate-800 bg-slate-950 space-y-4 text-xs">
                      <div>
                        <div className="text-slate-300 font-semibold mb-2">
                          Interests (select up to 8)
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {INTEREST_OPTIONS.map((item) => {
                            const active = interests.includes(item);
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => toggleTag(interests, setInterests, item, 8)}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                                  active
                                    ? 'bg-rose-500 text-white border-rose-500'
                                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                                }`}
                              >
                                {item}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="text-slate-300 font-semibold mb-2">
                          Languages (select up to 6)
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {LANGUAGE_OPTIONS.map((item) => {
                            const active = languages.includes(item);
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => toggleTag(languages, setLanguages, item, 6)}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                                  active
                                    ? 'bg-amber-400 text-slate-950 border-amber-400 font-bold'
                                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                                }`}
                              >
                                {item}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Sidebar: Avatar, Photo, Visibility & Save */}
                  <div className="space-y-4 text-xs">
                    <div className="p-4 rounded-xl border border-slate-800 bg-slate-950 space-y-3">
                      <div className="font-bold text-white">Profile Visual &amp; Photo</div>
                      <div
                        className={`h-36 rounded-xl bg-gradient-to-br ${getGradientClass(
                          avatarGradient
                        )} flex items-center justify-center overflow-hidden relative`}
                      >
                        {photoUrl ? (
                          <img
                            src={photoUrl}
                            alt="Profile preview"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-5xl">{avatarEmoji}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          ref={photoInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => photoInputRef.current?.click()}
                          className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-amber-400 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-amber-400" />
                          <span>Upload Photo</span>
                        </button>
                        {photoUrl && (
                          <button
                            type="button"
                            onClick={() => setPhotoUrl('')}
                            className="px-3 py-2 rounded-lg border border-slate-800 text-slate-400 hover:text-white cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>

                      <div>
                        <div className="text-slate-400 mb-1.5">Theme Gradient</div>
                        <div className="flex items-center gap-1.5">
                          {AVATAR_GRADIENTS.map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => setAvatarGradient(g.id)}
                              className={`w-7 h-7 rounded-lg bg-gradient-to-br ${g.className} cursor-pointer ${
                                avatarGradient === g.id ? 'ring-2 ring-white' : 'opacity-70'
                              }`}
                              title={g.label}
                            />
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="text-slate-400 mb-1.5">Avatar Emblem</div>
                        <div className="flex flex-wrap gap-1.5">
                          {AVATAR_EMOJIS.map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={() => setAvatarEmoji(em)}
                              className={`w-8 h-8 rounded-lg border flex items-center justify-center text-base cursor-pointer ${
                                avatarEmoji === em
                                  ? 'bg-slate-800 border-amber-400'
                                  : 'bg-slate-900 border-slate-800'
                              }`}
                            >
                              {em}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Privacy Shield & Match Controls */}
                    <div className="p-4 rounded-xl border border-emerald-500/30 bg-slate-950 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-white flex items-center gap-1.5">
                          <Shield className="w-4 h-4 text-emerald-400" />
                          <span>
                            {pickText(lang, {
                              en: 'Match & Profile Privacy Shield',
                              hi: 'मैच व प्रोफ़ाइल प्राइवेसी शील्ड',
                              bn: 'ম্যাচ ও প্রোফাইল প্রাইভেসি শিল্ড',
                            })}
                          </span>
                        </div>
                        <span className="text-[10px] text-emerald-300 font-semibold">Protected</span>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-slate-400 font-medium">Photo Visibility</div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(
                            [
                              { id: 'everyone', label: 'Everyone' },
                              { id: 'matches_only', label: 'Matches Only (Blur)' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setPhotoVisibility(opt.id)}
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                                photoVisibility === opt.id
                                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200'
                                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-slate-400 font-medium">1:1 Direct Chat Requests</div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(
                            [
                              { id: 'everyone', label: 'Everyone' },
                              { id: 'matches_only', label: 'Matches Only' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setChatPermission(opt.id)}
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                                chatPermission === opt.id
                                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200'
                                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2 pt-1 border-t border-slate-800/80">
                        <label className="flex items-center justify-between gap-2 cursor-pointer text-slate-300">
                          <span className="text-[11px]">Hide exact age (show 18+ until match)</span>
                          <input
                            type="checkbox"
                            checked={hideAge}
                            onChange={(e) => setHideAge(e.target.checked)}
                            className="accent-emerald-500 w-4 h-4"
                          />
                        </label>
                        <label className="flex items-center justify-between gap-2 cursor-pointer text-slate-300">
                          <span className="text-[11px]">Hide city until mutual match</span>
                          <input
                            type="checkbox"
                            checked={hideCity}
                            onChange={(e) => setHideCity(e.target.checked)}
                            className="accent-emerald-500 w-4 h-4"
                          />
                        </label>
                        <label className="flex items-center justify-between gap-2 cursor-pointer text-slate-300">
                          <span className="text-[11px]">
                            Hide couple partner names until match
                          </span>
                          <input
                            type="checkbox"
                            checked={hideCouplePartnerNames}
                            onChange={(e) => setHideCouplePartnerNames(e.target.checked)}
                            className="accent-emerald-500 w-4 h-4"
                          />
                        </label>
                        <label className="flex items-center justify-between gap-2 cursor-pointer text-slate-300">
                          <span className="text-[11px]">
                            Incognito mode (pause discovery visibility)
                          </span>
                          <input
                            type="checkbox"
                            checked={incognitoDiscovery}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setIncognitoDiscovery(checked);
                              setProfileActive(!checked);
                            }}
                            className="accent-amber-400 w-4 h-4"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Blocked Users Management */}
                    <div className="p-4 rounded-xl border border-slate-800 bg-slate-950 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white flex items-center gap-1.5">
                          <Ban className="w-3.5 h-3.5 text-rose-400" />
                          <span>Blocked Profiles ({blockedUsers.length})</span>
                        </span>
                      </div>
                      {blockedUsers.length === 0 ? (
                        <div className="text-[11px] text-slate-500">
                          No blocked profiles. You can block anyone from Matches, Chat, or Profile
                          details.
                        </div>
                      ) : (
                        <div className="space-y-1.5 max-h-36 overflow-y-auto">
                          {blockedUsers.map((b) => (
                            <div
                              key={b.blockId}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800"
                            >
                              <span className="text-[11px] text-slate-200 truncate">
                                {b.blockedName}
                              </span>
                              <button
                                type="button"
                                disabled={busyPrivacyUid === b.blockedUid}
                                onClick={() =>
                                  void handleUnblockUser(b.blockedUid, b.blockedName)
                                }
                                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-[10px] font-semibold text-emerald-300 flex items-center gap-1 cursor-pointer shrink-0"
                              >
                                <Unlock className="w-3 h-3" />
                                <span>Unblock</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="p-4 rounded-xl border border-slate-800 bg-slate-950 space-y-3">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="flex items-center gap-2 text-slate-200 font-medium">
                          {profileActive && !incognitoDiscovery ? (
                            <Eye className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <EyeOff className="w-4 h-4 text-slate-500" />
                          )}
                          <span>Visible in Discovery</span>
                        </span>
                        <input
                          type="checkbox"
                          checked={profileActive && !incognitoDiscovery}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setProfileActive(checked);
                            if (checked && incognitoDiscovery) {
                              setIncognitoDiscovery(false);
                            }
                          }}
                          className="accent-emerald-500 w-4 h-4"
                        />
                      </label>

                      <label className="flex items-start gap-2 cursor-pointer text-slate-300">
                        <input
                          type="checkbox"
                          checked={is18PlusConfirmed}
                          onChange={(e) => setIs18PlusConfirmed(e.target.checked)}
                          className="accent-rose-500 w-4 h-4 mt-0.5 shrink-0"
                        />
                        <span className="text-[11px] leading-relaxed">
                          I confirm that I (and my partner if Couple profile) am 18+ years old and
                          will keep conversations respectful.
                        </span>
                      </label>

                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="w-full py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white font-bold text-xs cursor-pointer transition-colors"
                      >
                        {savingProfile
                          ? 'Saving Profile...'
                          : myProfile
                          ? 'Update Dating Profile'
                          : 'Publish Dating Profile'}
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            )}
          </div>
        )}
      </div>

      {/* Inspected Profile Detail Drawer */}
      {inspectedProfile &&
        (() => {
          const inspPriv = getPrivacyDisplay(inspectedProfile);
          return (
            <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl">
                <div
                  className={`h-44 relative bg-gradient-to-br ${getGradientClass(
                    inspectedProfile.avatarGradient
                  )} flex items-center justify-center overflow-hidden`}
                >
                  {inspectedProfile.photoUrl ? (
                    <>
                      <img
                        src={inspectedProfile.photoUrl}
                        alt={inspectedProfile.displayName}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover ${
                          !inspPriv.canSeePhoto ? 'blur-lg scale-110 brightness-75' : ''
                        }`}
                      />
                      {!inspPriv.canSeePhoto && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 text-center px-4">
                          <Lock className="w-6 h-6 text-white mb-1 drop-shadow" />
                          <span className="text-xs font-semibold text-white drop-shadow">
                            Photo hidden until you mutually match
                          </span>
                        </div>
                      )}
                    </>
                  ) : (
                    <span className="text-6xl">{inspectedProfile.avatarEmoji || '❤️'}</span>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
                  <button
                    type="button"
                    onClick={() => setInspectedProfile(null)}
                    className="absolute top-3 right-3 p-2 rounded-xl bg-black/50 text-white hover:bg-black/80 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <div className="absolute bottom-3 left-4 right-4">
                    <div className="text-xs text-amber-300 font-medium flex items-center gap-1.5">
                      <span>
                        {inspectedProfile.accountType === 'couple'
                          ? 'Couple Profile'
                          : 'Single Profile'}{' '}
                        · {inspPriv.shownCity}
                      </span>
                      {inspPriv.isMatched && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[10px] font-bold">
                          Matched
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-white">
                      {inspectedProfile.displayName}, {inspPriv.shownAge}
                    </h3>
                  </div>
                </div>

                <div className="p-5 space-y-3 text-xs max-h-[55vh] overflow-y-auto">
                  <p className="text-slate-200 leading-relaxed">{inspectedProfile.bio}</p>

                  <div className="grid grid-cols-2 gap-2 text-slate-300 pt-1">
                    {inspectedProfile.occupation && (
                      <div className="flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-amber-400" />
                        <span>{inspectedProfile.occupation}</span>
                      </div>
                    )}
                    {inspectedProfile.education && (
                      <div className="flex items-center gap-1.5">
                        <GraduationCap className="w-3.5 h-3.5 text-sky-400" />
                        <span>{inspectedProfile.education}</span>
                      </div>
                    )}
                  </div>

                  {inspectedProfile.accountType === 'couple' && inspectedProfile.coupleInfo && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 space-y-1 text-rose-100">
                      {inspPriv.partnerNamesHidden ? (
                        <div className="font-bold flex items-center gap-1.5 text-rose-200">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Couple partner names &amp; ages hidden until match</span>
                        </div>
                      ) : (
                        <div className="font-bold">
                          {inspectedProfile.coupleInfo.partnerOneName} (
                          {inspectedProfile.coupleInfo.partnerOneAge}) &amp;{' '}
                          {inspectedProfile.coupleInfo.partnerTwoName} (
                          {inspectedProfile.coupleInfo.partnerTwoAge})
                        </div>
                      )}
                      <div>
                        Status: {inspectedProfile.coupleInfo.relationshipStatus.replace('_', ' ')} ·
                        Together: {inspectedProfile.coupleInfo.togetherSince || 'Couple'}
                      </div>
                      {inspectedProfile.coupleInfo.coupleVibe && (
                        <div className="text-slate-300">{inspectedProfile.coupleInfo.coupleVibe}</div>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <strong className="text-slate-200 block">Interests:</strong>
                    <div className="flex flex-wrap gap-1.5">
                      {(inspectedProfile.interests || []).length === 0 ? (
                        <span className="text-slate-400">Open to chat</span>
                      ) : (
                        (inspectedProfile.interests || []).map((tag) => {
                          const isShared =
                            selectedInterestFilters.includes(tag) ||
                            myInterestsList.includes(tag);
                          return (
                            <span
                              key={tag}
                              className={`px-2 py-0.5 rounded-md text-[11px] border ${
                                isShared
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 font-semibold'
                                  : 'bg-slate-950 border-slate-800 text-slate-300'
                              }`}
                            >
                              {tag}
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>
                  <div className="text-slate-400">
                    <strong className="text-slate-200">Languages:</strong>{' '}
                    {(inspectedProfile.languages || []).join(' · ') || 'English'}
                  </div>
                  <div className="text-slate-400">
                    <strong className="text-slate-200">Lifestyle:</strong> Drinking:{' '}
                    {inspectedProfile.drinking} · Smoking: {inspectedProfile.smoking}
                    {inspectedProfile.heightCm > 0 ? ` · ${inspectedProfile.heightCm} cm` : ''}
                  </div>
                </div>

                <div className="p-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyPrivacyUid === inspectedProfile.ownerUid}
                      onClick={() =>
                        void handleBlockUser(
                          inspectedProfile.ownerUid,
                          inspectedProfile.displayName
                        )
                      }
                      className="px-3 py-2 rounded-xl border border-slate-800 hover:border-rose-500/50 text-slate-400 hover:text-rose-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Block</span>
                    </button>
                    {inspPriv.isMatched && (
                      <button
                        type="button"
                        disabled={busyPrivacyUid === inspectedProfile.ownerUid}
                        onClick={() =>
                          void handleUnmatch(
                            inspectedProfile.ownerUid,
                            inspectedProfile.displayName
                          )
                        }
                        className="px-3 py-2 rounded-xl border border-slate-800 hover:border-amber-500/50 text-slate-400 hover:text-amber-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        <span>Unmatch</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleLikeAction(inspectedProfile, 'like')}
                      className="px-4 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 hover:bg-rose-500 text-rose-200 hover:text-white text-xs font-bold cursor-pointer"
                    >
                      Like Profile
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleStartDirectChat(
                          inspectedProfile.ownerUid,
                          inspectedProfile.displayName
                        )
                      }
                      className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      {!inspPriv.canDirectChat && <Lock className="w-3.5 h-3.5" />}
                      <span>
                        {inspPriv.canDirectChat ? 'Start 1:1 Chat' : 'Match to Unlock Chat'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* New Chat Room Modal (Single 1:1 / Duo / Multiple Group) */}
      {showNewRoomModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <form
            onSubmit={handleCreateRoomSubmit}
            className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Create Chat Room</h3>
              <button
                type="button"
                onClick={() => setShowNewRoomModal(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Room Mode Selector */}
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'single', title: 'Single 1:1', desc: 'Private DM (2)' },
                  { id: 'duo', title: 'Duo / Couple', desc: 'Double Date (2-4)' },
                  { id: 'multiple', title: 'Multiple', desc: 'Group (up to 25)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setNewRoomType(m.id);
                    setSelectedInviteUids([]);
                    setNewRoomMaxMembers(m.id === 'single' ? 2 : m.id === 'duo' ? 4 : 15);
                    setNewRoomPublic(m.id !== 'single');
                  }}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                    newRoomType === m.id
                      ? 'bg-rose-500/15 border-rose-500 text-white'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <div className="font-bold">{m.title}</div>
                  <div className="text-[10px] opacity-80">{m.desc}</div>
                </button>
              ))}
            </div>

            {newRoomType !== 'single' && (
              <>
                <div>
                  <label className="block text-slate-400 mb-1">Room Title</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={newRoomTitle}
                    onChange={(e) => setNewRoomTitle(e.target.value)}
                    placeholder={
                      newRoomType === 'duo'
                        ? 'e.g., Sunday Double Date Lounge'
                        : 'e.g., Kolkata Singles & Couples Meetup'
                    }
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Topic / Vibe</label>
                  <input
                    type="text"
                    maxLength={140}
                    value={newRoomTopic}
                    onChange={(e) => setNewRoomTopic(e.target.value)}
                    placeholder="Coffee, travel plans, friendly chat..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newRoomPublic}
                      onChange={(e) => setNewRoomPublic(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>Public Joinable Room</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-400">Max:</span>
                    <input
                      type="number"
                      min={newRoomType === 'duo' ? 2 : 3}
                      max={newRoomType === 'duo' ? 4 : 25}
                      value={newRoomMaxMembers}
                      onChange={(e) => setNewRoomMaxMembers(Number(e.target.value) || 4)}
                      className="w-14 px-2 py-1 rounded bg-slate-950 border border-slate-800 text-white text-center tabular-nums"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <div className="text-slate-400 mb-1.5">
                {newRoomType === 'single'
                  ? 'Select 1 Member or Couple to Chat 1:1'
                  : `Invite Members (${selectedInviteUids.length} selected)`}
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1 border border-slate-800 rounded-xl p-2 bg-slate-950">
                {allProfiles.filter(
                  (p) => p.ownerUid !== uid && !blockedUidSet.has(p.ownerUid)
                ).length === 0 ? (
                  <div className="text-slate-500 p-2 text-center">
                    No other active profiles yet. You can still create an open Multiple group room
                    for others to join!
                  </div>
                ) : (
                  allProfiles
                    .filter((p) => p.ownerUid !== uid && !blockedUidSet.has(p.ownerUid))
                    .map((p) => {
                      const picked = selectedInviteUids.includes(p.ownerUid);
                      const pPriv = getPrivacyDisplay(p);
                      return (
                        <button
                          key={p.ownerUid}
                          type="button"
                          onClick={() => {
                            if (newRoomType === 'single') {
                              setSelectedInviteUids([p.ownerUid]);
                            } else if (picked) {
                              setSelectedInviteUids(
                                selectedInviteUids.filter((id) => id !== p.ownerUid)
                              );
                            } else {
                              const limitCount = newRoomType === 'duo' ? 3 : 24;
                              if (selectedInviteUids.length < limitCount) {
                                setSelectedInviteUids([...selectedInviteUids, p.ownerUid]);
                              }
                            }
                          }}
                          className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between text-left cursor-pointer ${
                            picked
                              ? 'bg-rose-500/20 border border-rose-500/50 text-white'
                              : 'hover:bg-slate-900 text-slate-300'
                          }`}
                        >
                          <span className="truncate font-medium">
                            {p.displayName} ({p.accountType}) · {pPriv.shownCity}
                            {newRoomType === 'single' && !pPriv.canDirectChat
                              ? ' · Match required'
                              : ''}
                          </span>
                          {picked && <Check className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                        </button>
                      );
                    })
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowNewRoomModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingRoom}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold cursor-pointer"
              >
                {creatingRoom ? 'Creating...' : 'Create Room'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

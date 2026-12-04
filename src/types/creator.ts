import { AppLanguage } from './design';

export type CreatorPlatform =
  | 'youtube_video'
  | 'youtube_shorts'
  | 'facebook_video'
  | 'facebook_reels'
  | 'instagram_reels'
  | 'story_series';

export type CreatorGenre =
  | 'storytelling'
  | 'vlog_lifestyle'
  | 'tech_tutorial'
  | 'motivational'
  | 'news_explainer'
  | 'comedy_skit'
  | 'business_promo';

export type CreatorTone =
  | 'energetic'
  | 'dramatic'
  | 'calm_storyteller'
  | 'educational'
  | 'humorous'
  | 'suspense';

export type CreatorDuration = '30s' | '60s' | '3min' | '8min';

export interface ScriptSceneItem {
  sceneNumber: number;
  timestamp: string;
  visualCue: string;
  narration: string;
  onScreenText: string;
}

export interface ThumbnailConceptItem {
  conceptName: string;
  headlineText: string;
  subBadgeText: string;
  cornerTag: string;
  visualPrompt: string;
  accentColor: string;
  bgGradient: string;
}

export interface ContentScriptBundle {
  titleOptions: string[];
  hook: string;
  storySynopsis: string;
  scenes: ScriptSceneItem[];
  fullNarrationScript: string;
  ctaLine: string;
  captionAndDescription: string;
  hashtags: string[];
  thumbnailConcepts: ThumbnailConceptItem[];
}

export type ThumbnailAspectId = 'yt_16_9' | 'fb_16_9' | 'reels_9_16' | 'fb_1_1';

export type ThumbnailLayoutId =
  | 'viral_split'
  | 'center_cinematic'
  | 'breaking_alert'
  | 'story_glow'
  | 'minimal_clean';

export interface ThumbnailDraftState {
  aspectId: ThumbnailAspectId;
  layoutId: ThumbnailLayoutId;
  language: AppLanguage;
  headline: string;
  subBadge: string;
  cornerTag: string;
  channelName: string;
  headlineColor: string;
  accentColor: string;
  bgGradient: string;
  backgroundImageUrl: string;
  aiPhotoPrompt: string;
  scrimOpacity: number;
  headlineSizeScale: number;
  fontFamily: string;
  showSafeZone: boolean;
}
